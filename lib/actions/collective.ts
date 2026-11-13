"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { date, files, oneOf, optId, reqStr, str } from "../form";
import { parseAmount, pkr } from "../format";
import { refreshPaymentStatus } from "../queries";
import { saveReceiptFile } from "../receipts";

type Line = {
  id: number | null;
  description: string;
  categoryId: number;
  subCategoryId: number | null;
  quantity: number | null;
  unit: string | null;
  amount: number;
};

function readLines(fd: FormData): Line[] {
  const col = (k: string) => fd.getAll(k).map((v) => String(v).trim());
  const ids = col("lineId");
  const descs = col("lineDescription");
  const cats = col("lineCategoryId");
  const subs = col("lineSubCategoryId");
  const qtys = col("lineQuantity");
  const units = col("lineUnit");
  const amts = col("lineAmount");
  const lines: Line[] = [];
  descs.forEach((d, i) => {
    const rawAmt = amts[i] ?? "";
    if (!d && !rawAmt) return;
    const n = i + 1;
    if (!d) throw new UserError(`Item ${n} needs a description.`);
    const amount = parseAmount(rawAmt);
    if (amount === null || amount <= 0) throw new UserError(`Item ${n} (${d}) needs an amount more than zero.`);
    const categoryId = Number(cats[i]);
    if (!Number.isInteger(categoryId) || categoryId <= 0) throw new UserError(`Choose a category for item ${n} (${d}).`);
    const q = (qtys[i] ?? "").replace(/,/g, "");
    const quantity = q ? Number(q) : null;
    if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) throw new UserError(`Item ${n} has an invalid quantity.`);
    lines.push({
      id: Number(ids[i]) || null,
      description: d,
      categoryId,
      subCategoryId: Number(subs[i]) || null,
      quantity,
      unit: units[i] || null,
      amount,
    });
  });
  return lines;
}

/** Audit snapshot that reads well in the edit history. */
function snapshot(g: { date: string; title: string; note: string; expenses: { description: string; amount: number }[] }) {
  return {
    date: g.date,
    title: g.title,
    note: g.note,
    items: g.expenses.map((e) => `${e.description} ${pkr(e.amount)}`).join("; "),
    total: g.expenses.reduce((a, e) => a + e.amount, 0),
  };
}

export const saveCollective = act(async (fd) => {
  const id = optId(fd, "id");
  const groupDate = date(fd, "date");
  const title = reqStr(fd, "title", "Title");
  const note = str(fd, "note");
  const stageId = optId(fd, "stageId");
  const vendorId = optId(fd, "vendorId");
  const paidBy = oneOf(fd, "paidBy", ["brother", "owner"] as const, "brother");
  const status = oneOf(fd, "paymentStatus", ["paid", "credit"] as const, "paid");
  const method = str(fd, "method") || "Cash";
  const lines = readLines(fd);
  if (lines.length < 2) throw new UserError("A collective expense needs at least two items. For one item, add a normal expense.");

  // Validate categories and sub-categories, and link tracked materials to their stock.
  const [subs, cats, mats] = await Promise.all([
    prisma.subCategory.findMany({ where: { id: { in: lines.flatMap((l) => (l.subCategoryId ? [l.subCategoryId] : [])) } } }),
    prisma.category.findMany({ where: { id: { in: lines.map((l) => l.categoryId) } }, select: { id: true } }),
    prisma.material.findMany({ where: { deletedAt: null, tracked: true, subCategoryId: { not: null } }, select: { id: true, subCategoryId: true } }),
  ]);
  const catIds = new Set(cats.map((c) => c.id));
  const subById = new Map(subs.map((s) => [s.id, s]));
  const matBySub = new Map(mats.map((m) => [m.subCategoryId!, m.id]));
  for (const l of lines) {
    if (!catIds.has(l.categoryId)) throw new UserError(`Category for "${l.description}" was not found.`);
    if (l.subCategoryId && subById.get(l.subCategoryId)?.categoryId !== l.categoryId) throw new UserError(`Sub-category for "${l.description}" does not belong to its category.`);
  }
  const lineData = (l: Line) => ({
    date: groupDate,
    amount: l.amount,
    categoryId: l.categoryId,
    subCategoryId: l.subCategoryId,
    materialId: l.subCategoryId ? (matBySub.get(l.subCategoryId) ?? null) : null,
    quantity: l.quantity,
    unit: l.unit,
    unitPrice: l.quantity ? Math.round(l.amount / l.quantity) : null,
    description: l.description,
    stageId,
    vendorId,
    paidBy,
  });
  const uploads = files(fd, "receipts");
  const total = lines.reduce((a, l) => a + l.amount, 0);

  if (id) {
    const before = await prisma.expenseGroup.findUnique({
      where: { id },
      include: { expenses: { where: { deletedAt: null }, include: { payments: { where: { deletedAt: null } } } } },
    });
    if (!before || before.deletedAt) throw new UserError("Collective expense not found.");
    const existing = new Map(before.expenses.map((e) => [e.id, e]));
    for (const l of lines) if (l.id && !existing.has(l.id)) throw new UserError(`Item "${l.description}" no longer belongs to this collective expense.`);
    const kept = new Set(lines.flatMap((l) => (l.id ? [l.id] : [])));
    const removed = before.expenses.filter((e) => !kept.has(e.id));
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.expenseGroup.update({ where: { id }, data: { date: groupDate, title, note } });
      for (const l of lines) {
        if (l.id) {
          const prev = existing.get(l.id)!;
          await tx.expense.update({ where: { id: l.id }, data: lineData(l) });
          // A fully paid item stays fully paid when its amount, date or payer changes.
          const ps = prev.payments;
          if (prev.paymentStatus === "paid" && ps.length === 1) {
            await tx.payment.update({ where: { id: ps[0].id }, data: { amount: l.amount, date: groupDate, paidBy } });
          } else if (ps.length === 1 && prev.paidBy !== paidBy) {
            await tx.payment.update({ where: { id: ps[0].id }, data: { paidBy } });
          }
          await refreshPaymentStatus(l.id, tx);
        } else {
          const e = await tx.expense.create({ data: { ...lineData(l), groupId: id, paymentStatus: status } });
          if (status === "paid") await tx.payment.create({ data: { expenseId: e.id, date: groupDate, amount: l.amount, method, paidBy } });
          for (const r of await tx.expenseReceipt.findMany({ where: { expenseId: { in: [...kept] } }, distinct: ["receiptId"] })) {
            await tx.expenseReceipt.create({ data: { expenseId: e.id, receiptId: r.receiptId } });
          }
        }
      }
      for (const e of removed) await tx.expense.update({ where: { id: e.id }, data: { deletedAt: now } });
    });
    const after = await prisma.expenseGroup.findUnique({ where: { id }, include: { expenses: { where: { deletedAt: null } } } });
    const uploadedIds = fd.getAll("receiptId").map(Number).filter((rid) => Number.isSafeInteger(rid) && rid > 0);
    for (const e of after?.expenses ?? []) for (const receiptId of uploadedIds) await prisma.expenseReceipt.upsert({
      where: { expenseId_receiptId: { expenseId: e.id, receiptId } },
      create: { expenseId: e.id, receiptId }, update: {},
    });
    if (uploads.length && after) {
      for (const f of uploads) {
        const r = await saveReceiptFile(f);
        for (const e of after.expenses) await prisma.expenseReceipt.create({ data: { expenseId: e.id, receiptId: r.id } });
      }
    }
    await audit("collective", id, "update", snapshot(before), after ? snapshot(after) : null);
    return { message: `Collective expense updated: ${pkr(total)}.${removed.length ? ` ${removed.length} removed item(s) moved to Trash.` : ""}`, redirect: `/expenses/collective/${id}` };
  }

  const receiptIds = fd.getAll("receiptId").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const group = await prisma.$transaction(async (tx) => {
    const g = await tx.expenseGroup.create({ data: { date: groupDate, title, note } });
    for (const l of lines) {
      const e = await tx.expense.create({ data: { ...lineData(l), groupId: g.id, paymentStatus: status } });
      if (status === "paid") await tx.payment.create({ data: { expenseId: e.id, date: groupDate, amount: l.amount, method, paidBy } });
      for (const rid of receiptIds) await tx.expenseReceipt.create({ data: { expenseId: e.id, receiptId: rid } });
    }
    return tx.expenseGroup.findUniqueOrThrow({ where: { id: g.id }, include: { expenses: true } });
  });
  // One photo of the slip is linked to every item on it.
  for (const f of uploads) {
    const r = await saveReceiptFile(f);
    for (const e of group.expenses) await prisma.expenseReceipt.create({ data: { expenseId: e.id, receiptId: r.id } });
  }
  await audit("collective", group.id, "create", null, snapshot(group));
  return { message: `Saved: ${title}, ${lines.length} items, ${pkr(total)}.`, id: group.id, redirect: `/expenses/collective/${group.id}` };
});
