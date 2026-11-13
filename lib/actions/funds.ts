"use server";
import { prisma } from "../db";
import { act } from "../action";
import { audit } from "../audit";
import { amount, date, optId, reqStr, str } from "../form";
import { pkr } from "../format";
import { fmtDate } from "../dates";

export const saveFund = act(async (fd) => {
  const id = optId(fd, "id");
  const data = {
    date: date(fd, "date"),
    amount: amount(fd, "amount", "Amount"),
    method: reqStr(fd, "method", "Method"),
    note: str(fd, "note"),
  };
  if (id) {
    const before = await prisma.fund.findUniqueOrThrow({ where: { id } });
    const after = await prisma.fund.update({ where: { id }, data });
    await audit("fund", id, "update", before, after);
    return { message: "Fund entry updated.", redirect: "/funds" };
  }
  const row = await prisma.fund.create({ data });
  await audit("fund", row.id, "create", null, row);
  return { message: `Saved: ${pkr(row.amount)} given on ${fmtDate(row.date)}.`, id: row.id };
});
