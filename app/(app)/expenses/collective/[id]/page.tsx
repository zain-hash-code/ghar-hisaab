import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollective, label } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { derivePaymentStatus } from "@/lib/calc";
import { pct, pkr, qty } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { DeleteButton } from "@/components/DeleteButton";
import { History } from "@/components/History";
import { ReceiptListIcon } from "@/components/icons";
import { Badge, Card, LinkButton, PageHeader, Progress, Stat, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";

export default async function CollectiveDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await getCollective(Number(id));
  if (!g) notFound();
  const u = (await getSettings()).showUrdu;
  const deleted = !!g.deletedAt;
  const first = g.items[0];
  const byCategory = new Map<string, number>();
  for (const i of g.items) byCategory.set(label(i.category, u), (byCategory.get(label(i.category, u)) ?? 0) + i.amount);
  const categoryBreakdown = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={g.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold text-ink num" data-testid="col-detail-total">
              {pkr(g.total)}
            </span>
            <span className="text-ink-2">
              {g.items.length} items, {fmtDate(g.date)}
            </span>
            {g.items.length ? <StatusBadge status={derivePaymentStatus(g.total, g.paid)} /> : null}
            {deleted ? <Badge tone="bad">In Trash</Badge> : null}
          </span>
        }
        actions={
          !deleted ? (
            <>
              <LinkButton href={`/expenses/collective/${g.id}/edit`}>Edit</LinkButton>
              <DeleteButton entity="collective" id={g.id} redirect="/expenses/collective" confirm="Move this collective expense and all its items to Trash?" testId="col-delete" />
            </>
          ) : null
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Slip total" value={pkr(g.total)} sub={`${g.items.length} itemized entries`} accent="info" />
        <Stat label="Paid so far" value={pkr(g.paid)} accent="good" />
        <Stat label="Remaining" value={pkr(g.remaining)} accent={g.remaining ? "warn" : "good"} tone={g.remaining ? "bad" : undefined} />
      </div>

      <div className="grid gap-5">
        <Card title="Items" pad={false} testId="col-items">
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`}>
              <thead>
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>Item</th>
                  <th className={th}>Category</th>
                  <th className={thR}>Qty</th>
                  <th className={thR}>Amount</th>
                  <th className={thR}>Remaining</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((i, n) => (
                  <tr key={i.id}>
                    <td className={td + " text-muted"} data-label="#">
                      {n + 1}
                    </td>
                    <td className={td + " card-span"} data-label="Item">
                      <Link href={`/expenses/${i.id}`} className="font-semibold hover:underline">
                        {i.description}
                      </Link>
                    </td>
                    <td className={td} data-label="Category">
                      {label(i.category, u)}
                      {i.subCategory ? <div className="text-xs text-muted">{label(i.subCategory, u)}</div> : null}
                    </td>
                    <td className={tdR} data-label="Qty">
                      {i.quantity != null ? `${qty(i.quantity)} ${i.unit ?? ""}` : <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={tdR + " font-semibold"} data-label="Amount">
                      {pkr(i.amount)}
                    </td>
                    <td className={tdR} data-label="Remaining">
                      {i.remaining ? pkr(i.remaining) : <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={td} data-label="Status">
                      <StatusBadge status={i.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line font-semibold">
                  <td className={td} />
                  <td className={td} colSpan={3}>
                    Total
                  </td>
                  <td className={tdR}>{pkr(g.total)}</td>
                  <td className={tdR}>{g.remaining ? pkr(g.remaining) : ""}</td>
                  <td className={td} />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Details">
            <dl className="grid grid-cols-[120px_1fr] gap-y-2.5 text-sm">
              <dt className="text-muted">Date</dt>
              <dd className="font-medium text-ink">{fmtDate(g.date)}</dd>
              <dt className="text-muted">Stage</dt>
              <dd className="font-medium text-ink">{first?.stage ? label(first.stage, u) : "None"}</dd>
              <dt className="text-muted">Vendor</dt>
              <dd className="font-medium text-ink">
                {first?.vendor ? (
                  <Link href={`/vendors/${first.vendor.id}`} className="text-accent-ink hover:underline">
                    {first.vendor.name}
                  </Link>
                ) : (
                  "None"
                )}
              </dd>
              <dt className="text-muted">Paid by</dt>
              <dd className="font-medium text-ink">{first?.paidBy === "owner" ? "Me directly" : "Brother, from cash given"}</dd>
              <dt className="text-muted">Paid</dt>
              <dd className="font-medium text-ink num">
                {pkr(g.paid)}
                {g.remaining ? <span className="text-critical-ink"> ({pkr(g.remaining)} still owed)</span> : null}
              </dd>
              {g.note ? (
                <>
                  <dt className="text-muted">Note</dt>
                  <dd className="text-ink">{g.note}</dd>
                </>
              ) : null}
            </dl>
            {g.remaining && !deleted ? <p className="mt-3 text-xs text-muted">To pay an udhaar item, open it and record a payment.</p> : null}
          </Card>

          <Card title="By category">
            <ul className="space-y-3 text-sm">
              {categoryBreakdown.map(([name, amt]) => (
                <li key={name} className="space-y-1">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium text-ink">{name}</span>
                    <span className="font-semibold text-ink num">
                      {pkr(amt)} <span className="text-xs font-normal text-muted">({pct(amt, g.total)}%)</span>
                    </span>
                  </div>
                  <Progress value={amt} max={g.total} label={`${name} share`} />
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {g.receipts.length ? (
          <Card title={`Slip photos (${g.receipts.length})`}>
            <div className="flex flex-wrap gap-3">
              {g.receipts.map((r) => (
                <a key={r.id} href={`/api/receipts/${r.id}`} target="_blank" rel="noreferrer" title="Open full size" className="w-40 max-w-full">
                  {r.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/receipts/${r.id}`} alt={r.originalName} className="h-32 w-40 rounded-lg border border-line object-cover" />
                  ) : (
                    <div className="flex h-32 w-40 flex-col items-center justify-center gap-1 rounded-lg border border-line bg-surface-2 text-xs font-semibold text-muted">
                      <ReceiptListIcon size={24} />
                      <span>PDF</span>
                    </div>
                  )}
                  <span className="mt-1.5 block truncate text-xs text-muted">{r.originalName}</span>
                </a>
              ))}
            </div>
          </Card>
        ) : null}

        <History entity="collective" id={g.id} />
      </div>
    </div>
  );
}
