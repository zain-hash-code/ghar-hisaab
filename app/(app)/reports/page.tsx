import Link from "next/link";
import { prisma } from "@/lib/db";
import { agreementSummaries, monthlyReport, stageReport, vendorStatement } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate, monthLabel, monthRange, today } from "@/lib/dates";
import { sp1, type SearchParams } from "@/lib/view";
import { PrintButton } from "@/components/Shell";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { Badge, btn, Card, Empty, inputCls, PageHeader, Stat, StageStatusBadge, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";

const TABS = [
  { key: "monthly", label: "Monthly summary" },
  { key: "stage", label: "Stage summary" },
  { key: "vendor", label: "Vendor statement" },
  { key: "contractor", label: "Contractor statement" },
];

function Breakdown({ title, rows, total }: { title: string; rows: { name: string; value: number }[]; total: number }) {
  return (
    <Card title={title} pad={false}>
      {rows.length ? (
        <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
          <table className={`${tableCls} mobile-cards`}>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={thR}>Amount</th>
                <th className={thR}>Share</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td className={`${td} card-span font-medium`} data-label="Name">
                    {r.name}
                  </td>
                  <td className={tdR} data-label="Amount">
                    {pkr(r.value)}
                  </td>
                  <td className={`${tdR} md:w-16 text-muted`} data-label="Share">
                    {total ? Math.round((r.value / total) * 100) : 0}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-4 text-sm text-ink-2">Nothing this month.</p>
      )}
    </Card>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const type = sp1(sp, "type") ?? "monthly";
  const project = await prisma.project.findUnique({ where: { id: 1 } });
  const t = today();
  const firstDate = (await prisma.expense.findFirst({ where: { deletedAt: null }, orderBy: { date: "asc" }, select: { date: true } }))?.date ?? project?.startDate ?? t;
  const months = monthRange(firstDate.slice(0, 7), t.slice(0, 7)).reverse();
  const month = sp1(sp, "month") ?? t.slice(0, 7);
  const tabLabel = TABS.find((x) => x.key === type)?.label ?? "Report";

  return (
    <div>
      <div className="print-only mb-5 border-b-2 border-black pb-3">
        <div className="flex items-baseline justify-between gap-4">
          <div className="text-xl font-bold tracking-tight">{project?.name ?? "Ghar Hisaab"}</div>
          <div className="text-xs font-semibold uppercase tracking-wider">Ghar Hisaab</div>
        </div>
        <div className="mt-1 text-sm">
          {[project?.address, tabLabel, `Printed ${fmtDate(t)}`].filter(Boolean).join(" · ")}
        </div>
      </div>
      <PageHeader
        title="Reports"
        subtitle="Summaries to review or share. Print any report to PDF."
        actions={
          <>
            <a href="/api/export/ledger" className={btn} data-testid="export-ledger">
              Export full ledger to Excel
            </a>
            <PrintButton />
          </>
        }
      />
      <nav aria-label="Report type" className="no-print mb-5 flex flex-wrap gap-1.5 border-b border-line pb-2 sm:gap-1 sm:pb-0">
        {TABS.map((x) => (
          <Link
            key={x.key}
            href={`/reports?type=${x.key}`}
            className={`inline-flex items-center rounded-lg px-3 py-2 text-sm transition-colors sm:rounded-b-none sm:rounded-t-lg sm:border-b-2 ${
              type === x.key
                ? "bg-accent-soft/75 font-semibold text-accent-ink sm:border-accent sm:bg-transparent"
                : "text-ink-2 hover:bg-surface-2 hover:text-ink sm:border-transparent"
            }`}
          >
            {x.label}
          </Link>
        ))}
      </nav>
      {type === "monthly" ? <Monthly month={month} months={months} /> : null}
      {type === "stage" ? <Stages /> : null}
      {type === "vendor" ? <Vendor id={Number(sp1(sp, "vendorId")) || 0} /> : null}
      {type === "contractor" ? <Contractor id={Number(sp1(sp, "agreementId")) || 0} /> : null}
    </div>
  );
}

async function Monthly({ month, months }: { month: string; months: string[] }) {
  const r = await monthlyReport(month);
  return (
    <div className="space-y-5" data-testid="report-monthly">
      <form method="get" className="no-print flex flex-wrap items-center gap-2">
        <input type="hidden" name="type" value="monthly" />
        <select name="month" defaultValue={month} className={`${inputCls} w-full sm:w-52`} aria-label="Month" data-testid="report-month">
          {(months.includes(month) ? months : [month, ...months]).map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        <button className={`${btn} w-full sm:w-auto`}>Show</button>
      </form>
      <h2 className="text-lg font-bold tracking-tight">{monthLabel(month)}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Stat label="Opening cash with brother" value={pkr(r.opening)} />
        <Stat label="Funds given" value={pkr(r.fundsTotal)} accent="info" testId="rep-funds" />
        <Stat label="Spent" value={pkr(r.spentTotal)} testId="rep-spent" />
        <Stat label="Closing cash with brother" value={pkr(r.closing)} tone={r.closing < 0 ? "bad" : undefined} accent={r.closing < 0 ? "bad" : "good"} testId="rep-closing" />
        <Stat label="Payables at month end" value={pkr(r.payables)} tone={r.payables > 0 ? "warn" : undefined} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Breakdown title="Spent by category" rows={r.byCategory} total={r.spentTotal} />
        <Breakdown title="Spent by stage" rows={r.byStage} total={r.spentTotal} />
      </div>
      <Card title="Funds given" pad={false}>
        {r.funds.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Method</th>
                  <th className={th}>Note</th>
                  <th className={thR}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {r.funds.map((f) => (
                  <tr key={f.id}>
                    <td className={`${td} whitespace-nowrap`} data-label="Date">
                      {fmtDate(f.date)}
                    </td>
                    <td className={td} data-label="Method">
                      {f.method}
                    </td>
                    <td className={td} data-label="Note">
                      {f.note || <span className="text-muted">—</span>}
                    </td>
                    <td className={`${tdR} font-medium`} data-label="Amount">
                      {pkr(f.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-ink-2">No funds given this month.</p>
        )}
      </Card>
      <Card title={`Expenses (${r.expenses.length})`} pad={false}>
        {r.expenses.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Description</th>
                  <th className={th}>Category</th>
                  <th className={th}>Stage</th>
                  <th className={thR}>Amount</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {[...r.expenses].reverse().map((e) => (
                  <tr key={e.id}>
                    <td className={`${td} whitespace-nowrap`} data-label="Date">
                      {fmtDate(e.date)}
                    </td>
                    <td className={`${td} card-span font-medium`} data-label="Description">
                      {e.description}
                    </td>
                    <td className={td} data-label="Category">
                      {e.category.name}
                    </td>
                    <td className={td} data-label="Stage">
                      {e.stage?.name ?? <span className="text-muted">—</span>}
                    </td>
                    <td className={`${tdR} font-medium`} data-label="Amount">
                      {pkr(e.amount)}
                    </td>
                    <td className={td} data-label="Status">
                      <StatusBadge status={e.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-ink-2">No expenses this month.</p>
        )}
      </Card>
    </div>
  );
}

async function Stages() {
  const rows = await stageReport();
  const totals = rows.reduce((a, r) => ({ budget: a.budget + r.budget, actual: a.actual + r.actual }), { budget: 0, actual: 0 });
  return (
    <div className="space-y-5" data-testid="report-stage">
      <Card pad={false}>
        <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
          <table className={`${tableCls} mobile-cards`}>
            <thead>
              <tr>
                <th className={th}>Stage</th>
                <th className={th}>Status</th>
                <th className={th}>Dates</th>
                <th className={thR}>Days</th>
                <th className={thR}>Budget</th>
                <th className={thR}>Actual</th>
                <th className={thR}>Variance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${td} card-span font-semibold`} data-label="Stage">
                    {r.label}
                  </td>
                  <td className={td} data-label="Status">
                    <StageStatusBadge status={r.status} />
                  </td>
                  <td className={`${td} text-xs`} data-label="Dates">
                    {r.startDate ? (
                      <>
                        {fmtDate(r.startDate)}
                        {r.endDate ? ` to ${fmtDate(r.endDate)}` : " to now"}
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className={tdR} data-label="Days">
                    {r.duration ?? <span className="text-muted">—</span>}
                  </td>
                  <td className={tdR} data-label="Budget">
                    {pkr(r.budget)}
                  </td>
                  <td className={tdR} data-label="Actual">
                    {pkr(r.actual)}
                  </td>
                  <td className={`${tdR} ${r.variance < 0 ? "font-semibold text-critical-ink" : ""}`} data-label="Variance">
                    {pkr(r.variance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line font-semibold">
                <td className={td} colSpan={4}>
                  Total
                </td>
                <td className={tdR}>
                  <span className="mr-1 text-xs font-normal text-muted md:hidden">Budget:</span>
                  {pkr(totals.budget)}
                </td>
                <td className={tdR}>
                  <span className="mr-1 text-xs font-normal text-muted md:hidden">Actual:</span>
                  {pkr(totals.actual)}
                </td>
                <td className={tdR}>
                  <span className="mr-1 text-xs font-normal text-muted md:hidden">Variance:</span>
                  {pkr(totals.budget - totals.actual)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {rows
          .filter((r) => r.top.length)
          .map((r) => (
            <Card key={r.id} title={`${r.label}: top items`} pad={false}>
              <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                <table className={`${tableCls} mobile-cards`}>
                  <thead>
                    <tr>
                      <th className={th}>Date</th>
                      <th className={th}>Description</th>
                      <th className={thR}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.top.map((e) => (
                      <tr key={e.id}>
                        <td className={`${td} whitespace-nowrap`} data-label="Date">
                          {fmtDate(e.date)}
                        </td>
                        <td className={`${td} card-span font-medium`} data-label="Description">
                          {e.description}
                        </td>
                        <td className={`${tdR} font-medium`} data-label="Amount">
                          {pkr(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
      </div>
    </div>
  );
}

async function Vendor({ id }: { id: number }) {
  const vendors = await prisma.vendor.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } });
  const s = id ? await vendorStatement(id) : null;
  return (
    <div className="space-y-5" data-testid="report-vendor">
      <form method="get" className="no-print flex flex-wrap items-center gap-2">
        <input type="hidden" name="type" value="vendor" />
        <select name="vendorId" defaultValue={id || ""} className={`${inputCls} w-full sm:w-64`} aria-label="Vendor">
          <option value="">Choose vendor...</option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <button className={`${btn} w-full sm:w-auto`}>Show</button>
      </form>
      {s ? (
        <>
          <h2 className="text-lg font-bold tracking-tight">
            {s.vendor.name} {s.vendor.phone ? <span className="text-sm font-normal text-ink-2">{s.vendor.phone}</span> : null}
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Purchased" value={pkr(s.purchased)} />
            <Stat label="Paid" value={pkr(s.paid)} accent="good" />
            <Stat label="Owed" value={pkr(s.owed)} tone={s.owed > 0 ? "warn" : undefined} accent={s.owed > 0 ? "warn" : "good"} />
          </div>
          <Card pad={false}>
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Entry</th>
                    <th className={thR}>Purchase</th>
                    <th className={thR}>Payment</th>
                    <th className={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {s.lines.map((l, i) => (
                    <tr key={i}>
                      <td className={`${td} whitespace-nowrap`} data-label="Date">
                        {fmtDate(l.date)}
                      </td>
                      <td className={`${td} card-span font-medium`} data-label="Entry">
                        {l.text}
                      </td>
                      <td className={tdR} data-label="Purchase">
                        {l.debit ? pkr(l.debit) : <span className="text-muted">—</span>}
                      </td>
                      <td className={tdR} data-label="Payment">
                        {l.credit ? pkr(l.credit) : <span className="text-muted">—</span>}
                      </td>
                      <td className={`${tdR} card-span font-semibold`} data-label="Balance">
                        {pkr(l.balance ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <Empty>Choose a vendor to see the statement.</Empty>
      )}
    </div>
  );
}

async function Contractor({ id }: { id: number }) {
  const all = await agreementSummaries();
  const a = all.find((x) => x.id === id);
  return (
    <div className="space-y-5" data-testid="report-contractor">
      <form method="get" className="no-print flex flex-wrap items-center gap-2">
        <input type="hidden" name="type" value="contractor" />
        <select name="agreementId" defaultValue={id || ""} className={`${inputCls} w-full sm:w-80`} aria-label="Agreement">
          <option value="">Choose agreement...</option>
          {all.map((x) => (
            <option key={x.id} value={x.id}>
              {x.contractor.name}: {x.scope}
            </option>
          ))}
        </select>
        <button className={`${btn} w-full sm:w-auto`}>Show</button>
      </form>
      {a ? (
        <>
          <h2 className="text-lg font-bold tracking-tight">
            {a.contractor.name}: {a.scope}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Agreed" value={pkr(a.agreedTotal)} accent="info" />
            <Stat label="Paid" value={pkr(a.paid)} accent="good" />
            <Stat label="Remaining" value={pkr(a.remaining)} tone={a.remaining < 0 ? "bad" : undefined} />
            <Stat label="Work done" value={`${a.percentComplete}%`} />
          </div>
          <Card title="Installments" pad={false}>
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Description</th>
                    <th className={thR}>Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {a.expenses.map((e) => (
                    <tr key={e.id}>
                      <td className={`${td} whitespace-nowrap`} data-label="Date">
                        {fmtDate(e.date)}
                      </td>
                      <td className={`${td} card-span font-medium`} data-label="Description">
                        {e.description}
                      </td>
                      <td className={`${tdR} font-medium`} data-label="Paid">
                        {pkr(e.paid)}
                      </td>
                    </tr>
                  ))}
                  {!a.expenses.length ? (
                    <tr>
                      <td className={`${td} card-span text-ink-2`} colSpan={3}>
                        No installments.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
          {a.schedule.length ? (
            <Card title="Planned installments" pad={false}>
              <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
                <table className={`${tableCls} mobile-cards`}>
                  <thead>
                    <tr>
                      <th className={th}>Due date</th>
                      <th className={th}>Note</th>
                      <th className={thR}>Amount</th>
                      <th className={th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.schedule.map((s) => (
                      <tr key={s.id}>
                        <td className={`${td} whitespace-nowrap`} data-label="Due date">
                          {fmtDate(s.dueDate)}
                        </td>
                        <td className={`${td} card-span`} data-label="Note">
                          {s.note || <span className="text-muted">—</span>}
                        </td>
                        <td className={`${tdR} font-medium`} data-label="Amount">
                          {pkr(s.amount)}
                        </td>
                        <td className={td} data-label="Status">
                          {s.expenseId ? (
                            <Badge tone="good">
                              <CheckIcon size={12} /> Paid
                            </Badge>
                          ) : s.dueDate < today() ? (
                            <Badge tone="bad">
                              <AlertIcon size={12} /> Overdue
                            </Badge>
                          ) : (
                            <Badge>Due</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </>
      ) : (
        <Empty>Choose an agreement to see the statement.</Empty>
      )}
    </div>
  );
}
