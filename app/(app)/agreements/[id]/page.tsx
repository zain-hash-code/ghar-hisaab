import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { agreementSummaries, label } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { PRICING_LABELS } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { AmountInput, Reveal } from "@/components/inputs";
import { AgreementFields } from "@/components/AgreementFields";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { PrintButton } from "@/components/Shell";
import { Badge, btn, btnPrimary, Card, Field, inputCls, PageHeader, Progress, Stat, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { addInstallment, addScheduleItem, saveAgreement, setAgreementProgress } from "@/lib/actions/people";

export default async function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [a] = await agreementSummaries({ id: Number(id) });
  if (!a) {
    const raw = await prisma.agreement.findUnique({ where: { id: Number(id) } });
    if (!raw) notFound();
    return <p>This agreement is in Trash. Restore it from Settings, Trash.</p>;
  }
  const [stages, settings] = await Promise.all([prisma.stage.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" } }), getSettings()]);
  const t = today();
  const activeExpenseIds = new Set(a.expenses.map((e) => e.id));
  const schedule = a.schedule.map((s) => ({ ...s, paid: !!s.expenseId && activeExpenseIds.has(s.expenseId) }));
  const openSchedule = schedule.filter((s) => !s.paid);
  const stageOpts = stages.map((s) => ({ id: s.id, name: label(s, settings.showUrdu) }));

  return (
    <div>
      <PageHeader
        title={`${a.contractor.name}: ${a.scope}`}
        subtitle={`${PRICING_LABELS[a.pricingType]}${a.pricingType !== "lump_sum" ? ` at ${pkr(a.rate)}, est. ${a.estimatedQuantity}` : ""}${a.stage ? ` · ${label(a.stage, settings.showUrdu)}` : ""}${a.startDate ? ` · from ${fmtDate(a.startDate)}` : ""}${a.expectedEndDate ? ` to ${fmtDate(a.expectedEndDate)}` : ""}`}
        actions={
          <>
            <Link href={`/contractors/${a.contractorId}`} className="text-ink-2 hover:underline">
              Contractor
            </Link>
            <PrintButton label="Print statement" />
            <DeleteButton entity="agreement" id={a.id} redirect={`/contractors/${a.contractorId}`} />
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <Stat label="Agreed total" value={pkr(a.agreedTotal)} />
        <Stat label="Paid" value={pkr(a.paid)} testId="ag-paid" />
        <Stat label="Remaining" value={pkr(a.remaining)} tone={a.remaining < 0 ? "bad" : undefined} sub={a.remaining < 0 ? "Paid more than agreed" : undefined} testId="ag-remaining" />
        <div className="card rounded-lg border border-line bg-surface p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted">Work done vs paid</div>
          <div className="mt-2 space-y-2 text-xs">
            <div>
              Work {a.percentComplete}%
              <Progress value={a.percentComplete} max={100} label="Work done" />
            </div>
            <div>
              Paid {a.agreedTotal ? Math.round((a.paid / a.agreedTotal) * 100) : 0}%
              <Progress value={a.paid} max={a.agreedTotal} health={a.paid > a.agreedTotal ? "over" : a.agreedTotal && (a.paid / a.agreedTotal) * 100 > a.percentComplete + 10 ? "warn" : "ok"} label="Paid" />
            </div>
          </div>
        </div>
      </div>
      {a.agreedTotal && (a.paid / a.agreedTotal) * 100 > a.percentComplete + 10 ? (
        <p className="mb-5 rounded-md bg-warning/15 px-3 py-2 text-warning-ink">! Payments are running ahead of work done. Check progress before the next installment.</p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card title="Installments paid" pad={false} testId="installments">
          {a.expenses.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Description</th>
                  <th className={thR}>Amount</th>
                  <th className={thR}>Paid</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {a.expenses.map((e) => (
                  <tr key={e.id}>
                    <td className={td}>{fmtDate(e.date)}</td>
                    <td className={td}>
                      <Link href={`/expenses/${e.id}`} className="hover:underline">
                        {e.description}
                      </Link>
                    </td>
                    <td className={tdR}>{pkr(e.amount)}</td>
                    <td className={tdR}>{pkr(e.paid)}</td>
                    <td className={td}>
                      <StatusBadge status={e.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line font-semibold">
                  <td className={td} colSpan={2}>
                    Total
                  </td>
                  <td className={tdR}>{pkr(a.billed)}</td>
                  <td className={tdR}>{pkr(a.paid)}</td>
                  <td />
                </tr>
              </tfoot>
            </table></div>
          ) : (
            <p className="p-4 text-ink-2">No installments yet.</p>
          )}
          <div className="no-print border-t border-line p-4">
            <ActionForm action={addInstallment} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3" testId="installment-form">
              <input type="hidden" name="agreementId" value={a.id} />
              <Field label="Date">
                <input type="date" name="date" defaultValue={t} className={inputCls} />
              </Field>
              <Field label="Amount">
                <AmountInput name="amount" required testId="inst-amount" />
              </Field>
              <Field label="Method">
                <select name="method" className={inputCls}>
                  {settings.paymentMethods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="Paid by">
                <select name="paidBy" className={inputCls}>
                  <option value="brother">Brother</option>
                  <option value="owner">Me</option>
                </select>
              </Field>
              <Field label="Against planned">
                <select name="scheduleId" className={inputCls} defaultValue="">
                  <option value="">Not planned</option>
                  {openSchedule.map((s) => (
                    <option key={s.id} value={s.id}>
                      {fmtDate(s.dueDate)}, {pkr(s.amount)}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={btnPrimary} data-testid="inst-save">
                Add installment
              </button>
            </ActionForm>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Planned installments" testId="schedule">
            {schedule.length ? (
              <ul className="mb-3 space-y-2">
                {schedule.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <div>
                      <div className="num">{pkr(s.amount)}</div>
                      <div className="text-xs text-muted">
                        {fmtDate(s.dueDate)}
                        {s.note ? ` · ${s.note}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {s.paid ? <Badge tone="good">✓ Paid</Badge> : s.dueDate < t ? <Badge tone="bad">▲ Overdue</Badge> : <Badge>Due</Badge>}
                      {!s.paid ? <DeleteButton entity="schedule" id={s.id} label="×" confirm="Remove?" /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-3 text-ink-2">No plan. Add expected installments to get reminders on the dashboard.</p>
            )}
            <ActionForm action={addScheduleItem} className="no-print grid gap-2" testId="schedule-form">
              <input type="hidden" name="agreementId" value={a.id} />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" name="dueDate" required className={inputCls} aria-label="Due date" data-testid="sched-date" />
                <AmountInput name="amount" required placeholder="Amount" testId="sched-amount" />
              </div>
              <input name="note" placeholder="Note, e.g. After roof slab" className={inputCls} aria-label="Note" />
              <button type="submit" className={btn} data-testid="sched-save">
                Add to plan
              </button>
            </ActionForm>
          </Card>
          <Card title="Work progress" className="no-print">
            <ActionForm action={setAgreementProgress} reset={false} className="flex items-end gap-2">
              <input type="hidden" name="id" value={a.id} />
              <Field label="Percent complete" className="flex-1">
                <input type="number" name="percentComplete" min={0} max={100} defaultValue={a.percentComplete} className={inputCls} data-testid="ag-progress" />
              </Field>
              <button type="submit" className={btn} data-testid="ag-progress-save">
                Update
              </button>
            </ActionForm>
          </Card>
        </div>
      </div>

      <div className="no-print mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Edit agreement">
          <Reveal label="Edit agreement details">
            <ActionForm action={saveAgreement} reset={false} className="space-y-3">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="contractorId" value={a.contractorId} />
              <AgreementFields
                stages={stageOpts}
                initial={{
                  scope: a.scope,
                  stageId: a.stageId,
                  pricingType: a.pricingType,
                  rate: a.rate,
                  estimatedQuantity: a.estimatedQuantity,
                  agreedTotal: a.agreedTotal,
                  startDate: a.startDate,
                  expectedEndDate: a.expectedEndDate,
                  percentComplete: a.percentComplete,
                  note: a.note,
                }}
              />
              <button type="submit" className={btnPrimary}>
                Save
              </button>
            </ActionForm>
          </Reveal>
        </Card>
        <History entity="agreement" id={a.id} />
      </div>
    </div>
  );
}
