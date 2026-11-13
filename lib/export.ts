import ExcelJS from "exceljs";
import { prisma } from "./db";
import { listExpenses, parseLines, type ExpenseRow } from "./queries";

type Col = { header: string; key: string; width?: number; money?: boolean };

function sheet(wb: ExcelJS.Workbook, name: string, cols: Col[], rows: Record<string, unknown>[]) {
  const ws = wb.addWorksheet(name);
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 16 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  for (const r of rows) ws.addRow(r);
  cols.forEach((c, i) => {
    if (c.money) ws.getColumn(i + 1).numFmt = "#,##,##0";
  });
  return ws;
}

const expenseCols: Col[] = [
  { header: "ID", key: "id", width: 7 },
  { header: "Date", key: "date", width: 12 },
  { header: "Description", key: "description", width: 34 },
  { header: "Collective", key: "collective", width: 24 },
  { header: "Category", key: "category" },
  { header: "Sub-category", key: "sub" },
  { header: "Stage", key: "stage", width: 22 },
  { header: "Vendor", key: "vendor", width: 20 },
  { header: "Contractor", key: "contractor", width: 20 },
  { header: "Quantity", key: "quantity", width: 10 },
  { header: "Unit", key: "unit", width: 8 },
  { header: "Unit price", key: "unitPrice", money: true },
  { header: "Amount", key: "amount", money: true },
  { header: "Paid", key: "paid", money: true },
  { header: "Remaining", key: "remaining", money: true },
  { header: "Status", key: "status", width: 10 },
  { header: "Paid by", key: "paidBy", width: 10 },
  { header: "Due date", key: "dueDate", width: 12 },
  { header: "Note", key: "note", width: 30 },
];

function expenseRow(e: ExpenseRow) {
  return {
    id: e.id,
    date: e.date,
    description: e.description,
    collective: e.group?.title ?? "",
    category: e.category.name,
    sub: e.subCategory?.name ?? "",
    stage: e.stage?.name ?? "",
    vendor: e.vendor?.name ?? "",
    contractor: e.agreement?.contractor.name ?? "",
    quantity: e.quantity ?? "",
    unit: e.unit ?? "",
    unitPrice: e.unitPrice ?? "",
    amount: e.amount,
    paid: e.paid,
    remaining: e.remaining,
    status: e.paymentStatus,
    paidBy: e.paidBy,
    dueDate: e.dueDate ?? "",
    note: e.note,
  };
}

export async function expensesWorkbook(rows: ExpenseRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Ghar Hisaab";
  sheet(wb, "Expenses", expenseCols, rows.map(expenseRow));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function ledgerWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Ghar Hisaab";
  const nd = { deletedAt: null };
  const [project, funds, expenses, payments, vendors, contractors, agreements, schedule, recons, adjustments, labour, materials, usages, counts, stages, catBudgets, categories] = await Promise.all([
    prisma.project.findUnique({ where: { id: 1 } }),
    prisma.fund.findMany({ where: nd, orderBy: { date: "asc" } }),
    listExpenses({ deletedAt: null }),
    prisma.payment.findMany({ where: { ...nd, expense: nd }, include: { expense: true }, orderBy: { date: "asc" } }),
    prisma.vendor.findMany({ where: nd, orderBy: { name: "asc" } }),
    prisma.contractor.findMany({ where: nd, orderBy: { name: "asc" } }),
    prisma.agreement.findMany({ where: nd, include: { contractor: true, stage: true } }),
    prisma.agreementSchedule.findMany({ where: nd, include: { agreement: { include: { contractor: true } } }, orderBy: { dueDate: "asc" } }),
    prisma.reconciliation.findMany({ where: nd, orderBy: { date: "asc" } }),
    prisma.adjustment.findMany({ where: nd, orderBy: { date: "asc" } }),
    prisma.labourLog.findMany({ where: { ...nd, expense: nd }, include: { stage: true }, orderBy: { dateFrom: "asc" } }),
    prisma.material.findMany({ where: nd }),
    prisma.materialUsage.findMany({ where: nd, include: { material: true, stage: true }, orderBy: { date: "asc" } }),
    prisma.materialCount.findMany({ where: nd, include: { material: true }, orderBy: { date: "asc" } }),
    prisma.stage.findMany({ where: nd, orderBy: { sortOrder: "asc" } }),
    prisma.categoryBudget.findMany({ include: { category: true, stage: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { subCategories: true } }),
  ]);

  sheet(
    wb,
    "Project",
    [
      { header: "Field", key: "k", width: 22 },
      { header: "Value", key: "v", width: 40 },
    ],
    [
      { k: "Name", v: project?.name },
      { k: "Address", v: project?.address },
      { k: "Plot size", v: project?.plotSize },
      { k: "Covered area", v: project?.coveredArea },
      { k: "Start date", v: project?.startDate ?? "" },
      { k: "Target completion", v: project?.targetEndDate ?? "" },
      { k: "Total budget", v: project?.totalBudget },
      { k: "Exported at", v: new Date().toLocaleString("en-PK") },
    ],
  );
  sheet(
    wb,
    "Funds",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Date", key: "date", width: 12 },
      { header: "Amount", key: "amount", money: true },
      { header: "Method", key: "method" },
      { header: "Note", key: "note", width: 40 },
    ],
    funds,
  );
  sheet(wb, "Expenses", expenseCols, expenses.map(expenseRow));
  sheet(
    wb,
    "Payments",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Date", key: "date", width: 12 },
      { header: "Expense ID", key: "expenseId", width: 10 },
      { header: "Expense", key: "expense", width: 34 },
      { header: "Amount", key: "amount", money: true },
      { header: "Method", key: "method" },
      { header: "Paid by", key: "paidBy" },
      { header: "Note", key: "note", width: 30 },
    ],
    payments.map((p) => ({ ...p, expense: p.expense.description })),
  );
  sheet(
    wb,
    "Vendors",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Name", key: "name", width: 24 },
      { header: "Phone", key: "phone" },
      { header: "Location", key: "location", width: 24 },
      { header: "Supplies", key: "supplies", width: 24 },
      { header: "Note", key: "note", width: 30 },
    ],
    vendors,
  );
  sheet(
    wb,
    "Contractors",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Name", key: "name", width: 24 },
      { header: "Phone", key: "phone" },
      { header: "Trade", key: "trade" },
      { header: "Note", key: "note", width: 30 },
    ],
    contractors,
  );
  sheet(
    wb,
    "Agreements",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Contractor", key: "contractor", width: 22 },
      { header: "Scope", key: "scope", width: 34 },
      { header: "Stage", key: "stage", width: 20 },
      { header: "Pricing", key: "pricingType" },
      { header: "Rate", key: "rate", money: true },
      { header: "Est. quantity", key: "estimatedQuantity" },
      { header: "Agreed total", key: "agreedTotal", money: true },
      { header: "Start", key: "startDate", width: 12 },
      { header: "Expected end", key: "expectedEndDate", width: 12 },
      { header: "% complete", key: "percentComplete", width: 10 },
    ],
    agreements.map((a) => ({ ...a, contractor: a.contractor.name, stage: a.stage?.name ?? "" })),
  );
  sheet(
    wb,
    "Installment plan",
    [
      { header: "Contractor", key: "contractor", width: 22 },
      { header: "Scope", key: "scope", width: 30 },
      { header: "Due date", key: "dueDate", width: 12 },
      { header: "Amount", key: "amount", money: true },
      { header: "Paid expense ID", key: "expenseId", width: 14 },
      { header: "Note", key: "note", width: 30 },
    ],
    schedule.map((s) => ({ ...s, contractor: s.agreement.contractor.name, scope: s.agreement.scope, expenseId: s.expenseId ?? "" })),
  );
  sheet(
    wb,
    "Reconciliations",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Date", key: "date", width: 12 },
      { header: "Expected", key: "expectedBalance", money: true },
      { header: "Reported", key: "reportedBalance", money: true },
      { header: "Gap", key: "gap", money: true },
      { header: "Note", key: "note", width: 30 },
    ],
    recons,
  );
  sheet(
    wb,
    "Adjustments",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Date", key: "date", width: 12 },
      { header: "Reconciliation ID", key: "reconciliationId", width: 16 },
      { header: "Amount", key: "amount", money: true },
      { header: "Reason", key: "reason", width: 20 },
      { header: "Note", key: "note", width: 30 },
    ],
    adjustments,
  );
  sheet(
    wb,
    "Labour",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "From", key: "dateFrom", width: 12 },
      { header: "To", key: "dateTo", width: 12 },
      { header: "Stage", key: "stage", width: 20 },
      { header: "Lines", key: "lines", width: 50 },
      { header: "Total", key: "total", money: true },
      { header: "Note", key: "note", width: 30 },
    ],
    labour.map((l) => ({
      ...l,
      stage: l.stage?.name ?? "",
      lines: parseLines(l.lines)
        .map((x) => `${x.count} ${x.role} x ${x.days} days @ ${x.rate}`)
        .join("; "),
    })),
  );
  sheet(
    wb,
    "Materials",
    [
      { header: "ID", key: "id", width: 7 },
      { header: "Name", key: "name", width: 20 },
      { header: "Unit", key: "unit" },
      { header: "Tracked", key: "tracked" },
    ],
    materials,
  );
  sheet(
    wb,
    "Material usage",
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Material", key: "material", width: 18 },
      { header: "Quantity", key: "quantity" },
      { header: "Stage", key: "stage", width: 20 },
      { header: "Note", key: "note", width: 30 },
    ],
    usages.map((u) => ({ ...u, material: u.material.name, stage: u.stage?.name ?? "" })),
  );
  sheet(
    wb,
    "Stock counts",
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Material", key: "material", width: 18 },
      { header: "Counted", key: "countedQuantity" },
      { header: "Expected", key: "expectedQuantity" },
      { header: "Difference", key: "difference" },
      { header: "Note", key: "note", width: 30 },
    ],
    counts.map((c) => ({ ...c, material: c.material.name })),
  );
  sheet(
    wb,
    "Stages and budgets",
    [
      { header: "Stage", key: "name", width: 30 },
      { header: "Status", key: "status" },
      { header: "Start", key: "startDate", width: 12 },
      { header: "End", key: "endDate", width: 12 },
      { header: "Budget", key: "budget", money: true },
    ],
    stages,
  );
  sheet(
    wb,
    "Category budgets",
    [
      { header: "Category", key: "category", width: 22 },
      { header: "Stage", key: "stage", width: 22 },
      { header: "Budget", key: "amount", money: true },
    ],
    catBudgets.map((b) => ({ category: b.category.name, stage: b.stage?.name ?? "All stages", amount: b.amount })),
  );
  sheet(
    wb,
    "Categories",
    [
      { header: "Category", key: "category", width: 22 },
      { header: "Sub-category", key: "sub", width: 22 },
      { header: "Archived", key: "archived" },
    ],
    categories.flatMap((c) => [{ category: c.name, sub: "", archived: c.archived }, ...c.subCategories.map((s) => ({ category: c.name, sub: s.name, archived: s.archived }))]),
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
