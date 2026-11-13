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
  const [data, settings, stages] = await Promise.all([labourData(), getSettings(), prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } })]);
  const thisMonth = data.monthly.find((m) => m.key === today().slice(0, 7));
  const totalCost = data.rows.reduce((a, r) => a + r.total, 0);
  const totalDays = data.rows.reduce((a, r) => a + r.manDays, 0);
  return (
    <div>
      <PageHeader title="Labour" subtitle="Daily or weekly headcount of mistri and mazdoor. Each log is also an expense in the Labour category." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Labour cost this month" value={pkr(thisMonth?.cost ?? 0)} sub={`${qty(thisMonth?.manDays ?? 0)} man-days`} testId="labour-month" />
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
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="labour-weekly">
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
                    <td className={td}>
                      {fmtDate(w.key)} to {fmtDate(addDays(w.key, 6))}
                    </td>
                    <td className={tdR}>{qty(w.manDays)}</td>
                    <td className={tdR}>{pkr(w.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="p-4 text-ink-2">No labour logged yet.</p>
          )}
        </Card>
        <Card title="Monthly summary" pad={false}>
          {data.monthly.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="labour-monthly">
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
                    <td className={td}>{monthLabel(m.key)}</td>
                    <td className={tdR}>{qty(m.manDays)}</td>
                    <td className={tdR}>{pkr(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="p-4 text-ink-2">No labour logged yet.</p>
          )}
        </Card>
      </div>
      <Card title="Labour logs" pad={false}>
        {data.rows.length ? (
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="labour-table">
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
                    <td className={td + " whitespace-nowrap"}>{r.dateFrom === r.dateTo ? fmtDate(r.dateFrom) : `${fmtDate(r.dateFrom)} to ${fmtDate(r.dateTo)}`}</td>
                    <td className={td}>{r.stage ? label(r.stage, settings.showUrdu) : ""}</td>
                    <td className={td}>
                      {r.parsed.map((l, i) => (
                        <div key={i} className="text-xs">
                          {qty(l.count)} {l.role} x {qty(l.days)} days @ {pkr(l.rate)}
                        </div>
                      ))}
                      {r.note ? <div className="text-xs text-muted">{r.note}</div> : null}
                    </td>
                    <td className={tdR}>{qty(r.manDays)}</td>
                    <td className={tdR + " font-medium"}>{pkr(r.total)}</td>
                    <td className={td}>
                      <StatusBadge status={r.expense.paymentStatus} />
                    </td>
                    <td className={td + " whitespace-nowrap text-right"}>
                      <Link href={`/labour/${r.id}`} className="mr-1 rounded px-2 py-1 text-xs text-accent-ink hover:bg-surface-2">
                        Edit
                      </Link>
                      <Link href={`/expenses/${r.expenseId}`} className="mr-1 rounded px-2 py-1 text-xs text-accent-ink hover:bg-surface-2">
                        Expense
                      </Link>
                      <DeleteButton entity="labour" id={r.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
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
