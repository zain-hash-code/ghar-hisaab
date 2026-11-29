import Link from "next/link";
import { getPending } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { pkr } from "@/lib/format";
import { fmtDate, today } from "@/lib/dates";
import { sp1, type SearchParams } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { AmountInput, Reveal } from "@/components/inputs";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { Badge, btnPrimary, Card, Empty, inputCls, PageHeader, Stat, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { addPayment } from "@/lib/actions/expenses";

type Item = Awaited<ReturnType<typeof getPending>>["items"][number];

function PayForm({ item, methods }: { item: Item; methods: string[] }) {
  return (
    <ActionForm action={addPayment} className="flex flex-wrap items-center gap-2" testId={`pay-form-${item.id}`}>
      <input type="hidden" name="expenseId" value={item.id} />
      <input type="date" name="date" defaultValue={today()} className={inputCls + " w-full sm:w-36"} aria-label="Payment date" />
      <div className="w-full sm:w-36">
        <AmountInput name="amount" defaultValue={item.remaining} required testId={`pay-amount-${item.id}`} />
      </div>
      <select name="method" className={inputCls + " w-full sm:w-32"} aria-label="Method">
        {methods.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <select name="paidBy" defaultValue={item.paidBy} className={inputCls + " w-full sm:w-32"} aria-label="Paid by">
        <option value="brother">Brother</option>
        <option value="owner">Me</option>
      </select>
      <button type="submit" className={btnPrimary} data-testid={`pay-save-${item.id}`}>
        Pay
      </button>
    </ActionForm>
  );
}

function Rows({ items, methods }: { items: Item[]; methods: string[] }) {
  return (
    <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
      <table className={`${tableCls} mobile-cards`}>
        <thead>
          <tr>
            <th className={th}>Date</th>
            <th className={th}>Payee</th>
            <th className={th}>For</th>
            <th className={thR}>Total</th>
            <th className={thR}>Remaining</th>
            <th className={thR}>Days</th>
            <th className={th}>Status</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id} data-testid={`pending-row-${p.id}`}>
              <td className={td + " whitespace-nowrap"} data-label="Date">
                {fmtDate(p.date)}
              </td>
              <td className={td} data-label="Payee">
                {p.payee}
              </td>
              <td className={td + " card-span"} data-label="For">
                <Link href={`/expenses/${p.id}`} className="font-semibold hover:underline">
                  {p.description}
                </Link>
                {p.dueDate ? (
                  <div className={`mt-0.5 inline-flex items-center gap-1 text-xs ${p.overdue ? "font-medium text-critical-ink" : "text-muted"}`}>
                    {p.overdue ? <AlertIcon size={12} /> : null}
                    <span>
                      {p.overdue ? "Overdue since " : "Due "}
                      {fmtDate(p.dueDate)}
                    </span>
                  </div>
                ) : null}
              </td>
              <td className={tdR} data-label="Total">
                {pkr(p.amount)}
              </td>
              <td className={tdR + " font-semibold"} data-label="Remaining">
                {pkr(p.remaining)}
              </td>
              <td className={tdR} data-label="Days">
                {p.days}
              </td>
              <td className={td} data-label="Status">
                <StatusBadge status={p.paymentStatus} />
              </td>
              <td className={td + " card-span"}>
                <Reveal label="Pay" testId={`pay-open-${p.id}`}>
                  <PayForm item={p} methods={methods} />
                </Reveal>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const grouped = sp1(sp, "group") === "payee";
  const [{ items, total }, settings] = await Promise.all([getPending(), getSettings()]);
  const groups = new Map<string, { name: string; items: Item[]; total: number }>();
  for (const i of items) {
    const g = groups.get(i.payeeKey) ?? { name: i.payee, items: [], total: 0 };
    g.items.push(i);
    g.total += i.remaining;
    groups.set(i.payeeKey, g);
  }
  const overdue = items.filter((i) => i.overdue).length;

  return (
    <div>
      <PageHeader
        title="Pending payments"
        subtitle="Everything bought on udhaar or partly paid, oldest first."
        actions={
          <div className="flex overflow-hidden rounded-lg border border-line bg-surface">
            <Link href="/payments" className={`inline-flex items-center px-3 py-1.5 text-sm font-medium ${!grouped ? "bg-accent text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}>
              Oldest first
            </Link>
            <Link href="/payments?group=payee" className={`inline-flex items-center px-3 py-1.5 text-sm font-medium ${grouped ? "bg-accent text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`} data-testid="group-payee">
              Group by payee
            </Link>
          </div>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Total owed" value={pkr(total)} accent={total ? "warn" : "good"} tone={total ? "warn" : undefined} testId="pending-total" />
        <Stat label="Unpaid items" value={items.length} accent="info" />
        <Stat label="Overdue" value={overdue} accent={overdue ? "bad" : "good"} tone={overdue ? "bad" : undefined} />
      </div>
      {!items.length ? (
        <Empty>
          <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <CheckIcon size={16} className="text-good-ink" />
            Nothing is owed.
          </span>
        </Empty>
      ) : grouped ? (
        <div className="space-y-5">
          {[...groups.values()]
            .sort((a, b) => b.total - a.total)
            .map((g) => (
              <Card
                key={g.name}
                pad={false}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {g.name} <Badge tone="warn">{pkr(g.total)} owed</Badge>
                  </span>
                }
              >
                <Rows items={g.items} methods={settings.paymentMethods} />
              </Card>
            ))}
        </div>
      ) : (
        <Card pad={false}>
          <Rows items={items} methods={settings.paymentMethods} />
        </Card>
      )}
    </div>
  );
}
