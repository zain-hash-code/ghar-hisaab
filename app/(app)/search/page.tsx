import Link from "next/link";
import { search } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { sp1, TRADE_LABELS, type SearchParams } from "@/lib/view";
import { HardHatIcon, ReceiptListIcon, SearchIcon, StoreIcon, WalletIcon } from "@/components/icons";
import { Badge, btnPrimary, Card, Empty, inputCls, PageHeader, StatusBadge } from "@/components/ui";

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = sp1(sp, "q") ?? "";
  const r = await search(q);
  const total = r ? r.expenses.length + r.vendors.length + r.contractors.length + r.funds.length + r.agreements.length : 0;

  return (
    <div>
      <PageHeader title="Search" subtitle={r ? `${total} results for "${q}"` : "Search across expenses, notes, vendors, contractors and funds."} />
      <form method="get" className="mb-5 flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q} autoFocus className={`${inputCls} w-full sm:max-w-lg sm:flex-1`} placeholder="Type and press Enter" aria-label="Search" data-testid="search-input" />
        <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
          <SearchIcon size={16} /> Search
        </button>
      </form>
      {r && total === 0 ? <Empty>Nothing found.</Empty> : null}
      {r ? (
        <div className="space-y-5" data-testid="search-results">
          {r.expenses.length ? (
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <ReceiptListIcon size={16} className="text-muted" />
                  Expenses ({r.expenses.length})
                </span>
              }
              pad={false}
            >
              <ul className="divide-y divide-line">
                {r.expenses.map((e) => (
                  <li key={e.id}>
                    <Link href={`/expenses/${e.id}`} className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{e.description}</div>
                        <div className="text-xs text-muted">
                          {fmtDate(e.date)} · {e.category.name}
                          {e.vendor ? ` · ${e.vendor.name}` : ""}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                        <StatusBadge status={e.paymentStatus} />
                        <span className="font-semibold num">{pkr(e.amount)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.vendors.length ? (
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <StoreIcon size={16} className="text-muted" />
                  Vendors ({r.vendors.length})
                </span>
              }
              pad={false}
            >
              <ul className="divide-y divide-line">
                {r.vendors.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vendors/${v.id}`} className="flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-medium text-ink">{v.name}</span>
                      {v.supplies ? <span className="text-xs text-muted">{v.supplies}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.contractors.length || r.agreements.length ? (
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <HardHatIcon size={16} className="text-muted" />
                  Contractors ({r.contractors.length + r.agreements.length})
                </span>
              }
              pad={false}
            >
              <ul className="divide-y divide-line">
                {r.contractors.map((c) => (
                  <li key={`c${c.id}`}>
                    <Link href={`/contractors/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-surface-2">
                      <span className="font-medium text-ink">{c.name}</span>
                      <Badge>{TRADE_LABELS[c.trade] ?? c.trade}</Badge>
                    </Link>
                  </li>
                ))}
                {r.agreements.map((a) => (
                  <li key={`a${a.id}`}>
                    <Link href={`/agreements/${a.id}`} className="flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-medium text-ink">
                        {a.contractor.name}: {a.scope}
                      </span>
                      <span className="text-xs font-semibold text-ink-2 num">{pkr(a.agreedTotal)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.funds.length ? (
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <WalletIcon size={16} className="text-muted" />
                  Funds ({r.funds.length})
                </span>
              }
              pad={false}
            >
              <ul className="divide-y divide-line">
                {r.funds.map((f) => (
                  <li key={f.id}>
                    <Link href={`/funds/${f.id}`} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <span className="font-medium text-ink">
                          {fmtDate(f.date)} · {f.method}
                        </span>
                        {f.note ? <div className="text-xs text-muted">{f.note}</div> : null}
                      </div>
                      <span className="font-semibold num">{pkr(f.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
