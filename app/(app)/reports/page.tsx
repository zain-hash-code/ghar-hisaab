import Link from "next/link";
import { prisma } from "@/lib/db";
import { agreementSummaries, monthlyReport, stageReport, vendorStatement } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate, monthLabel, monthRange, today } from "@/lib/dates";
import { sp1, type SearchParams } from "@/lib/view";
import { PrintButton } from "@/components/Shell";
import { btn, Card, Empty, inputCls, PageHeader, Stat, StageStatusBadge, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";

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
        <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td className={td}>{r.name}</td>
                <td className={tdR}>{pkr(r.value)}</td>
                <td className={tdR + " w-16 text-muted"}>{total ? Math.round((r.value / total) * 100) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : (
        <p className="p-4 text-ink-2">Nothing this month.</p>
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
      <div className="print-only mb-4 border-b border-black pb-2">
        <div className="text-lg font-bold">{project?.name}</div>
        <div className="text-sm">
          {project?.address} · {tabLabel} · Printed {fmtDate(t)}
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
      <div className="no-print mb-5 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((x) => (
          <Link key={x.key} href={`/reports?type=${x.key}`} className={`-mb-px border-b-2 px-3 py-2 ${type === x.key ? "border-accent font-semibold text-accent-ink" : "border-transparent text-ink-2 hover:text-ink"}`}>
            {x.label}
          </Link>
        ))}
      </div>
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
      <form method="get" className="no-print flex items-center gap-2">
        <input type="hidden" name="type" value="monthly" />
        <select name="month" defaultValue={month} className={inputCls + " w-48"} aria-label="Month" data-testid="report-month">
          {(months.includes(month) ? months : [month, ...months]).map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        <button className={btn}>Show</button>
      </form>
      <h2 className="text-lg font-semibold">{monthLabel(month)}</h2>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Opening cash with brother" value={pkr(r.opening)} />
        <Stat label="Funds given" value={pkr(r.fundsTotal)} testId="rep-funds" />
        <Stat label="Spent" value={pkr(r.spentTotal)} testId="rep-spent" />
        <Stat label="Closing cash with brother" value={pkr(r.closing)} testId="rep-closing" />
        <Stat label="Payables at month end" value={pkr(r.payables)} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Breakdown title="Spent by category" rows={r.byCategory} total={r.spentTotal} />
        <Breakdown title="Spent by stage" rows={r.byStage} total={r.spentTotal} />
      </div>
      <Card title="Funds given" pad={false}>
        {r.funds.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
            <tbody>
              {r.funds.map((f) => (
                <tr key={f.id}>
                  <td className={td}>{fmtDate(f.date)}</td>
                  <td className={td}>{f.method}</td>
                  <td className={td}>{f.note}</td>
                  <td className={tdR}>{pkr(f.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <p className="p-4 text-ink-2">No funds given this month.</p>
        )}
      </Card>
      <Card title={`Expenses (${r.expenses.length})`} pad={false}>
        {r.expenses.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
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
                  <td className={td + " whitespace-nowrap"}>{fmtDate(e.date)}</td>
                  <td className={td}>{e.description}</td>
                  <td className={td}>{e.category.name}</td>
                  <td className={td}>{e.stage?.name}</td>
                  <td className={tdR}>{pkr(e.amount)}</td>
                  <td className={td}>
                    <StatusBadge status={e.paymentStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <p className="p-4 text-ink-2">No expenses this month.</p>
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
        <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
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
                <td className={td + " font-medium"}>{r.label}</td>
                <td className={td}>
                  <StageStatusBadge status={r.status} />
                </td>
                <td className={td + " text-xs"}>
                  {r.startDate ? fmtDate(r.startDate) : ""}
                  {r.endDate ? ` to ${fmtDate(r.endDate)}` : r.startDate ? " to now" : ""}
                </td>
                <td className={tdR}>{r.duration ?? ""}</td>
                <td className={tdR}>{pkr(r.budget)}</td>
                <td className={tdR}>{pkr(r.actual)}</td>
                <td className={tdR + (r.variance < 0 ? " text-critical-ink" : "")}>{pkr(r.variance)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line font-semibold">
              <td className={td} colSpan={4}>
                Total
              </td>
              <td className={tdR}>{pkr(totals.budget)}</td>
              <td className={tdR}>{pkr(totals.actual)}</td>
              <td className={tdR}>{pkr(totals.budget - totals.actual)}</td>
            </tr>
          </tfoot>
        </table></div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {rows
          .filter((r) => r.top.length)
          .map((r) => (
            <Card key={r.id} title={`${r.label}: top items`} pad={false}>
              <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
                <tbody>
                  {r.top.map((e) => (
                    <tr key={e.id}>
                      <td className={td}>{fmtDate(e.date)}</td>
                      <td className={td}>{e.description}</td>
                      <td className={tdR}>{pkr(e.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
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
      <form method="get" className="no-print flex items-center gap-2">
        <input type="hidden" name="type" value="vendor" />
        <select name="vendorId" defaultValue={id || ""} className={inputCls + " w-64"} aria-label="Vendor">
          <option value="">Choose vendor...</option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <button className={btn}>Show</button>
      </form>
      {s ? (
        <>
          <h2 className="text-lg font-semibold">
            {s.vendor.name} {s.vendor.phone ? <span className="text-sm font-normal text-ink-2">{s.vendor.phone}</span> : null}
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Purchased" value={pkr(s.purchased)} />
            <Stat label="Paid" value={pkr(s.paid)} />
            <Stat label="Owed" value={pkr(s.owed)} />
          </div>
          <Card pad={false}>
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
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
                    <td className={td}>{fmtDate(l.date)}</td>
                    <td className={td}>{l.text}</td>
                    <td className={tdR}>{l.debit ? pkr(l.debit) : ""}</td>
                    <td className={tdR}>{l.credit ? pkr(l.credit) : ""}</td>
                    <td className={tdR}>{pkr(l.balance ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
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
      <form method="get" className="no-print flex items-center gap-2">
        <input type="hidden" name="type" value="contractor" />
        <select name="agreementId" defaultValue={id || ""} className={inputCls + " w-80"} aria-label="Agreement">
          <option value="">Choose agreement...</option>
          {all.map((x) => (
            <option key={x.id} value={x.id}>
              {x.contractor.name}: {x.scope}
            </option>
          ))}
        </select>
        <button className={btn}>Show</button>
      </form>
      {a ? (
        <>
          <h2 className="text-lg font-semibold">
            {a.contractor.name}: {a.scope}
          </h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Agreed" value={pkr(a.agreedTotal)} />
            <Stat label="Paid" value={pkr(a.paid)} />
            <Stat label="Remaining" value={pkr(a.remaining)} />
            <Stat label="Work done" value={`${a.percentComplete}%`} />
          </div>
          <Card title="Installments" pad={false}>
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <tbody>
                {a.expenses.map((e) => (
                  <tr key={e.id}>
                    <td className={td}>{fmtDate(e.date)}</td>
                    <td className={td}>{e.description}</td>
                    <td className={tdR}>{pkr(e.paid)}</td>
                  </tr>
                ))}
                {!a.expenses.length ? (
                  <tr>
                    <td className={td + " text-ink-2"}>No installments.</td>
                  </tr>
                ) : null}
              </tbody>
            </table></div>
          </Card>
          {a.schedule.length ? (
            <Card title="Planned installments" pad={false}>
              <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
                <tbody>
                  {a.schedule.map((s) => (
                    <tr key={s.id}>
                      <td className={td}>{fmtDate(s.dueDate)}</td>
                      <td className={td}>{s.note}</td>
                      <td className={tdR}>{pkr(s.amount)}</td>
                      <td className={td}>{s.expenseId ? "Paid" : s.dueDate < today() ? "Overdue" : "Due"}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </Card>
          ) : null}
        </>
      ) : (
        <Empty>Choose an agreement to see the statement.</Empty>
      )}
    </div>
  );
}
