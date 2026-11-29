import Link from "next/link";
import { notFound } from "next/navigation";
import { vendorStatement } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { PrintButton } from "@/components/Shell";
import { btnGhost, btnPrimary, Card, Field, inputCls, LinkButton, PageHeader, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
import { saveVendor } from "@/lib/actions/people";

export default async function VendorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await vendorStatement(Number(id));
  if (!s) notFound();
  const v = s.vendor;
  return (
    <div>
      <PageHeader
        title={v.name}
        subtitle={[v.supplies, v.phone, v.location, v.deletedAt ? "In Trash" : ""].filter(Boolean).join(" · ")}
        actions={
          <>
            <Link href="/vendors" className={btnGhost}>
              All vendors
            </Link>
            <LinkButton href={`/expenses?vendor=${v.id}`}>View expenses</LinkButton>
            <PrintButton label="Print statement" />
            {!v.deletedAt ? <DeleteButton entity="vendor" id={v.id} redirect="/vendors" /> : null}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Total purchased" value={pkr(s.purchased)} />
        <Stat label="Total paid" value={pkr(s.paid)} accent="good" />
        <Stat label="Owed" value={pkr(s.owed)} tone={s.owed ? "warn" : undefined} accent={s.owed ? "warn" : "good"} testId="vendor-owed" />
      </div>
      <Card title="Statement" pad={false} className="mb-5" testId="vendor-statement">
        <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
          <table className={`${tableCls} mobile-cards`}>
            <thead>
              <tr>
                <th className={th}>Date</th>
                <th className={th}>Entry</th>
                <th className={thR}>Purchase</th>
                <th className={thR}>Payment</th>
                <th className={thR}>Balance owed</th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l, i) => (
                <tr key={i}>
                  <td className={`${td} whitespace-nowrap`} data-label="Date">
                    {fmtDate(l.date)}
                  </td>
                  <td className={`${td} card-span`} data-label="Entry">
                    <Link href={`/expenses/${l.expenseId}`} className="font-medium hover:text-accent-ink hover:underline">
                      {l.text}
                    </Link>
                  </td>
                  <td className={tdR} data-label="Purchase">
                    {l.debit ? pkr(l.debit) : <span className="text-muted">—</span>}
                  </td>
                  <td className={tdR} data-label="Payment">
                    {l.credit ? pkr(l.credit) : <span className="text-muted">—</span>}
                  </td>
                  <td className={`${tdR} card-span font-semibold`} data-label="Balance owed">
                    {pkr(l.balance ?? 0)}
                  </td>
                </tr>
              ))}
              {!s.lines.length ? (
                <tr>
                  <td className={`${td} card-span text-ink-2`} colSpan={5}>
                    No purchases yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="no-print grid gap-5 lg:grid-cols-2">
        <Card title="Vendor details">
          <ActionForm action={saveVendor} reset={false} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={v.id} />
            <Field label="Name">
              <input name="name" defaultValue={v.name} required className={inputCls} />
            </Field>
            <Field label="Phone">
              <input name="phone" defaultValue={v.phone} className={inputCls} />
            </Field>
            <Field label="Location">
              <input name="location" defaultValue={v.location} className={inputCls} />
            </Field>
            <Field label="Supplies">
              <input name="supplies" defaultValue={v.supplies} className={inputCls} />
            </Field>
            <Field label="Note" className="sm:col-span-2">
              <input name="note" defaultValue={v.note} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
                Save
              </button>
            </div>
          </ActionForm>
        </Card>
        <History entity="vendor" id={v.id} />
      </div>
    </div>
  );
}
