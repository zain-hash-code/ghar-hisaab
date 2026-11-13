import Link from "next/link";
import { search } from "@/lib/queries";
import { pkr } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { sp1, TRADE_LABELS, type SearchParams } from "@/lib/view";
import { Card, Empty, inputCls, PageHeader, StatusBadge } from "@/components/ui";

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = sp1(sp, "q") ?? "";
  const r = await search(q);
  const total = r ? r.expenses.length + r.vendors.length + r.contractors.length + r.funds.length + r.agreements.length : 0;
  return (
    <div>
      <PageHeader title="Search" subtitle={r ? `${total} results for "${q}"` : "Search across expenses, notes, vendors, contractors and funds."} />
      <form method="get" className="mb-5">
        <input name="q" defaultValue={q} autoFocus className={inputCls + " max-w-lg"} placeholder="Type and press Enter" aria-label="Search" data-testid="search-input" />
      </form>
      {r && total === 0 ? <Empty>Nothing found.</Empty> : null}
      {r ? (
        <div className="space-y-5" data-testid="search-results">
          {r.expenses.length ? (
            <Card title={`Expenses (${r.expenses.length})`} pad={false}>
              <ul className="divide-y divide-line">
                {r.expenses.map((e) => (
                  <li key={e.id}>
                    <Link href={`/expenses/${e.id}`} className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-surface-2">
                      <span>
                        <span className="font-medium">{e.description}</span>
                        <span className="ml-2 text-xs text-muted">
                          {fmtDate(e.date)} · {e.category.name}
                          {e.vendor ? ` · ${e.vendor.name}` : ""}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <StatusBadge status={e.paymentStatus} />
                        <span className="num">{pkr(e.amount)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.vendors.length ? (
            <Card title={`Vendors (${r.vendors.length})`} pad={false}>
              <ul className="divide-y divide-line">
                {r.vendors.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vendors/${v.id}`} className="block px-4 py-2 hover:bg-surface-2">
                      {v.name} <span className="text-xs text-muted">{v.supplies}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.contractors.length || r.agreements.length ? (
            <Card title={`Contractors (${r.contractors.length + r.agreements.length})`} pad={false}>
              <ul className="divide-y divide-line">
                {r.contractors.map((c) => (
                  <li key={`c${c.id}`}>
                    <Link href={`/contractors/${c.id}`} className="block px-4 py-2 hover:bg-surface-2">
                      {c.name} <span className="text-xs text-muted">{TRADE_LABELS[c.trade]}</span>
                    </Link>
                  </li>
                ))}
                {r.agreements.map((a) => (
                  <li key={`a${a.id}`}>
                    <Link href={`/agreements/${a.id}`} className="block px-4 py-2 hover:bg-surface-2">
                      {a.contractor.name}: {a.scope} <span className="text-xs text-muted">{pkr(a.agreedTotal)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {r.funds.length ? (
            <Card title={`Funds (${r.funds.length})`} pad={false}>
              <ul className="divide-y divide-line">
                {r.funds.map((f) => (
                  <li key={f.id}>
                    <Link href={`/funds/${f.id}`} className="flex justify-between px-4 py-2 hover:bg-surface-2">
                      <span>
                        {fmtDate(f.date)} · {f.method} <span className="text-xs text-muted">{f.note}</span>
                      </span>
                      <span className="num">{pkr(f.amount)}</span>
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
