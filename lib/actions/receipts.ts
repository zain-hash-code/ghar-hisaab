"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { files, reqId, str } from "../form";
import { saveReceiptFile } from "../receipts";

export const uploadReceipts = act(async (fd) => {
  const uploads = files(fd, "receipts");
  if (!uploads.length) throw new UserError("Choose or paste at least one photo.");
  const note = str(fd, "note");
  for (const f of uploads) {
    const r = await saveReceiptFile(f);
    if (note) await prisma.receipt.update({ where: { id: r.id }, data: { note } });
  }
  return { message: `${uploads.length} receipt${uploads.length > 1 ? "s" : ""} added to the inbox.` };
});

export const linkReceipt = act(async (fd) => {
  const receiptId = reqId(fd, "receiptId", "Receipt");
  const expenseId = reqId(fd, "expenseId", "Expense");
  await prisma.expenseReceipt.upsert({
    where: { expenseId_receiptId: { expenseId, receiptId } },
    create: { expenseId, receiptId },
    update: {},
  });
  return { message: "Receipt linked to expense." };
});

export const saveReceiptNote = act(async (fd) => {
  const id = reqId(fd, "id");
  await prisma.receipt.update({ where: { id }, data: { note: str(fd, "note") } });
  return { message: "Note saved." };
});
