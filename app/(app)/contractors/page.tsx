import Link from "next/link";
import { prisma } from "@/lib/db";
import { agreementSummaries } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { TRADE_LABELS } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, Card, Empty, Field, inputCls, PageHeader, tableCls, td, tdR, th, thR } from "@/components/ui";
import { saveContractor } from "@/lib/actions/people";

export default async function ContractorsPage() {
  const [contractors, ags] = await Promise.all([prisma.contractor.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } }), agreementSummaries()]);
  const rows = contractors.map((c) => {
    const mine = ags.filter((a) => a.contractorId === c.id);
    return {
      ...c,
      count: mine.length,
      agreed: mine.reduce((a, x) => a + x.agreedTotal, 0),
      paid: mine.reduce((a, x) => a + x.paid, 0),
      remaining: mine.reduce((a, x) => a + x.remaining, 0),
    };
  });
  return (
    <div>
      <PageHeader title="Contractors" subtitle="Thekedars and tradesmen with agreed amounts and installments." />
      <Card title="Add contractor" className="mb-5">
        <ActionForm action={saveContractor} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_200px_1fr_auto]" testId="contractor-form">
          <Field label="Name">
            <input name="name" required className={inputCls} data-testid="contractor-name" />
          </Field>
          <Field label="Phone">
            <input name="phone" className={inputCls} placeholder="03xx xxxxxxx" />
          </Field>
          <Field label="Trade">
            <select name="trade" className={inputCls} defaultValue="general" data-testid="contractor-trade">
              {Object.entries(TRADE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Note">
            <input name="note" className={inputCls} />
          </Field>
          <button type="submit" className={btnPrimary} data-testid="contractor-save">
            Add
          </button>
        </ActionForm>
      </Card>
      <Card pad={false}>
        {rows.length ? (
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="contractors-table">
              <thead>
                <tr>
                  <th className={th}>Name</th>
                  <th className={th}>Trade</th>
                  <th className={th}>Phone</th>
                  <th className={thR}>Agreements</th>
                  <th className={thR}>Agreed</th>
                  <th className={thR}>Paid</th>
                  <th className={thR}>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td className={td}>
                      <Link href={`/contractors/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className={td}>{TRADE_LABELS[c.trade] ?? c.trade}</td>
                    <td className={td}>{c.phone}</td>
                    <td className={tdR}>{c.count}</td>
                    <td className={tdR}>{pkr(c.agreed)}</td>
                    <td className={tdR}>{pkr(c.paid)}</td>
                    <td className={tdR + " font-semibold"}>{pkr(c.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No contractors yet.</Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
