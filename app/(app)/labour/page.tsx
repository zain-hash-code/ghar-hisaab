import Link from "next/link";
import { prisma } from "@/lib/db";
import { label, labourData } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr, qty } from "@/lib/format";
import { addDays, fmtDate, monthLabel, today } from "@/lib/dates";
import { LabourForm } from "@/components/LabourForm";
import { DeleteButton } from "@/components/DeleteButton";
import { Card, Empty, PageHeader, Stat, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";

export default async function LabourPage() {
  const [data, settings, stages] = await Promise.all([
    labourData(),
    getSettings(),
    prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } }),
  ]);
  const thisMonth = data.monthly.find((m) => m.key === today().slice(0, 7));
  const totalCost = data.rows.reduce((a, r) => a + r.total, 0);
  const totalDays = data.rows.reduce((a, r) => a + r.manDays, 0);

  return (
    <div>
      <PageHeader title="Labour" subtitle="Daily or weekly headcount of mistri and mazdoor. Each log is also an expense in the Labour category." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Labour cost this month" value={pkr(thisMonth?.cost ?? 0)} sub={`${qty(thisMonth?.manDays ?? 0)} man-days`} accent="info" testId="labour-month" />
        <Stat label="Total labour cost" value={pkr(totalCost)} />
        <Stat label="Total man-days" value={qty(totalDays)} sub={totalDays ? `Average ${pkr(totalCost / totalDays)} per man-day` : undefined} />
      </div>
      <Card title="New labour log" className="mb-5">
        <LabourForm
          stages={stages.map((s) => ({ id: s.id, name: label(s, settings.showUrdu) }))}
          methods={settings.paymentMethods}
          defaults={{ mistri: settings.defaultMistriRate, mazdoor: settings.defaultMazdoorRate }}
          today={today()}
        />
      </Card>
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card title="Weekly summary" pad={false}>
          {data.weekly.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`} data-testid="labour-weekly">
                <thead>
                  <tr>
                    <th className={th}>Week</th>
                    <th className={thR}>Man-days</th>
                    <th className={thR}>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.weekly.slice(0, 12).map((w) => (
                    <tr key={w.key}>
                      <td className={`${td} card-span font-medium`} data-label="Week">
                        {fmtDate(w.key)} to {fmtDate(addDays(w.key, 6))}
                      </td>
                      <td className={tdR} data-label="Man-days">
                        {qty(w.manDays)}
                      </td>
                      <td className={`${tdR} font-medium`} data-label="Cost">
                        {pkr(w.cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-4 text-sm text-ink-2">No labour logged yet.</p>
          )}
        </Card>
        <Card title="Monthly summary" pad={false}>
          {data.monthly.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`} data-testid="labour-monthly">
                <thead>
                  <tr>
                    <th className={th}>Month</th>
                    <th className={thR}>Man-days</th>
                    <th className={thR}>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.monthly.map((m) => (
                    <tr key={m.key}>
                      <td className={`${td} card-span font-medium`} data-label="Month">
                        {monthLabel(m.key)}
                      </td>
                      <td className={tdR} data-label="Man-days">
                        {qty(m.manDays)}
                      </td>
                      <td className={`${tdR} font-medium`} data-label="Cost">
                        {pkr(m.cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-4 text-sm text-ink-2">No labour logged yet.</p>
          )}
        </Card>
      </div>
      <Card title="Labour logs" pad={false}>
        {data.rows.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="labour-table">
              <thead>
                <tr>
                  <th className={th}>Dates</th>
                  <th className={th}>Stage</th>
                  <th className={th}>Workers</th>
                  <th className={thR}>Man-days</th>
                  <th className={thR}>Total</th>
                  <th className={th}>Status</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap font-medium`} data-label="Dates">
                      {r.dateFrom === r.dateTo ? fmtDate(r.dateFrom) : `${fmtDate(r.dateFrom)} to ${fmtDate(r.dateTo)}`}
                    </td>
                    <td className={td} data-label="Stage">
                      {r.stage ? label(r.stage, settings.showUrdu) : <span className="text-muted">—</span>}
                    </td>
                    <td className={`${td} card-span`} data-label="Workers">
                      {r.parsed.map((l, i) => (
                        <div key={i} className="text-xs text-ink-2">
                          {qty(l.count)} {l.role} x {qty(l.days)} days @ {pkr(l.rate)}
                        </div>
                      ))}
                      {r.note ? <div className="mt-0.5 text-xs text-muted">{r.note}</div> : null}
                    </td>
                    <td className={tdR} data-label="Man-days">
                      {qty(r.manDays)}
                    </td>
                    <td className={`${tdR} font-semibold`} data-label="Total">
                      {pkr(r.total)}
                    </td>
                    <td className={td} data-label="Status">
                      <StatusBadge status={r.expense.paymentStatus} />
                    </td>
                    <td className={`${td} whitespace-nowrap md:text-right`} data-label="Actions">
                      <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                        <Link href={`/labour/${r.id}`} className="inline-flex items-center rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-surface-2 md:border-0">
                          Edit
                        </Link>
                        <Link href={`/expenses/${r.expenseId}`} className="inline-flex items-center rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-accent-ink hover:bg-surface-2 md:border-0">
                          Expense
                        </Link>
                        <DeleteButton entity="labour" id={r.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No labour logged yet.</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
