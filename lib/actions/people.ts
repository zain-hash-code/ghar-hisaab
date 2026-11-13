"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { amount, date, oneOf, optDate, optId, optNumber, reqId, reqStr, str } from "../form";
import { parseAmount, pkr } from "../format";
import { getSettings } from "../settings";
import { refreshPaymentStatus } from "../queries";

export const saveVendor = act(async (fd) => {
  const id = optId(fd, "id");
  const data = {
    name: reqStr(fd, "name", "Vendor name"),
    phone: str(fd, "phone"),
    location: str(fd, "location"),
    supplies: str(fd, "supplies"),
    note: str(fd, "note"),
  };
  if (id) {
    const before = await prisma.vendor.findUniqueOrThrow({ where: { id } });
    const after = await prisma.vendor.update({ where: { id }, data });
    await audit("vendor", id, "update", before, after);
    return { message: "Vendor saved." };
  }
  const dup = await prisma.vendor.findFirst({ where: { name: data.name, deletedAt: null } });
  if (dup) throw new UserError(`A vendor named "${data.name}" already exists.`);
  const row = await prisma.vendor.create({ data });
  await audit("vendor", row.id, "create", null, row);
  return { message: `Vendor "${row.name}" added.`, id: row.id };
});

const TRADES = ["mason", "electrician", "plumber", "carpenter", "painter", "tile", "general", "other"] as const;

export const saveContractor = act(async (fd) => {
  const id = optId(fd, "id");
  const data = {
    name: reqStr(fd, "name", "Contractor name"),
    phone: str(fd, "phone"),
    trade: oneOf(fd, "trade", TRADES, "general"),
    note: str(fd, "note"),
  };
  if (id) {
    const before = await prisma.contractor.findUniqueOrThrow({ where: { id } });
    const after = await prisma.contractor.update({ where: { id }, data });
    await audit("contractor", id, "update", before, after);
    return { message: "Contractor saved." };
  }
  const row = await prisma.contractor.create({ data });
  await audit("contractor", row.id, "create", null, row);
  return { message: `Contractor "${row.name}" added.`, redirect: `/contractors/${row.id}` };
});

const PRICING = ["lump_sum", "per_sqft", "per_day", "per_unit"] as const;

export const saveAgreement = act(async (fd) => {
  const id = optId(fd, "id");
  const pricingType = oneOf(fd, "pricingType", PRICING, "lump_sum");
  const rate = Number(str(fd, "rate").replace(/,/g, "")) || 0;
  const estimatedQuantity = optNumber(fd, "estimatedQuantity", "Estimated quantity") ?? 0;
  const totalText = str(fd, "agreedTotal");
  const parsedTotal = totalText ? parseAmount(totalText) : 0;
  if (parsedTotal === null) throw new UserError("Agreed total must be a valid amount, for example 1500000 or 15 lakh.");
  let agreedTotal = parsedTotal;
  if (!agreedTotal && pricingType !== "lump_sum") agreedTotal = Math.round(rate * estimatedQuantity);
  if (agreedTotal <= 0) throw new UserError("Agreed total must be more than zero. Enter it, or the rate and estimated quantity.");
  const percent = Math.min(Math.max(Math.round(Number(str(fd, "percentComplete")) || 0), 0), 100);
  const data = {
    contractorId: reqId(fd, "contractorId", "Contractor"),
    stageId: optId(fd, "stageId"),
    scope: reqStr(fd, "scope", "Scope"),
    pricingType,
    rate: Math.round(rate),
    estimatedQuantity,
    agreedTotal,
    startDate: optDate(fd, "startDate", "Start date"),
    expectedEndDate: optDate(fd, "expectedEndDate", "Expected end date"),
    percentComplete: percent,
    note: str(fd, "note"),
  };
  if (id) {
    const before = await prisma.agreement.findUniqueOrThrow({ where: { id } });
    const after = await prisma.agreement.update({ where: { id }, data });
    await audit("agreement", id, "update", before, after);
    return { message: "Agreement saved.", redirect: `/agreements/${id}` };
  }
  const row = await prisma.agreement.create({ data });
  await audit("agreement", row.id, "create", null, row);
  return { message: "Agreement added.", redirect: `/agreements/${row.id}` };
});

export const setAgreementProgress = act(async (fd) => {
  const id = reqId(fd, "id");
  const percent = Math.min(Math.max(Math.round(Number(str(fd, "percentComplete")) || 0), 0), 100);
  await prisma.agreement.update({ where: { id }, data: { percentComplete: percent } });
  return { message: `Progress set to ${percent}%.` };
});

/** An installment is a fully paid expense in the Contractor category linked to the agreement. */
export const addInstallment = act(async (fd) => {
  const agreementId = reqId(fd, "agreementId", "Agreement");
  const ag = await prisma.agreement.findUnique({ where: { id: agreementId }, include: { contractor: true } });
  if (!ag || ag.deletedAt) throw new UserError("Agreement not found.");
  const settings = await getSettings();
  if (!settings.catContractorId) throw new UserError("Contractor category is missing. Check Settings, Categories.");
  const d = date(fd, "date");
  const amt = amount(fd, "amount", "Installment amount");
  const paidBy = oneOf(fd, "paidBy", ["brother", "owner"] as const, "brother");
  const scheduleId = optId(fd, "scheduleId");
  const e = await prisma.$transaction(async (tx) => {
    const exp = await tx.expense.create({
      data: {
        date: d,
        amount: amt,
        categoryId: settings.catContractorId,
        stageId: ag.stageId,
        agreementId,
        description: `Installment: ${ag.contractor.name}, ${ag.scope}`,
        note: str(fd, "note"),
        paidBy,
        paymentStatus: "paid",
      },
    });
    await tx.payment.create({ data: { expenseId: exp.id, date: d, amount: amt, method: str(fd, "method") || "Cash", paidBy } });
    if (scheduleId) await tx.agreementSchedule.update({ where: { id: scheduleId }, data: { expenseId: exp.id } });
    await refreshPaymentStatus(exp.id, tx);
    return exp;
  });
  await audit("expense", e.id, "create", null, e);
  return { message: `Installment of ${pkr(amt)} recorded.` };
});

export const addScheduleItem = act(async (fd) => {
  const agreementId = reqId(fd, "agreementId", "Agreement");
  const row = await prisma.agreementSchedule.create({
    data: { agreementId, dueDate: date(fd, "dueDate", "Due date"), amount: amount(fd, "amount", "Amount"), note: str(fd, "note") },
  });
  await audit("schedule", row.id, "create", null, row);
  return { message: "Planned installment added." };
});
