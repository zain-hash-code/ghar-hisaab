import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { getSettings, type AppSettings } from "./settings";
import {
  budgetHealth,
  daysOutstanding,
  derivePaymentStatus,
  labourManDays,
  materialOnSite,
  projectByBurnRate,
  projectByStages,
  remaining,
  stockFlag,
  type LabourLine,
} from "./calc";
import { addDays, daysBetween, lastDayOfMonth, monthKey, monthRange, monthsBetween, today, weekStart } from "./dates";

// ---------------------------------------------------------------- lookups

export function label(x: { name: string; urduName?: string | null }, showUrdu: boolean): string {
  return showUrdu && x.urduName && x.urduName.toLowerCase() !== x.name.toLowerCase() ? `${x.name} (${x.urduName})` : x.name;
}

export async function getLookups(opts: { includeArchived?: boolean } = {}) {
  const archived = opts.includeArchived ? {} : { archived: false };
  const [categories, stages, vendors, contractors, materials, agreements, settings] = await Promise.all([
    prisma.category.findMany({
      where: archived,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { subCategories: { where: archived, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
    }),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.vendor.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } }),
    prisma.contractor.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } }),
    prisma.material.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } }),
    prisma.agreement.findMany({
      where: { deletedAt: null, contractor: { deletedAt: null } },
      include: { contractor: true },
      orderBy: { id: "desc" },
    }),
    getSettings(),
  ]);
  return { categories, stages, vendors, contractors, materials, agreements, settings };
}

export type Lookups = Awaited<ReturnType<typeof getLookups>>;

// ---------------------------------------------------------------- balance

const activePayment = { deletedAt: null, expense: { deletedAt: null } } satisfies Prisma.PaymentWhereInput;
const activeAdjustment = {
  deletedAt: null,
  OR: [{ reconciliationId: null }, { reconciliation: { deletedAt: null } }],
} satisfies Prisma.AdjustmentWhereInput;

export async function getBalance(asOf?: string) {
  const d = asOf ? { date: { lte: asOf } } : {};
  const [given, paid, adj] = await Promise.all([
    prisma.fund.aggregate({ _sum: { amount: true }, where: { deletedAt: null, ...d } }),
    prisma.payment.aggregate({ _sum: { amount: true }, where: { ...activePayment, paidBy: "brother", ...d } }),
    prisma.adjustment.aggregate({ _sum: { amount: true }, where: { ...activeAdjustment, ...d } }),
  ]);
  const g = given._sum.amount ?? 0;
  const p = paid._sum.amount ?? 0;
  const a = adj._sum.amount ?? 0;
  return { given: g, brotherPaid: p, adjustments: a, expected: g - p - a };
}

// ---------------------------------------------------------------- expenses

export type ExpenseFilters = {
  from?: string;
  to?: string;
  categoryId?: number;
  subCategoryId?: number;
  stageId?: number;
  vendorId?: number;
  agreementId?: number;
  materialId?: number;
  status?: string;
  paidBy?: string;
  kind?: string;
  min?: number;
  max?: number;
  q?: string;
};

export function parseExpenseFilters(sp: Record<string, string | string[] | undefined>): ExpenseFilters {
  const s = (k: string) => {
    const v = sp[k];
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };
  const n = (k: string) => {
    const v = s(k);
    if (!v) return undefined;
    const x = Number(v.replace(/,/g, ""));
    return Number.isFinite(x) ? x : undefined;
  };
  return {
    from: s("from"),
    to: s("to"),
    categoryId: n("category"),
    subCategoryId: n("sub"),
    stageId: n("stage"),
    vendorId: n("vendor"),
    agreementId: n("agreement"),
    materialId: n("material"),
    status: s("status"),
    paidBy: s("paidBy"),
    kind: s("kind"),
    min: n("min"),
    max: n("max"),
    q: s("q"),
  };
}

export function expenseWhere(f: ExpenseFilters): Prisma.ExpenseWhereInput {
  const where: Prisma.ExpenseWhereInput = { deletedAt: null };
  const date: Prisma.StringFilter = {};
  if (f.from) date.gte = f.from;
  if (f.to) date.lte = f.to;
  if (f.from || f.to) where.date = date;
  if (f.categoryId) where.categoryId = f.categoryId;
  if (f.subCategoryId) where.subCategoryId = f.subCategoryId;
  if (f.stageId) where.stageId = f.stageId;
  if (f.vendorId) where.vendorId = f.vendorId;
  if (f.agreementId) where.agreementId = f.agreementId;
  if (f.materialId) where.materialId = f.materialId;
  if (f.status === "unpaid") where.paymentStatus = { in: ["partial", "credit"] };
  else if (f.status) where.paymentStatus = f.status;
  if (f.paidBy) where.paidBy = f.paidBy;
  if (f.kind === "collective") where.groupId = { not: null };
  if (f.kind === "single") where.groupId = null;
  const amt: Prisma.IntFilter = {};
  if (f.min !== undefined) amt.gte = f.min;
  if (f.max !== undefined) amt.lte = f.max;
  if (f.min !== undefined || f.max !== undefined) where.amount = amt;
  if (f.q) {
    where.OR = [
      { description: { contains: f.q } },
      { note: { contains: f.q } },
      { vendor: { name: { contains: f.q } } },
      { agreement: { contractor: { name: { contains: f.q } } } },
      { group: { title: { contains: f.q } } },
    ];
  }
  return where;
}

const expenseInclude = {
  category: true,
  subCategory: true,
  stage: true,
  vendor: true,
  material: true,
  agreement: { include: { contractor: true } },
  group: { select: { id: true, title: true } },
  payments: { where: { deletedAt: null }, orderBy: { date: "asc" } },
  _count: { select: { receipts: true } },
} satisfies Prisma.ExpenseInclude;

export type ExpenseRow = Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }> & {
  paid: number;
  remaining: number;
};

export async function listExpenses(where: Prisma.ExpenseWhereInput, take?: number, skip?: number): Promise<ExpenseRow[]> {
  const rows = await prisma.expense.findMany({
    where,
    include: expenseInclude,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take,
    skip,
  });
  return rows.map((r) => {
    const paid = r.payments.reduce((a, p) => a + p.amount, 0);
    return { ...r, paid, remaining: remaining(r.amount, paid) };
  });
}

export type LiteExpense = {
  id: number;
  date: string;
  amount: number;
  categoryId: number;
  subCategoryId: number | null;
  stageId: number | null;
  vendorId: number | null;
  agreementId: number | null;
  groupId: number | null;
  quantity: number | null;
  unit: string | null;
  description: string;
  paymentStatus: string;
  paid: number;
  remaining: number;
};

/** Fast list for totals and dashboards: no relations, paid amounts from one grouped query. */
export async function listExpensesLite(where: Prisma.ExpenseWhereInput): Promise<LiteExpense[]> {
  const [rows, paidRows] = await Promise.all([
    prisma.expense.findMany({
      where,
      select: { id: true, date: true, amount: true, categoryId: true, subCategoryId: true, stageId: true, vendorId: true, agreementId: true, groupId: true, quantity: true, unit: true, description: true, paymentStatus: true },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
    prisma.payment.groupBy({ by: ["expenseId"], _sum: { amount: true }, where: { deletedAt: null, expense: where } }),
  ]);
  const paid = new Map(paidRows.map((p) => [p.expenseId, p._sum.amount ?? 0]));
  return rows.map((r) => {
    const p = paid.get(r.id) ?? 0;
    return { ...r, paid: p, remaining: remaining(r.amount, p) };
  });
}

export async function getExpense(id: number) {
  const e = await prisma.expense.findUnique({
    where: { id },
    include: {
      ...expenseInclude,
      receipts: { include: { receipt: true } },
      labourLog: true,
      scheduleItem: true,
    },
  });
  if (!e) return null;
  const paid = e.payments.reduce((a, p) => a + p.amount, 0);
  return { ...e, paid, remaining: remaining(e.amount, paid) };
}

/** Recomputes and stores the payment status of an expense from its active payments. */
export async function refreshPaymentStatus(expenseId: number, tx: Prisma.TransactionClient = prisma) {
  const e = await tx.expense.findUnique({ where: { id: expenseId }, select: { amount: true } });
  if (!e) return;
  const agg = await tx.payment.aggregate({ _sum: { amount: true }, where: { expenseId, deletedAt: null } });
  const status = derivePaymentStatus(e.amount, agg._sum.amount ?? 0);
  await tx.expense.update({ where: { id: expenseId }, data: { paymentStatus: status } });
}

// ---------------------------------------------------------------- collective expenses

export async function getCollective(id: number) {
  const g = await prisma.expenseGroup.findUnique({ where: { id } });
  if (!g) return null;
  // A deleted group shows the items that went to Trash with it.
  const items = await listExpenses({ groupId: id, deletedAt: g.deletedAt ? g.deletedAt : null });
  items.sort((a, b) => a.id - b.id);
  const receiptRows = await prisma.expenseReceipt.findMany({
    where: { expenseId: { in: items.map((i) => i.id) }, receipt: { deletedAt: null } },
    include: { receipt: true },
  });
  const receipts = [...new Map(receiptRows.map((r) => [r.receiptId, r.receipt])).values()];
  const total = items.reduce((a, i) => a + i.amount, 0);
  const paid = items.reduce((a, i) => a + i.paid, 0);
  return { ...g, items, receipts, total, paid, remaining: remaining(total, paid) };
}

export async function listCollectives() {
  const groups = await prisma.expenseGroup.findMany({ where: { deletedAt: null }, orderBy: [{ date: "desc" }, { id: "desc" }] });
  const items = await listExpensesLite({ deletedAt: null, groupId: { in: groups.map((g) => g.id) } });
  const sums = new Map<number, { count: number; total: number; paid: number }>();
  for (const i of items) {
    const g = i.groupId!;
    const t = sums.get(g) ?? { count: 0, total: 0, paid: 0 };
    sums.set(g, { count: t.count + 1, total: t.total + i.amount, paid: t.paid + i.paid });
  }
  return groups.map((g) => {
    const t = sums.get(g.id) ?? { count: 0, total: 0, paid: 0 };
    return { ...g, ...t, remaining: remaining(t.total, t.paid) };
  });
}

// ---------------------------------------------------------------- pending payments

export async function getPending() {
  const rows = await listExpenses({ deletedAt: null, paymentStatus: { in: ["partial", "credit"] } });
  const t = today();
  const items = rows
    .filter((r) => r.remaining > 0)
    .map((r) => ({
      ...r,
      payee: r.vendor?.name ?? r.agreement?.contractor.name ?? "Unspecified",
      payeeKey: r.vendorId ? `v${r.vendorId}` : r.agreement ? `c${r.agreement.contractorId}` : "none",
      days: daysOutstanding(r.date, t),
      overdue: !!r.dueDate && r.dueDate < t,
    }))
    .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
  const total = items.reduce((a, r) => a + r.remaining, 0);
  return { items, total };
}

// ---------------------------------------------------------------- vendors and contractors

export async function vendorSummaries() {
  const vendors = await prisma.vendor.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } });
  const exps = await listExpensesLite({ deletedAt: null, vendorId: { not: null } });
  const by = new Map<number, { purchased: number; paid: number; owed: number; count: number; last: string | null }>();
  for (const e of exps) {
    const v = by.get(e.vendorId!) ?? { purchased: 0, paid: 0, owed: 0, count: 0, last: null };
    v.purchased += e.amount;
    v.paid += e.paid;
    v.owed += e.remaining;
    v.count++;
    if (!v.last || e.date > v.last) v.last = e.date;
    by.set(e.vendorId!, v);
  }
  return vendors.map((v) => ({ ...v, ...(by.get(v.id) ?? { purchased: 0, paid: 0, owed: 0, count: 0, last: null }) }));
}

export async function agreementSummaries(where: Prisma.AgreementWhereInput = {}) {
  const agreements = await prisma.agreement.findMany({
    where: { deletedAt: null, contractor: { deletedAt: null }, ...where },
    include: {
      contractor: true,
      stage: true,
      schedule: { where: { deletedAt: null }, orderBy: { dueDate: "asc" } },
    },
    orderBy: { id: "desc" },
  });
  const ids = agreements.map((a) => a.id);
  const exps = ids.length ? await listExpenses({ deletedAt: null, agreementId: { in: ids } }) : [];
  return agreements.map((a) => {
    const mine = exps.filter((e) => e.agreementId === a.id);
    const billed = mine.reduce((s, e) => s + e.amount, 0);
    const paid = mine.reduce((s, e) => s + e.paid, 0);
    return { ...a, expenses: mine, billed, paid, remaining: a.agreedTotal - paid };
  });
}

// ---------------------------------------------------------------- materials

export async function materialSummaries() {
  const materials = await prisma.material.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    include: {
      subCategory: true,
      usages: { where: { deletedAt: null }, orderBy: { date: "asc" }, include: { stage: true } },
      counts: { where: { deletedAt: null }, orderBy: [{ date: "asc" }, { id: "asc" }] },
      expenses: { where: { deletedAt: null, quantity: { not: null } }, select: { id: true, date: true, quantity: true, amount: true, unit: true, description: true } },
    },
  });
  return materials.map((m) => {
    const purchases = m.expenses.map((e) => ({ date: e.date, quantity: e.quantity ?? 0 }));
    const usages = m.usages.map((u) => ({ date: u.date, quantity: u.quantity }));
    const lc = m.counts.at(-1);
    const s = materialOnSite({ purchases, usages, lastCount: lc ? { date: lc.date, counted: lc.countedQuantity } : null });
    const cost = m.expenses.reduce((a, e) => a + e.amount, 0);
    return { ...m, ...s, cost, lastCount: lc ?? null, flag: stockFlag(s.purchased, s.used, s.onSite) };
  });
}

/** On-site estimate as of a date, ignoring counts after that date. */
export async function materialExpectedOnSite(materialId: number, asOf: string) {
  const [purchases, usages, counts] = await Promise.all([
    prisma.expense.findMany({ where: { deletedAt: null, materialId, quantity: { not: null } }, select: { date: true, quantity: true } }),
    prisma.materialUsage.findMany({ where: { deletedAt: null, materialId }, select: { date: true, quantity: true } }),
    prisma.materialCount.findMany({ where: { deletedAt: null, materialId, date: { lte: asOf } }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
  ]);
  const lc = counts.at(-1);
  return materialOnSite({
    purchases: purchases.map((p) => ({ date: p.date, quantity: p.quantity ?? 0 })),
    usages,
    lastCount: lc ? { date: lc.date, counted: lc.countedQuantity } : null,
    asOf,
  }).onSite;
}

// ---------------------------------------------------------------- labour

export function parseLines(json: string): LabourLine[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function labourData() {
  const logs = await prisma.labourLog.findMany({
    where: { deletedAt: null, expense: { deletedAt: null } },
    include: { stage: true, expense: { include: { payments: { where: { deletedAt: null } } } } },
    orderBy: [{ dateFrom: "desc" }, { id: "desc" }],
  });
  const rows = logs.map((l) => {
    const lines = parseLines(l.lines);
    return { ...l, parsed: lines, manDays: labourManDays(lines) };
  });
  const weekly = new Map<string, { manDays: number; cost: number }>();
  const monthly = new Map<string, { manDays: number; cost: number }>();
  for (const r of rows) {
    const w = weekStart(r.dateFrom);
    const m = monthKey(r.dateFrom);
    const wv = weekly.get(w) ?? { manDays: 0, cost: 0 };
    wv.manDays += r.manDays;
    wv.cost += r.total;
    weekly.set(w, wv);
    const mv = monthly.get(m) ?? { manDays: 0, cost: 0 };
    mv.manDays += r.manDays;
    mv.cost += r.total;
    monthly.set(m, mv);
  }
  const sortDesc = (a: [string, unknown], b: [string, unknown]) => (a[0] < b[0] ? 1 : -1);
  return {
    rows,
    weekly: [...weekly.entries()].sort(sortDesc).map(([k, v]) => ({ key: k, ...v })),
    monthly: [...monthly.entries()].sort(sortDesc).map(([k, v]) => ({ key: k, ...v })),
  };
}

// ---------------------------------------------------------------- dashboard

export type DashboardFilters = { from?: string; to?: string; stageId?: number };

export async function getDashboard(f: DashboardFilters) {
  const t = today();
  const asOf = f.to && f.to < t ? f.to : t;
  const [project, settings, stages, categories] = await Promise.all([
    prisma.project.findUnique({ where: { id: 1 } }),
    getSettings(),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  const totalBudget = project?.totalBudget ?? 0;

  const rangeWhere = expenseWhere({ from: f.from, to: f.to, stageId: f.stageId });
  const [exps, allExps, balance, fundsInRange, lastRecon, pending, schedule, catBudgets, recentFunds, recentExps, materials, lastBackup] =
    await Promise.all([
      listExpensesLite(rangeWhere),
      f.from || f.to || f.stageId ? listExpensesLite({ deletedAt: null }) : Promise.resolve(null),
      getBalance(asOf),
      prisma.fund.aggregate({
        _sum: { amount: true },
        where: { deletedAt: null, ...(f.from || f.to ? { date: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}) },
      }),
      prisma.reconciliation.findFirst({ where: { deletedAt: null }, orderBy: [{ date: "desc" }, { id: "desc" }], include: { adjustments: { where: { deletedAt: null } } } }),
      getPending(),
      prisma.agreementSchedule.findMany({
        where: { deletedAt: null, OR: [{ expenseId: null }, { expense: { deletedAt: { not: null } } }], agreement: { deletedAt: null }, dueDate: { lte: addDays(t, 7) } },
        include: { agreement: { include: { contractor: true } } },
        orderBy: { dueDate: "asc" },
      }),
      prisma.categoryBudget.findMany({ include: { category: true, stage: true } }),
      prisma.fund.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.expense.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 10, include: { category: true, vendor: true } }),
      materialSummaries(),
      Promise.resolve(settings.lastBackupAt),
    ]);
  const everything = allExps ?? exps;

  const totalSpent = exps.reduce((a, e) => a + e.amount, 0);
  const outstanding = exps.reduce((a, e) => a + e.remaining, 0);

  // Stage progress (spend in the selected date range).
  const spentByStage = new Map<number | null, number>();
  for (const e of exps) spentByStage.set(e.stageId, (spentByStage.get(e.stageId) ?? 0) + e.amount);
  const stageRows = stages
    .filter((s) => !f.stageId || s.id === f.stageId)
    .map((s) => {
      const spent = spentByStage.get(s.id) ?? 0;
      return { id: s.id, name: label(s, settings.showUrdu), status: s.status, budget: s.budget, spent, remaining: s.budget - spent, health: budgetHealth(s.budget, spent) };
    });
  const unstaged = spentByStage.get(null) ?? 0;

  const inProgress = stages.filter((s) => s.status === "in_progress");
  const current = inProgress.at(-1) ?? null;
  const currentStage = current
    ? { id: current.id, name: label(current, settings.showUrdu), days: current.startDate ? daysBetween(current.startDate, t) : null, startDate: current.startDate }
    : null;

  const selectedStage = f.stageId ? stages.find((s) => s.id === f.stageId) : undefined;
  const budgetForProgress = selectedStage ? selectedStage.budget : totalBudget;

  // Monthly and cumulative series.
  const dates = everything.map((e) => e.date).sort();
  const seriesStart = f.from ?? project?.startDate ?? dates[0] ?? t;
  const lastExpense = dates.at(-1) ?? t;
  const seriesEnd = f.to ?? (lastExpense > t ? lastExpense : t);
  const months = monthRange(monthKey(seriesStart < seriesEnd ? seriesStart : seriesEnd), monthKey(seriesEnd));
  const byMonth = new Map<string, number>();
  for (const e of exps) byMonth.set(monthKey(e.date), (byMonth.get(monthKey(e.date)) ?? 0) + e.amount);
  let before = 0;
  if (f.from) {
    // Cumulative line starts from spend already incurred before the range.
    const stagePart = f.stageId ? (e: LiteExpense) => e.stageId === f.stageId : () => true;
    before = everything.filter((e) => e.date < f.from! && stagePart(e)).reduce((a, e) => a + e.amount, 0);
  }
  const planStart = selectedStage?.startDate ?? project?.startDate ?? null;
  const planEnd = selectedStage?.endDate ?? project?.targetEndDate ?? null;
  const plannedAt = (day: string): number | null => {
    if (!(planStart && planEnd && budgetForProgress > 0 && planEnd > planStart)) return null;
    const frac = Math.min(Math.max(daysBetween(planStart, day) / daysBetween(planStart, planEnd), 0), 1);
    return Math.round(budgetForProgress * frac);
  };
  let cum = before;
  const monthly = months.map((m) => {
    const spent = byMonth.get(m) ?? 0;
    cum += spent;
    return { month: m, spent, cumulative: cum, planned: plannedAt(lastDayOfMonth(m)) };
  });
  // Starting point so the cumulative line always has somewhere to start from.
  const cumulativeStart = { cumulative: before, planned: months.length ? plannedAt(addDays(`${months[0]}-01`, -1)) : null };

  // Projections use the whole project, not the filter.
  const allByStage = new Map<number | null, number>();
  for (const e of everything) allByStage.set(e.stageId, (allByStage.get(e.stageId) ?? 0) + e.amount);
  const allSpent = everything.reduce((a, e) => a + e.amount, 0);
  const projectionStages = projectByStages(
    stages.map((s) => ({ budget: s.budget, spent: allByStage.get(s.id) ?? 0, status: s.status })),
    allByStage.get(null) ?? 0,
    totalBudget,
  );
  const burn = projectByBurnRate({ spent: allSpent, startDate: project?.startDate ?? dates[0] ?? null, today: t, targetEndDate: project?.targetEndDate ?? null });

  // Category breakdown.
  const byCat = new Map<number, number>();
  for (const e of exps) byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + e.amount);
  const categoryBreakdown = categories
    .map((c) => ({ id: c.id, name: label(c, settings.showUrdu), value: byCat.get(c.id) ?? 0 }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

  // Top vendors by total paid in the range.
  const [vendorRows, subRows] = await Promise.all([
    prisma.vendor.findMany({ select: { id: true, name: true } }),
    prisma.subCategory.findMany({ select: { id: true, name: true, urduName: true } }),
  ]);
  const vendorName = new Map(vendorRows.map((v) => [v.id, v.name]));
  const subById = new Map(subRows.map((x) => [x.id, x]));
  const byVendor = new Map<number, { name: string; paid: number }>();
  for (const e of exps) {
    if (!e.vendorId) continue;
    const v = byVendor.get(e.vendorId) ?? { name: vendorName.get(e.vendorId) ?? "Vendor", paid: 0 };
    v.paid += e.paid;
    byVendor.set(e.vendorId, v);
  }
  const topVendors = [...byVendor.entries()].map(([id, v]) => ({ id, ...v })).filter((v) => v.paid > 0).sort((a, b) => b.paid - a.paid).slice(0, 5);

  // Top material line items.
  const matKey = new Map<string, { name: string; unit: string; quantity: number; amount: number }>();
  for (const e of exps) {
    if (e.categoryId !== settings.catMaterialsId) continue;
    const sub = e.subCategoryId ? subById.get(e.subCategoryId) : undefined;
    const name = sub ? label(sub, settings.showUrdu) : e.description;
    const k = `${name}|${e.unit ?? ""}`;
    const v = matKey.get(k) ?? { name, unit: e.unit ?? "", quantity: 0, amount: 0 };
    v.quantity += e.quantity ?? 0;
    v.amount += e.amount;
    matKey.set(k, v);
  }
  const topMaterials = [...matKey.values()].sort((a, b) => b.amount - a.amount).slice(0, 5);

  // Needs attention.
  const overBudget: { label: string; budget: number; spent: number }[] = [];
  for (const s of stageRows) if (s.health === "over" && s.budget > 0) overBudget.push({ label: `Stage: ${s.name}`, budget: s.budget, spent: s.spent });
  for (const b of catBudgets) {
    const spent = everything.filter((e) => e.categoryId === b.categoryId && (b.stageId === null || e.stageId === b.stageId)).reduce((a, e) => a + e.amount, 0);
    if (b.amount > 0 && spent > b.amount) {
      overBudget.push({
        label: `Category: ${label(b.category, settings.showUrdu)}${b.stage ? ` in ${label(b.stage, settings.showUrdu)}` : ""}`,
        budget: b.amount,
        spent,
      });
    }
  }
  if (!f.stageId && totalBudget > 0 && allSpent > totalBudget) overBudget.unshift({ label: "Whole project", budget: totalBudget, spent: allSpent });

  const reconDays = lastRecon ? daysBetween(lastRecon.date, t) : null;
  const reconAdjusted = lastRecon ? lastRecon.adjustments.reduce((a, x) => a + x.amount, 0) : 0;
  const reconNudge = balance.given > 0 && (reconDays === null || reconDays > settings.reconReminderDays);
  const backupDays = lastBackup ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000) : null;
  const backupNudge = (balance.given > 0 || everything.length > 0) && (backupDays === null || backupDays > settings.backupReminderDays);

  const recent = [
    ...recentFunds.map((x) => ({ kind: "fund" as const, id: x.id, date: x.date, amount: x.amount, title: `Given to brother (${x.method})`, sub: x.note, createdAt: x.createdAt })),
    ...recentExps.map((x) => ({
      kind: "expense" as const,
      id: x.id,
      date: x.date,
      amount: x.amount,
      title: x.description,
      sub: [label(x.category, settings.showUrdu), x.vendor?.name].filter(Boolean).join(" · "),
      createdAt: x.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10);

  return {
    project,
    settings,
    asOf,
    filters: f,
    headline: { given: fundsInRange._sum.amount ?? 0, spent: totalSpent, cash: balance.expected, outstanding },
    progress: { budget: budgetForProgress, spent: totalSpent, label: selectedStage ? label(selectedStage, settings.showUrdu) : "Whole project" },
    stageRows,
    unstaged,
    currentStage,
    monthly,
    cumulativeStart,
    projection: { byStages: projectionStages, burn, spent: allSpent, totalBudget },
    categoryBreakdown,
    topVendors,
    topMaterials,
    attention: {
      pending: pending.items.slice(0, 6),
      pendingCount: pending.items.length,
      pendingTotal: pending.total,
      overdueCount: pending.items.filter((p) => p.overdue).length,
      overBudget,
      lastRecon: lastRecon ? { date: lastRecon.date, gap: lastRecon.gap, adjusted: reconAdjusted, days: reconDays } : null,
      reconNudge,
      schedule: schedule.map((s) => ({ ...s, overdue: s.dueDate < t })),
      backupDays,
      backupNudge,
      stockIssues: materials.filter((m) => m.flag !== "ok").map((m) => ({ id: m.id, name: m.name, flag: m.flag, onSite: m.onSite, unit: m.unit })),
    },
    recent,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

// ---------------------------------------------------------------- reports

export async function monthlyReport(month: string) {
  const start = `${month}-01`;
  const end = lastDayOfMonth(month);
  const settings = await getSettings();
  const [funds, exps, opening, closing, categories, stages] = await Promise.all([
    prisma.fund.findMany({ where: { deletedAt: null, date: { gte: start, lte: end } }, orderBy: { date: "asc" } }),
    listExpenses({ deletedAt: null, date: { gte: start, lte: end } }),
    getBalance(addDays(start, -1)),
    getBalance(end),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } }),
  ]);
  const sumBy = (key: (e: ExpenseRow) => number | null) => {
    const m = new Map<number | null, number>();
    for (const e of exps) m.set(key(e), (m.get(key(e)) ?? 0) + e.amount);
    return m;
  };
  const cat = sumBy((e) => e.categoryId);
  const stg = sumBy((e) => e.stageId);
  // Payables as of month end: expenses up to month end minus payments up to month end.
  const upTo = await prisma.expense.findMany({
    where: { deletedAt: null, date: { lte: end } },
    select: { amount: true, payments: { where: { deletedAt: null, date: { lte: end } }, select: { amount: true } } },
  });
  const payables = upTo.reduce((a, e) => a + remaining(e.amount, e.payments.reduce((s, p) => s + p.amount, 0)), 0);
  return {
    month,
    funds,
    fundsTotal: funds.reduce((a, x) => a + x.amount, 0),
    spentTotal: exps.reduce((a, x) => a + x.amount, 0),
    byCategory: categories.map((c) => ({ name: label(c, settings.showUrdu), value: cat.get(c.id) ?? 0 })).filter((x) => x.value > 0),
    byStage: [
      ...stages.map((s) => ({ name: label(s, settings.showUrdu), value: stg.get(s.id) ?? 0 })),
      { name: "No stage", value: stg.get(null) ?? 0 },
    ].filter((x) => x.value > 0),
    opening: opening.expected,
    closing: closing.expected,
    payables,
    expenses: exps,
  };
}

export async function stageReport() {
  const settings = await getSettings();
  const stages = await prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } });
  const exps = await listExpensesLite({ deletedAt: null });
  return stages.map((s) => {
    const mine = exps.filter((e) => e.stageId === s.id);
    const actual = mine.reduce((a, e) => a + e.amount, 0);
    const ds = mine.map((e) => e.date).sort();
    const startDate = s.startDate ?? ds[0] ?? null;
    const endDate = s.endDate ?? (s.status === "complete" ? ds.at(-1) ?? null : null);
    const duration = startDate ? daysBetween(startDate, endDate ?? today()) : null;
    const top = [...mine].sort((a, b) => b.amount - a.amount).slice(0, 5);
    return { ...s, label: label(s, settings.showUrdu), actual, variance: s.budget - actual, startDate, endDate, duration, top, count: mine.length };
  });
}

export async function vendorStatement(vendorId: number) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return null;
  const exps = await listExpenses({ deletedAt: null, vendorId });
  type Line = { date: string; kind: "purchase" | "payment"; text: string; debit: number; credit: number; expenseId: number; balance?: number };
  const lines: Line[] = [];
  for (const e of exps) {
    lines.push({ date: e.date, kind: "purchase", text: e.description, debit: e.amount, credit: 0, expenseId: e.id });
    for (const p of e.payments) lines.push({ date: p.date, kind: "payment", text: `Payment (${p.method}) for ${e.description}`, debit: 0, credit: p.amount, expenseId: e.id });
  }
  lines.sort((a, b) => (a.date === b.date ? (a.kind === b.kind ? 0 : a.kind === "purchase" ? -1 : 1) : a.date < b.date ? -1 : 1));
  let bal = 0;
  for (const l of lines) {
    bal += l.debit - l.credit;
    l.balance = bal;
  }
  return {
    vendor,
    lines,
    purchased: exps.reduce((a, e) => a + e.amount, 0),
    paid: exps.reduce((a, e) => a + e.paid, 0),
    owed: exps.reduce((a, e) => a + e.remaining, 0),
  };
}

// ---------------------------------------------------------------- search

export async function search(q: string) {
  const term = q.trim();
  if (!term) return null;
  const [expenses, vendors, contractors, funds, agreements] = await Promise.all([
    listExpenses(expenseWhere({ q: term }), 100),
    prisma.vendor.findMany({ where: { deletedAt: null, OR: [{ name: { contains: term } }, { supplies: { contains: term } }, { note: { contains: term } }, { phone: { contains: term } }] } }),
    prisma.contractor.findMany({ where: { deletedAt: null, OR: [{ name: { contains: term } }, { trade: { contains: term } }, { note: { contains: term } }, { phone: { contains: term } }] } }),
    prisma.fund.findMany({ where: { deletedAt: null, OR: [{ note: { contains: term } }, { method: { contains: term } }] }, orderBy: { date: "desc" } }),
    prisma.agreement.findMany({ where: { deletedAt: null, OR: [{ scope: { contains: term } }, { note: { contains: term } }] }, include: { contractor: true } }),
  ]);
  return { expenses, vendors, contractors, funds, agreements };
}

// ---------------------------------------------------------------- misc helpers

export function monthsElapsed(start: string | null | undefined): number {
  return start ? Math.max(monthsBetween(start, today()), 0) : 0;
}

export async function getAudit(entity: string, entityId: number) {
  return prisma.auditLog.findMany({ where: { entity, entityId }, orderBy: { id: "desc" } });
}

export type { AppSettings };
