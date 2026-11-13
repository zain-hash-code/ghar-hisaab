"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { files, reqId, str } from "../form";
import { saveReceiptFile } from "../receipts";

export const uploadReceipts = act(async (fd) => {
  const uploads = files(fd, "receipts");
  const ids = fd.getAll("receiptId").map(Number).filter((id) => Number.isSafeInteger(id) && id > 0);
  if (!uploads.length && !ids.length) throw new UserError("Choose or paste at least one photo.");
  const note = str(fd, "note");
  if (ids.length) await prisma.receipt.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { note } });
  for (const f of uploads) {
    const r = await saveReceiptFile(f);
    if (note) await prisma.receipt.update({ where: { id: r.id }, data: { note } });
  }
  const total = uploads.length + ids.length;
  return { message: `${total} receipt${total > 1 ? "s" : ""} added to the inbox.` };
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
