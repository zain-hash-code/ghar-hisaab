"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { date, oneOf, optId, str } from "../form";
import { labourTotal, type LabourLine } from "../calc";
import { fmtDate } from "../dates";
import { pkr, qty } from "../format";
import { getSettings } from "../settings";
import { refreshPaymentStatus } from "../queries";

function readLines(fd: FormData): LabourLine[] {
  const roles = fd.getAll("role").map(String);
  const counts = fd.getAll("count").map(String);
  const days = fd.getAll("days").map(String);
  const rates = fd.getAll("rate").map(String);
  const lines: LabourLine[] = [];
  roles.forEach((role, i) => {
    const r = role.trim();
    const c = Number(counts[i] || 0);
    const d = Number(days[i] || 0);
    const rate = Number(String(rates[i] || "0").replace(/,/g, ""));
    if (!r && !c) return;
    if (![c, d, rate].every((x) => Number.isFinite(x) && x >= 0)) throw new UserError(`Line ${i + 1} has an invalid number.`);
    if (c > 0 && d > 0 && rate > 0) lines.push({ role: r || "Labour", count: c, days: d, rate: Math.round(rate) });
  });
  return lines;
}

function describe(lines: LabourLine[], from: string, to: string): string {
  const people = lines.map((l) => `${qty(l.count)} ${l.role.toLowerCase()}`).join(", ");
  const when = from === to ? fmtDate(from) : `${fmtDate(from)} to ${fmtDate(to)}`;
  return `Labour ${when}: ${people}`;
}

export const saveLabourLog = act(async (fd) => {
  const id = optId(fd, "id");
  const dateFrom = date(fd, "dateFrom", "From date");
  const dateTo = str(fd, "dateTo") ? date(fd, "dateTo", "To date") : dateFrom;
  if (dateTo < dateFrom) throw new UserError("To date cannot be before From date.");
  const lines = readLines(fd);
  if (!lines.length) throw new UserError("Add at least one labour line with count, days and rate.");
  const total = labourTotal(lines);
  const stageId = optId(fd, "stageId");
  const paidBy = oneOf(fd, "paidBy", ["brother", "owner"] as const, "brother");
  const note = str(fd, "note");
  const settings = await getSettings();
  if (!settings.catLabourId) throw new UserError("Labour category is missing. Check Settings, Categories.");
  const description = describe(lines, dateFrom, dateTo);

  if (id) {
    const before = await prisma.labourLog.findUniqueOrThrow({ where: { id }, include: { expense: { include: { payments: { where: { deletedAt: null } } } } } });
    await prisma.$transaction(async (tx) => {
      await tx.labourLog.update({ where: { id }, data: { dateFrom, dateTo, stageId, lines: JSON.stringify(lines), total, note } });
      await tx.expense.update({ where: { id: before.expenseId }, data: { date: dateTo, amount: total, stageId, description, note, paidBy } });
      const ps = before.expense.payments;
      if (before.expense.paymentStatus === "paid" && ps.length === 1) {
        await tx.payment.update({ where: { id: ps[0].id }, data: { amount: total, date: dateTo, paidBy } });
      }
      await refreshPaymentStatus(before.expenseId, tx);
    });
    const { expense: _e, ...b } = before;
    void _e;
    await audit("labour", id, "update", b, await prisma.labourLog.findUnique({ where: { id } }));
    return { message: "Labour log updated.", redirect: "/labour" };
  }

  const status = oneOf(fd, "paymentStatus", ["paid", "credit"] as const, "paid");
  const log = await prisma.$transaction(async (tx) => {
    const e = await tx.expense.create({
      data: { date: dateTo, amount: total, categoryId: settings.catLabourId, stageId, description, note, paidBy, paymentStatus: status },
    });
    if (status === "paid") await tx.payment.create({ data: { expenseId: e.id, date: dateTo, amount: total, method: str(fd, "method") || "Cash", paidBy } });
    return tx.labourLog.create({ data: { dateFrom, dateTo, stageId, expenseId: e.id, lines: JSON.stringify(lines), total, note } });
  });
  await audit("labour", log.id, "create", null, log);
  return { message: `Labour log saved: ${pkr(total)}.` };
});
