// Pure business calculations. No database access here so they can be unit tested.
import { daysBetween, monthsBetween } from "./dates";

export type PaymentStatus = "paid" | "partial" | "credit";

export function derivePaymentStatus(amount: number, paid: number): PaymentStatus {
  if (paid >= amount) return "paid";
  if (paid <= 0) return "credit";
  return "partial";
}

export function remaining(amount: number, paid: number): number {
  return Math.max(amount - paid, 0);
}

/** Expected cash with brother = funds given - brother-paid payments - adjustments. */
export function brotherBalance(input: { given: number; brotherPaid: number; adjustments: number }): number {
  return input.given - input.brotherPaid - input.adjustments;
}

export type Health = "none" | "ok" | "warn" | "over";

/** Amber at 80% of budget, red above 100%. */
export function budgetHealth(budget: number, spent: number): Health {
  if (!budget) return spent > 0 ? "over" : "none";
  const ratio = spent / budget;
  if (ratio > 1) return "over";
  if (ratio >= 0.8) return "warn";
  return "ok";
}

export type StageForProjection = { budget: number; spent: number; status: string };

/**
 * Projection A: completed stages count at actual cost; open stages count at
 * the larger of budget and actual. Spend not tied to any stage is added on top.
 * When no stage budgets exist the total project budget is used as the floor.
 */
export function projectByStages(stages: StageForProjection[], unstagedSpent: number, totalBudget: number): number {
  const anyBudget = stages.some((s) => s.budget > 0);
  const totalSpent = stages.reduce((a, s) => a + s.spent, 0) + unstagedSpent;
  if (!anyBudget) return Math.max(totalBudget, totalSpent);
  const staged = stages.reduce((a, s) => a + (s.status === "complete" ? s.spent : Math.max(s.budget, s.spent)), 0);
  return staged + unstagedSpent;
}

/**
 * Projection B: average monthly burn since the start, continued until the target end date.
 * Returns null when there is not enough information.
 */
export function projectByBurnRate(input: {
  spent: number;
  startDate: string | null;
  today: string;
  targetEndDate: string | null;
}): { projected: number; monthlyRate: number; monthsLeft: number } | null {
  const { spent, startDate, today, targetEndDate } = input;
  if (!startDate || !targetEndDate) return null;
  const elapsed = monthsBetween(startDate, today);
  if (elapsed <= 0.25) return null;
  const monthlyRate = spent / elapsed;
  const monthsLeft = Math.max(monthsBetween(today, targetEndDate), 0);
  return { projected: Math.round(spent + monthlyRate * monthsLeft), monthlyRate: Math.round(monthlyRate), monthsLeft };
}

export type LabourLine = { role: string; count: number; days: number; rate: number };

export function labourLineTotal(l: LabourLine): number {
  return Math.round(l.count * l.days * l.rate);
}

export function labourTotal(lines: LabourLine[]): number {
  return lines.reduce((a, l) => a + labourLineTotal(l), 0);
}

export function labourManDays(lines: LabourLine[]): number {
  return lines.reduce((a, l) => a + l.count * l.days, 0);
}

type Dated = { date: string; quantity: number };

/**
 * Stock on site. If a physical count exists, the latest count is the baseline and
 * only purchases and usage after the count date are applied on top of it.
 */
export function materialOnSite(input: {
  purchases: Dated[];
  usages: Dated[];
  lastCount?: { date: string; counted: number } | null;
  asOf?: string;
}): { purchased: number; used: number; onSite: number } {
  const asOf = input.asOf;
  const inRange = (d: Dated) => !asOf || d.date <= asOf;
  const purchased = input.purchases.filter(inRange).reduce((a, p) => a + p.quantity, 0);
  const used = input.usages.filter(inRange).reduce((a, u) => a + u.quantity, 0);
  const c = input.lastCount;
  if (c && (!asOf || c.date <= asOf)) {
    const after = (d: Dated) => d.date > c.date && inRange(d);
    const p = input.purchases.filter(after).reduce((a, x) => a + x.quantity, 0);
    const u = input.usages.filter(after).reduce((a, x) => a + x.quantity, 0);
    return { purchased, used, onSite: round2(c.counted + p - u) };
  }
  return { purchased, used, onSite: round2(purchased - used) };
}

export type StockFlag = "ok" | "negative" | "high";

export function stockFlag(purchased: number, used: number, onSite: number): StockFlag {
  if (onSite < 0) return "negative";
  if (used > 0 && purchased > 0 && onSite / purchased > 0.5) return "high";
  return "ok";
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function daysOutstanding(date: string, today: string): number {
  return Math.max(daysBetween(date, today), 0);
}
