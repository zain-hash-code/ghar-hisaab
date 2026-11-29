import Link from "next/link";
import { vendorSummaries } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { sp1, type SearchParams } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { Badge, btnPrimary, Card, Empty, Field, inputCls, PageHeader, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
import { saveVendor } from "@/lib/actions/people";

export default async function VendorsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sort = sp1(sp, "sort") ?? "owed";
  const rows = await vendorSummaries();
  rows.sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "purchased" ? b.purchased - a.purchased : b.owed - a.owed || b.purchased - a.purchased));
  const totalPurchased = rows.reduce((a, r) => a + r.purchased, 0);
  const totalPaid = rows.reduce((a, r) => a + r.paid, 0);
  const totalOwed = rows.reduce((a, r) => a + r.owed, 0);

  const sortLink = (key: string, text: string) => (
    <Link href={`/vendors?sort=${key}`} className={sort === key ? "text-ink underline" : "hover:underline"}>
      {text}
    </Link>
  );

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Shops and suppliers, with how much you bought and still owe." />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Vendors" value={rows.length} accent="info" />
        <Stat label="Total purchased" value={pkr(totalPurchased)} />
        <Stat label="Total paid" value={pkr(totalPaid)} accent="good" />
        <Stat label="Total owed" value={pkr(totalOwed)} tone={totalOwed > 0 ? "warn" : undefined} accent={totalOwed > 0 ? "warn" : "good"} />
      </div>

      <Card title="Add vendor" className="mb-5">
        <ActionForm action={saveVendor} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_160px_1fr_1fr_auto]" testId="vendor-form">
          <Field label="Name">
            <input name="name" required className={inputCls} data-testid="vendor-name" />
          </Field>
          <Field label="Phone">
            <input name="phone" className={inputCls} />
          </Field>
          <Field label="Location">
            <input name="location" className={inputCls} placeholder="e.g. Circular Road, Bahawalpur" />
          </Field>
          <Field label="Supplies">
            <input name="supplies" className={inputCls} placeholder="e.g. Cement, sariya" />
          </Field>
          <div>
            <button type="submit" className={`${btnPrimary} w-full lg:w-auto`} data-testid="vendor-save">
              Add
            </button>
          </div>
        </ActionForm>
      </Card>
      <Card pad={false}>
        {rows.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="vendors-table">
              <thead>
                <tr>
                  <th className={th}>{sortLink("name", "Vendor")}</th>
                  <th className={th}>Supplies</th>
                  <th className={th}>Phone</th>
                  <th className={thR}>{sortLink("purchased", "Purchased")}</th>
                  <th className={thR}>Paid</th>
                  <th className={thR}>{sortLink("owed", "Owed")}</th>
                  <th className={th}>Last purchase</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.id}>
                    <td className={`${td} card-span`} data-label="Vendor">
                      <Link href={`/vendors/${v.id}`} className="font-semibold text-ink hover:text-accent-ink hover:underline">
                        {v.name}
                      </Link>
                      {v.location ? <div className="text-xs text-muted">{v.location}</div> : null}
                    </td>
                    <td className={td} data-label="Supplies">
                      {v.supplies || <span className="text-muted">—</span>}
                    </td>
                    <td className={td} data-label="Phone">
                      {v.phone || <span className="text-muted">—</span>}
                    </td>
                    <td className={tdR} data-label="Purchased">
                      {pkr(v.purchased)}
                    </td>
                    <td className={tdR} data-label="Paid">
                      {pkr(v.paid)}
                    </td>
                    <td className={tdR} data-label="Owed">
                      {v.owed ? <Badge tone="bad">{pkr(v.owed)}</Badge> : <span className="text-ink-2">{pkr(v.owed)}</span>}
                    </td>
                    <td className={td} data-label="Last purchase">
                      {v.last ? fmtDate(v.last) : <span className="text-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No vendors yet. You can also add them while entering an expense.</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
