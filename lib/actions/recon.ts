"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { amount, bool, date, oneOf, optId, signedAmount, str } from "../form";
import { getBalance } from "../queries";
import { pkr } from "../format";

const REASONS = ["unrecorded_expense", "counting_error", "returned_money", "other"] as const;

export const createReconciliation = act(async (fd) => {
  const d = date(fd, "date");
  const reported = amount(fd, "reported", "Cash reported by brother", { allowZero: true });
  const { expected } = await getBalance(d);
  const gap = expected - reported;
  const rec = await prisma.reconciliation.create({ data: { date: d, expectedBalance: expected, reportedBalance: reported, gap, note: str(fd, "note") } });
  await audit("reconciliation", rec.id, "create", null, rec);
  if (gap !== 0 && bool(fd, "adjustNow")) {
    const reason = oneOf(fd, "reason", REASONS, "other");
    const adjNote = str(fd, "adjNote");
    if (reason === "other" && !adjNote) throw new UserError("Reconciliation saved. To adjust with reason Other, add a note explaining the gap.");
    const adj = await prisma.adjustment.create({ data: { reconciliationId: rec.id, date: d, amount: gap, reason, note: adjNote } });
    await audit("adjustment", adj.id, "create", null, adj);
    return { message: `Reconciled. Gap of ${pkr(gap)} adjusted. Balance now matches ${pkr(reported)}.` };
  }
  if (gap === 0) return { message: "Reconciled. Cash matches exactly." };
  return { message: `Reconciliation saved with a gap of ${pkr(gap)}. Record an expense or an adjustment to explain it.` };
});

export const createAdjustment = act(async (fd) => {
  const reason = oneOf(fd, "reason", REASONS, "other");
  const note = str(fd, "note");
  if (reason === "other" && !note) throw new UserError("Add a note explaining the adjustment.");
  const amt = signedAmount(fd, "amount", "Adjustment amount");
  if (amt === 0) throw new UserError("Adjustment amount cannot be zero.");
  const adj = await prisma.adjustment.create({
    data: { reconciliationId: optId(fd, "reconciliationId"), date: date(fd, "date"), amount: amt, reason, note },
  });
  await audit("adjustment", adj.id, "create", null, adj);
  return { message: `Adjustment of ${pkr(amt)} recorded.` };
});
