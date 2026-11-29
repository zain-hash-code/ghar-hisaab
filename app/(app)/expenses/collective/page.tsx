import Link from "next/link";
import { listCollectives } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { Card, Empty, LinkButton, PageHeader, Stat, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { derivePaymentStatus } from "@/lib/calc";

export default async function CollectivesPage() {
  const groups = await listCollectives();
  const total = groups.reduce((a, g) => a + g.total, 0);
  const totalRemaining = groups.reduce((a, g) => a + g.remaining, 0);
  const totalItems = groups.reduce((a, g) => a + g.count, 0);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Collective expenses"
        subtitle="Slips and bills made of many items. Each item is also listed under Expenses with its own category."
        actions={
          <>
            <LinkButton href="/expenses?kind=collective">See items in Expenses</LinkButton>
            <LinkButton href="/expenses/collective/new" primary>
              + Add collective expense
            </LinkButton>
          </>
        }
      />
      {groups.length ? (
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <Stat label="Collective slips" value={groups.length} sub={`${totalItems} itemized expenses`} accent="info" />
          <Stat label="Total slip value" value={pkr(total)} accent="good" />
          <Stat label="Still owed" value={pkr(totalRemaining)} accent={totalRemaining ? "warn" : "good"} tone={totalRemaining ? "warn" : undefined} />
        </div>
      ) : null}
      <Card pad={false}>
        {groups.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="collective-table">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Title</th>
                  <th className={thR}>Items</th>
                  <th className={thR}>Total</th>
                  <th className={thR}>Remaining</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <td className={td + " whitespace-nowrap"} data-label="Date">
                      {fmtDate(g.date)}
                    </td>
                    <td className={td + " card-span"} data-label="Title">
                      <Link href={`/expenses/collective/${g.id}`} className="font-semibold hover:underline">
                        {g.title}
                      </Link>
                      {g.note ? <div className="max-w-xs truncate text-xs text-muted">{g.note}</div> : null}
                    </td>
                    <td className={tdR} data-label="Items">
                      {g.count}
                    </td>
                    <td className={tdR + " font-semibold"} data-label="Total">
                      {pkr(g.total)}
                    </td>
                    <td className={tdR} data-label="Remaining">
                      {g.remaining ? pkr(g.remaining) : <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={td} data-label="Status">
                      {g.count ? <StatusBadge status={derivePaymentStatus(g.total, g.paid)} /> : <span className="text-muted md:hidden">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>
              No collective expenses yet.{" "}
              <Link href="/expenses/collective/new" className="text-accent-ink hover:underline">
                Add one from a slip
              </Link>
            </Empty>
          </div>
        )}
      </Card>
    </div>
  );
}
