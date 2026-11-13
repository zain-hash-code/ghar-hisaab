import Link from "next/link";
import { listCollectives } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { Card, Empty, LinkButton, PageHeader, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { derivePaymentStatus } from "@/lib/calc";

export default async function CollectivesPage() {
  const groups = await listCollectives();
  const total = groups.reduce((a, g) => a + g.total, 0);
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
        <p className="mb-3 text-sm">
          <strong>{groups.length}</strong> collective expenses, total <strong className="num">{pkr(total)}</strong>
        </p>
      ) : null}
      <Card pad={false}>
        {groups.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="collective-table">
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
                  <td className={td + " whitespace-nowrap"}>{fmtDate(g.date)}</td>
                  <td className={td}>
                    <Link href={`/expenses/collective/${g.id}`} className="font-medium hover:underline">
                      {g.title}
                    </Link>
                    {g.note ? <div className="max-w-xs truncate text-xs text-muted">{g.note}</div> : null}
                  </td>
                  <td className={tdR}>{g.count}</td>
                  <td className={tdR + " font-medium"}>{pkr(g.total)}</td>
                  <td className={tdR}>{g.remaining ? pkr(g.remaining) : ""}</td>
                  <td className={td}>{g.count ? <StatusBadge status={derivePaymentStatus(g.total, g.paid)} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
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
