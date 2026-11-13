"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { amount, date, files, oneOf, optAmount, optDate, optId, optNumber, reqId, reqStr, str } from "../form";
import { pkr } from "../format";
import { refreshPaymentStatus } from "../queries";
import { saveReceiptFile } from "../receipts";
import { remaining } from "../calc";

async function resolveVendor(fd: FormData): Promise<number | null> {
  const raw = str(fd, "vendorId");
  if (raw === "new") {
    const name = reqStr(fd, "newVendor", "New vendor name");
    const existing = await prisma.vendor.findFirst({ where: { name, deletedAt: null } });
    if (existing) return existing.id;
    const v = await prisma.vendor.create({ data: { name, phone: str(fd, "newVendorPhone") } });
    await audit("vendor", v.id, "create", null, v);
    return v.id;
  }
  return optId(fd, "vendorId");
}

export const saveExpense = act(async (fd) => {
  const id = optId(fd, "id");
  const quantity = optNumber(fd, "quantity", "Quantity");
  const unitPrice = optAmount(fd, "unitPrice", "Unit price");
  let amt = optAmount(fd, "amount", "Amount");
  if ((amt === null || amt === 0) && quantity !== null && unitPrice !== null) amt = Math.round(quantity * unitPrice);
  if (!amt || amt <= 0) throw new UserError("Amount must be more than zero. Enter an amount, or quantity and unit price.");

  const categoryId = reqId(fd, "categoryId", "Category");
  const subCategoryId = optId(fd, "subCategoryId");
  if (subCategoryId) {
    const sub = await prisma.subCategory.findUnique({ where: { id: subCategoryId } });
    if (!sub || sub.categoryId !== categoryId) throw new UserError("Sub-category does not belong to the chosen category.");
  }
  const vendorId = await resolveVendor(fd);
  const data = {
    date: date(fd, "date"),
    amount: amt,
    categoryId,
    subCategoryId,
    stageId: optId(fd, "stageId"),
    vendorId,
    agreementId: optId(fd, "agreementId"),
    materialId: optId(fd, "materialId"),
    description: reqStr(fd, "description", "Description"),
    note: str(fd, "note"),
    quantity,
    unit: str(fd, "unit") || null,
    unitPrice,
    paidBy: oneOf(fd, "paidBy", ["brother", "owner"] as const, "brother"),
    dueDate: optDate(fd, "dueDate", "Due date"),
  };
  const method = str(fd, "method") || "Cash";
  const uploads = files(fd, "receipts");
  const receiptIds = fd.getAll("receiptId").map(Number).filter((n) => Number.isInteger(n) && n > 0);

  if (id) {
    const before = await prisma.expense.findUniqueOrThrow({ where: { id }, include: { payments: { where: { deletedAt: null } } } });
    await prisma.$transaction(async (tx) => {
      await tx.expense.update({ where: { id }, data });
      // A fully paid single-payment expense keeps being fully paid when its amount changes.
      const paid = before.payments.reduce((a, p) => a + p.amount, 0);
      if (before.paymentStatus === "paid" && before.payments.length === 1 && paid === before.amount && amt !== before.amount) {
        await tx.payment.update({ where: { id: before.payments[0].id }, data: { amount: amt!, paidBy: data.paidBy } });
      } else if (before.paidBy !== data.paidBy && before.payments.length === 1) {
        await tx.payment.update({ where: { id: before.payments[0].id }, data: { paidBy: data.paidBy } });
      }
      await refreshPaymentStatus(id, tx);
    });
    for (const f of uploads) {
      const r = await saveReceiptFile(f);
      await prisma.expenseReceipt.create({ data: { expenseId: id, receiptId: r.id } });
    }
    for (const receiptId of receiptIds) await prisma.expenseReceipt.upsert({
      where: { expenseId_receiptId: { expenseId: id, receiptId } },
      create: { expenseId: id, receiptId }, update: {},
    });
    const after = await prisma.expense.findUnique({ where: { id } });
    const { payments: _p, ...beforeFlat } = before;
    void _p;
    await audit("expense", id, "update", beforeFlat, after);
    return { message: "Expense updated.", redirect: `/expenses/${id}` };
  }

  const status = oneOf(fd, "paymentStatus", ["paid", "partial", "credit"] as const, "paid");
  let paidNow = 0;
  if (status === "paid") paidNow = amt;
  if (status === "partial") {
    paidNow = amount(fd, "paidAmount", "Amount paid now");
    if (paidNow >= amt) throw new UserError("For a partial payment, the amount paid must be less than the total. Choose Paid instead.");
  }

  const row = await prisma.$transaction(async (tx) => {
    const e = await tx.expense.create({ data: { ...data, paymentStatus: status } });
    if (paidNow > 0) await tx.payment.create({ data: { expenseId: e.id, date: data.date, amount: paidNow, method, paidBy: data.paidBy } });
    for (const rid of receiptIds) await tx.expenseReceipt.upsert({ where: { expenseId_receiptId: { expenseId: e.id, receiptId: rid } }, create: { expenseId: e.id, receiptId: rid }, update: {} });
    await refreshPaymentStatus(e.id, tx);
    return e;
  });
  for (const f of uploads) {
    const r = await saveReceiptFile(f);
    await prisma.expenseReceipt.create({ data: { expenseId: row.id, receiptId: r.id } });
  }
  await audit("expense", row.id, "create", null, row);
  const intent = str(fd, "intent");
  const msg = `Saved: ${row.description}, ${pkr(row.amount)}.`;
  if (intent === "new") return { message: msg, id: row.id };
  return { message: msg, id: row.id, redirect: `/expenses/${row.id}` };
});

export const addPayment = act(async (fd) => {
  const expenseId = reqId(fd, "expenseId", "Expense");
  const e = await prisma.expense.findUnique({ where: { id: expenseId }, include: { payments: { where: { deletedAt: null } } } });
  if (!e || e.deletedAt) throw new UserError("Expense not found.");
  const left = remaining(e.amount, e.payments.reduce((a, p) => a + p.amount, 0));
  const amt = amount(fd, "amount", "Payment amount");
  if (amt > left) throw new UserError(`Payment of ${pkr(amt)} is more than the ${pkr(left)} still owed.`);
  const p = await prisma.payment.create({
    data: {
      expenseId,
      date: date(fd, "date"),
      amount: amt,
      method: str(fd, "method") || "Cash",
      paidBy: oneOf(fd, "paidBy", ["brother", "owner"] as const, "brother"),
      note: str(fd, "note"),
    },
  });
  await refreshPaymentStatus(expenseId);
  await audit("payment", p.id, "create", null, p);
  return { message: `Payment of ${pkr(amt)} recorded. ${left - amt > 0 ? `${pkr(left - amt)} still owed.` : "Fully paid now."}` };
});

export const attachReceipts = act(async (fd) => {
  const expenseId = reqId(fd, "expenseId", "Expense");
  const uploads = files(fd, "receipts");
  const existing = fd.getAll("receiptId").map(Number).filter((id) => Number.isSafeInteger(id) && id > 0);
  if (!uploads.length && !existing.length) throw new UserError("Choose a photo to attach, or pick one from the inbox.");
  for (const f of uploads) {
    const r = await saveReceiptFile(f);
    await prisma.expenseReceipt.create({ data: { expenseId, receiptId: r.id } });
  }
  for (const receiptId of existing) {
    await prisma.expenseReceipt.upsert({
      where: { expenseId_receiptId: { expenseId, receiptId } },
      create: { expenseId, receiptId },
      update: {},
    });
  }
  return { message: "Receipt attached." };
});

export const detachReceipt = act(async (fd) => {
  const expenseId = reqId(fd, "expenseId");
  const receiptId = reqId(fd, "receiptId");
  await prisma.expenseReceipt.deleteMany({ where: { expenseId, receiptId } });
  return { message: "Receipt unlinked. It is back in the receipt inbox if not linked elsewhere." };
});
