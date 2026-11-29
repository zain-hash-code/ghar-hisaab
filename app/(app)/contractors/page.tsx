import Link from "next/link";
import { prisma } from "@/lib/db";
import { agreementSummaries } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { TRADE_LABELS } from "@/lib/view";
import { ActionForm } from "@/components/ActionForm";
import { Badge, btnPrimary, Card, Empty, Field, inputCls, PageHeader, Stat, tableCls, td, tdR, th, thR } from "@/components/ui";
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
  const totalAgreed = rows.reduce((a, r) => a + r.agreed, 0);
  const totalPaid = rows.reduce((a, r) => a + r.paid, 0);
  const totalRemaining = rows.reduce((a, r) => a + r.remaining, 0);

  return (
    <div>
      <PageHeader title="Contractors" subtitle="Thekedars and tradesmen with agreed amounts and installments." />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Contractors" value={rows.length} accent="info" />
        <Stat label="Total agreed" value={pkr(totalAgreed)} />
        <Stat label="Total paid" value={pkr(totalPaid)} accent="good" />
        <Stat label="Remaining" value={pkr(totalRemaining)} tone={totalRemaining > 0 ? "warn" : undefined} accent={totalRemaining > 0 ? "warn" : "good"} />
      </div>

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
          <div>
            <button type="submit" className={`${btnPrimary} w-full lg:w-auto`} data-testid="contractor-save">
              Add
            </button>
          </div>
        </ActionForm>
      </Card>
      <Card pad={false}>
        {rows.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="contractors-table">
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
                    <td className={`${td} card-span`} data-label="Name">
                      <Link href={`/contractors/${c.id}`} className="font-semibold text-ink hover:text-accent-ink hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className={td} data-label="Trade">
                      <Badge>{TRADE_LABELS[c.trade] ?? c.trade}</Badge>
                    </td>
                    <td className={td} data-label="Phone">
                      {c.phone || <span className="text-muted">—</span>}
                    </td>
                    <td className={tdR} data-label="Agreements">
                      {c.count}
                    </td>
                    <td className={tdR} data-label="Agreed">
                      {pkr(c.agreed)}
                    </td>
                    <td className={tdR} data-label="Paid">
                      {pkr(c.paid)}
                    </td>
                    <td className={`${tdR} font-semibold ${c.remaining < 0 ? "text-critical-ink" : ""}`} data-label="Remaining">
                      {pkr(c.remaining)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
