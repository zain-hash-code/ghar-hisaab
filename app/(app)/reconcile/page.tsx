import Link from "next/link";
import { prisma } from "@/lib/db";
import { getBalance } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { REASON_LABELS } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { Reveal } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { ReconcilePanel } from "@/components/ReconcilePanel";
import { CheckIcon } from "@/components/icons";
import { Badge, btnPrimary, Card, Empty, inputCls, PageHeader, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
import { createAdjustment } from "@/lib/actions/recon";

function ReasonSelect({ name = "reason", testId }: { name?: string; testId?: string }) {
  return (
    <select name={name} className={inputCls} data-testid={testId}>
      {Object.entries(REASON_LABELS).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

export default async function ReconcilePage() {
  const [balance, recons, adjustments] = await Promise.all([
    getBalance(),
    prisma.reconciliation.findMany({ where: { deletedAt: null }, orderBy: [{ date: "desc" }, { id: "desc" }], include: { adjustments: { where: { deletedAt: null } } } }),
    prisma.adjustment.findMany({ where: { deletedAt: null, OR: [{ reconciliationId: null }, { reconciliation: { deletedAt: null } }] }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
  ]);
  const trend = [...recons].reverse();
  const maxGap = Math.max(1, ...trend.map((r) => Math.abs(r.gap)));

  return (
    <div>
      <PageHeader title="Reconcile cash with brother" subtitle="Ask him how much cash he has, enter it here, and explain any difference." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Expected cash with brother"
          value={pkr(balance.expected)}
          sub="Given minus his payments minus adjustments"
          accent={balance.expected < 0 ? "bad" : "info"}
          tone={balance.expected < 0 ? "bad" : undefined}
          testId="recon-expected"
        />
        <Stat label="Total given" value={pkr(balance.given)} accent="good" />
        <Stat label="Adjustments so far" value={pkr(balance.adjustments)} accent="warn" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="New reconciliation">
          <ReconcilePanel balance={balance} defaultDate={today()} />
        </Card>

        <Card title="Gap trend">
          {trend.length ? (
            <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-1" data-testid="gap-trend" aria-label="Gap at each reconciliation">
              {trend.map((r) => (
                <div key={r.id} className="flex min-w-[28px] flex-1 flex-col items-center justify-end gap-1" title={`${fmtDate(r.date)}: gap ${pkr(r.gap)}`}>
                  <div className={`w-full max-w-10 rounded-t ${r.gap === 0 ? "bg-good" : r.gap > 0 ? "bg-critical" : "bg-warning"}`} style={{ height: `${Math.max((Math.abs(r.gap) / maxGap) * 124, r.gap === 0 ? 4 : 8)}px` }} />
                  <span className="text-[10px] text-muted">{fmtDate(r.date).slice(0, 6)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No reconciliations yet.</Empty>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-critical" /> Less than expected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-warning" /> More than expected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-good" /> Matched
            </span>
          </div>
        </Card>
      </div>

      <Card title="History" pad={false} className="mt-5">
        {recons.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="recon-table">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={thR}>Expected</th>
                  <th className={thR}>Reported</th>
                  <th className={thR}>Gap</th>
                  <th className={th}>Explained</th>
                  <th className={th}>Note</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {recons.map((r) => {
                  const adjusted = r.adjustments.reduce((a, x) => a + x.amount, 0);
                  const open = r.gap - adjusted;
                  return (
                    <tr key={r.id}>
                      <td className={td} data-label="Date">
                        {fmtDate(r.date)}
                      </td>
                      <td className={tdR} data-label="Expected">
                        {pkr(r.expectedBalance)}
                      </td>
                      <td className={tdR} data-label="Reported">
                        {pkr(r.reportedBalance)}
                      </td>
                      <td className={tdR + (r.gap ? " font-semibold text-critical-ink" : "")} data-label="Gap">
                        {pkr(r.gap)}
                      </td>
                      <td className={td + " card-span"} data-label="Explained">
                        {r.gap === 0 ? (
                          <Badge tone="good">
                            <CheckIcon size={12} /> Matched
                          </Badge>
                        ) : open === 0 ? (
                          <Badge tone="info">Adjusted</Badge>
                        ) : (
                          <Badge tone="bad">{pkr(open)} open</Badge>
                        )}
                        {open !== 0 ? (
                          <div className="mt-2">
                            <Reveal label="Explain gap" testId={`explain-${r.id}`}>
                              <ActionForm action={createAdjustment} className="grid gap-2">
                                <input type="hidden" name="reconciliationId" value={r.id} />
                                <input type="hidden" name="date" value={r.date} />
                                <input name="amount" defaultValue={open} className={inputCls} aria-label="Adjustment amount" />
                                <ReasonSelect />
                                <input name="note" placeholder="Explanation" className={inputCls} />
                                <button type="submit" className={btnPrimary}>
                                  Save adjustment
                                </button>
                              </ActionForm>
                            </Reveal>
                          </div>
                        ) : null}
                      </td>
                      <td className={td + " card-span"} data-label="Note">
                        {r.note || <span className="text-muted md:hidden">—</span>}
                      </td>
                      <td className={td + " text-right card-span"}>
                        <DeleteButton entity="reconciliation" id={r.id} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No reconciliations yet.</Empty>
          </div>
        )}
      </Card>

      <Card
        title="Adjustments"
        pad={false}
        className="mt-5"
        actions={
          <Reveal label="+ Manual adjustment">
            <ActionForm action={createAdjustment} className="flex flex-wrap items-center gap-2">
              <input type="date" name="date" defaultValue={today()} className={inputCls + " w-full sm:w-36"} aria-label="Date" />
              <input name="amount" placeholder="Amount (+ reduces cash)" className={inputCls + " w-full sm:w-48"} aria-label="Amount" />
              <div className="w-full sm:w-44">
                <ReasonSelect />
              </div>
              <input name="note" placeholder="Explanation" className={inputCls + " w-full sm:w-56"} aria-label="Explanation" />
              <button type="submit" className={btnPrimary}>
                Save
              </button>
            </ActionForm>
          </Reveal>
        }
      >
        {adjustments.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="adj-table">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={thR}>Amount</th>
                  <th className={th}>Reason</th>
                  <th className={th}>Note</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {adjustments.map((a) => (
                  <tr key={a.id}>
                    <td className={td} data-label="Date">
                      {fmtDate(a.date)}
                    </td>
                    <td className={tdR} data-label="Amount">
                      {pkr(a.amount)}
                    </td>
                    <td className={td} data-label="Reason">
                      {REASON_LABELS[a.reason] ?? a.reason}
                    </td>
                    <td className={td + " card-span"} data-label="Note">
                      {a.note || <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={td + " text-right card-span"}>
                      <DeleteButton entity="adjustment" id={a.id} label="Reverse" confirm="Reverse this adjustment?" testId={`reverse-${a.id}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 text-ink-2">
            No adjustments. Positive amounts reduce the cash your brother should hold; negative amounts increase it. See also{" "}
            <Link href="/funds" className="text-accent-ink hover:underline">
              Funds
            </Link>
            .
          </div>
        )}
      </Card>
    </div>
  );
}
