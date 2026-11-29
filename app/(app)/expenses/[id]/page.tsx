import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getExpense, label } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr, qty } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { AmountInput, ReceiptInput } from "@/components/inputs";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { ReceiptListIcon } from "@/components/icons";
import { Badge, btn, btnPrimary, Card, Field, inputCls, LinkButton, PageHeader, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { addPayment, attachReceipts, detachReceipt } from "@/lib/actions/expenses";

export default async function ExpenseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await getExpense(Number(id));
  if (!e) notFound();
  const settings = await getSettings();
  const u = settings.showUrdu;
  const inbox = await prisma.receipt.findMany({ where: { deletedAt: null, expenses: { none: {} } }, orderBy: { uploadedAt: "desc" }, take: 50 });
  const deleted = !!e.deletedAt;
  const rows: [string, React.ReactNode][] = [
    ["Date", fmtDate(e.date)],
    ["Category", `${label(e.category, u)}${e.subCategory ? `, ${label(e.subCategory, u)}` : ""}`],
    ["Stage", e.stage ? label(e.stage, u) : "None"],
    [
      "Vendor",
      e.vendor ? (
        <Link href={`/vendors/${e.vendor.id}`} className="text-accent-ink hover:underline">
          {e.vendor.name}
        </Link>
      ) : (
        "None"
      ),
    ],
  ];
  if (e.group)
    rows.push([
      "Part of",
      <Link key="g" href={`/expenses/collective/${e.group.id}`} className="text-accent-ink hover:underline" data-testid="exp-group-link">
        Collective expense: {e.group.title}
      </Link>,
    ]);
  if (e.agreement)
    rows.push([
      "Contractor",
      <Link key="a" href={`/agreements/${e.agreement.id}`} className="text-accent-ink hover:underline">
        {e.agreement.contractor.name}: {e.agreement.scope}
      </Link>,
    ]);
  if (e.quantity != null) rows.push(["Quantity", `${qty(e.quantity)} ${e.unit ?? ""}${e.unitPrice != null ? ` at ${pkr(e.unitPrice)}` : ""}`]);
  if (e.material) rows.push(["Stock", `Counts towards ${e.material.name}`]);
  rows.push(["Paid by", e.paidBy === "owner" ? "Me directly" : "Brother, from cash given"]);
  if (e.dueDate) rows.push(["Due date", <span key="d" className={e.dueDate < today() && e.remaining > 0 ? "text-critical-ink" : ""}>{fmtDate(e.dueDate)}</span>]);
  if (e.note) rows.push(["Note", e.note]);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={e.description}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold text-ink num" data-testid="exp-detail-amount">
              {pkr(e.amount)}
            </span>
            <StatusBadge status={e.paymentStatus} />
            {deleted ? <Badge tone="bad">In Trash</Badge> : null}
          </span>
        }
        actions={
          !deleted ? (
            <>
              {e.labourLog ? (
                <LinkButton href={`/labour/${e.labourLog.id}`}>Edit labour log</LinkButton>
              ) : (
                <LinkButton href={`/expenses/${e.id}/edit`}>Edit</LinkButton>
              )}
              <LinkButton href={`/expenses/new?from=${e.id}`}>Duplicate</LinkButton>
              <DeleteButton entity={e.labourLog ? "labour" : "expense"} id={e.labourLog ? e.labourLog.id : e.id} redirect="/expenses" testId="exp-delete" />
            </>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Details">
          <dl className="grid grid-cols-[120px_1fr] gap-y-2.5 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="min-w-0 font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Payments" testId="payments-card">
          <div className="mb-4 grid grid-cols-1 gap-2.5 text-center text-sm sm:grid-cols-3">
            <div className="rounded-lg border border-line border-l-4 border-l-accent bg-surface-2/50 p-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Total</div>
              <div className="mt-0.5 font-bold text-ink num">{pkr(e.amount)}</div>
            </div>
            <div className="rounded-lg border border-line border-l-4 border-l-good bg-surface-2/50 p-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Paid</div>
              <div className="mt-0.5 font-bold text-good-ink num" data-testid="exp-paid">
                {pkr(e.paid)}
              </div>
            </div>
            <div className={`rounded-lg border border-line border-l-4 ${e.remaining ? "border-l-critical" : "border-l-good"} bg-surface-2/50 p-2.5`}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Remaining</div>
              <div className={`mt-0.5 font-bold num ${e.remaining ? "text-critical-ink" : "text-ink"}`} data-testid="exp-remaining">
                {pkr(e.remaining)}
              </div>
            </div>
          </div>
          {e.payments.length ? (
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
              <table className={`${tableCls} mobile-cards`}>
                <thead>
                  <tr>
                    <th className={th}>Date</th>
                    <th className={thR}>Amount</th>
                    <th className={th}>Method</th>
                    <th className={th}>By</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {e.payments.map((p) => (
                    <tr key={p.id}>
                      <td className={td + " whitespace-nowrap"} data-label="Date">
                        {fmtDate(p.date)}
                      </td>
                      <td className={tdR + " font-semibold"} data-label="Amount">
                        {pkr(p.amount)}
                      </td>
                      <td className={td} data-label="Method">
                        {p.method}
                        {p.note ? <div className="text-xs text-muted">{p.note}</div> : null}
                      </td>
                      <td className={td + " text-xs"} data-label="By">
                        {p.paidBy === "owner" ? "Me" : "Brother"}
                      </td>
                      <td className={td + " text-right card-span"}>{!deleted ? <DeleteButton entity="payment" id={p.id} label="Remove" confirm="Remove payment?" /> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-2">No payments yet. This is udhaar.</p>
          )}
          {e.remaining > 0 && !deleted ? (
            <ActionForm action={addPayment} className="mt-4 grid items-start gap-2.5 border-t border-line pt-4 sm:grid-cols-2" testId="add-payment-form">
              <input type="hidden" name="expenseId" value={e.id} />
              <Field label="Date">
                <input type="date" name="date" defaultValue={today()} className={inputCls} required />
              </Field>
              <Field label={`Amount (up to ${pkr(e.remaining)})`}>
                <AmountInput name="amount" defaultValue={e.remaining} required testId="payment-amount" />
              </Field>
              <Field label="Method">
                <select name="method" className={inputCls}>
                  {settings.paymentMethods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="Paid by">
                <select name="paidBy" defaultValue={e.paidBy} className={inputCls}>
                  <option value="brother">Brother</option>
                  <option value="owner">Me directly</option>
                </select>
              </Field>
              <Field label="Note" className="sm:col-span-2">
                <input name="note" className={inputCls} />
              </Field>
              <div>
                <button type="submit" className={btnPrimary} data-testid="payment-save">
                  Record payment
                </button>
              </div>
            </ActionForm>
          ) : null}
        </Card>

        <Card title={`Receipts (${e.receipts.length})`} className="lg:col-span-2" testId="receipts-card">
          {e.receipts.length ? (
            <div className="mb-4 flex flex-wrap gap-3">
              {e.receipts.map(({ receipt: r }) => (
                <div key={r.id} className="w-40 max-w-full">
                  <a href={`/api/receipts/${r.id}`} target="_blank" rel="noreferrer" title="Open full size">
                    {r.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/receipts/${r.id}`} alt={r.originalName} className="h-32 w-40 rounded-lg border border-line object-cover" />
                    ) : (
                      <div className="flex h-32 w-40 flex-col items-center justify-center gap-1 rounded-lg border border-line bg-surface-2 text-xs font-semibold text-muted">
                        <ReceiptListIcon size={24} />
                        <span>PDF</span>
                      </div>
                    )}
                  </a>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="truncate text-xs text-muted">{r.originalName}</span>
                    {!deleted ? (
                      <ActionButton action={detachReceipt} fields={{ expenseId: e.id, receiptId: r.id }} className="text-xs text-ink-2 hover:text-critical-ink">
                        Unlink
                      </ActionButton>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {!deleted ? (
            <ActionForm action={attachReceipts} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" testId="attach-form">
              <input type="hidden" name="expenseId" value={e.id} />
              <Field label="Upload or paste a photo">
                <ReceiptInput testId="attach-file" />
              </Field>
              <Field label="Or pick from the receipt inbox">
                <select name="receiptId" className={inputCls} defaultValue="">
                  <option value="">{inbox.length ? "Choose..." : "Inbox is empty"}</option>
                  {inbox.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.originalName}
                      {r.note ? `, ${r.note}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={btn} data-testid="attach-save">
                Attach
              </button>
            </ActionForm>
          ) : null}
        </Card>

        <div className="lg:col-span-2">
          <History entity="expense" id={e.id} />
        </div>
      </div>
    </div>
  );
}
