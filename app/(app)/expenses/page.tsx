import Link from "next/link";
import { prisma } from "@/lib/db";
import { expenseWhere, getLookups, label, listExpenses, listExpensesLite, parseExpenseFilters } from "@/lib/queries";
import { pkr, qty } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { qs, sp1, type SearchParams } from "@/lib/view";
import { ColumnChooser } from "@/components/inputs";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { btn, btnPrimary, Card, Empty, inputCls, LinkButton, PageHeader, StatusBadge, tableCls, td, tdR, th, thR } from "@/components/ui";
import { deletePreset, savePreset } from "@/lib/actions/settings";

const PAGE = 200;
const KEYS = ["from", "to", "category", "sub", "stage", "vendor", "status", "paidBy", "kind", "min", "max", "q", "agreement", "material"] as const;

export default async function ExpensesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const f = parseExpenseFilters(sp);
  const page = Math.max(Number(sp1(sp, "page")) || 1, 1);
  const where = expenseWhere(f);
  const [lookups, rows, shown, presets] = await Promise.all([
    getLookups({ includeArchived: true }),
    listExpensesLite(where),
    listExpenses(where, PAGE, (page - 1) * PAGE),
    prisma.filterPreset.findMany({ where: { page: "expenses" }, orderBy: { name: "asc" } }),
  ]);
  const u = lookups.settings.showUrdu;
  const current: Record<string, string | undefined> = {};
  for (const k of KEYS) current[k] = sp1(sp, k);
  const query = qs(current);
  const active = query !== "";
  const totals = rows.reduce((a, r) => ({ amount: a.amount + r.amount, paid: a.paid + r.paid, remaining: a.remaining + r.remaining }), { amount: 0, paid: 0, remaining: 0 });
  const pages = Math.ceil(rows.length / PAGE);
  const cat = f.categoryId ? lookups.categories.find((c) => c.id === f.categoryId) : undefined;
  const subs = cat ? cat.subCategories : lookups.categories.flatMap((c) => c.subCategories);

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle="Everything spent on the house. Filter, total and export."
        actions={
          <>
            <ColumnChooser
              storageKey="gh:expenseCols"
              columns={[
                { key: "category", label: "Category" },
                { key: "stage", label: "Stage" },
                { key: "vendor", label: "Vendor" },
                { key: "qty", label: "Quantity" },
                { key: "paid", label: "Paid" },
                { key: "remaining", label: "Remaining" },
                { key: "status", label: "Status" },
                { key: "by", label: "Paid by" },
              ]}
            />
            <LinkButton href="/expenses/collective">Collective expenses</LinkButton>
            <a href={`/api/export/expenses${query}`} className={btn} data-testid="export-expenses">
              Export to Excel
            </a>
            <LinkButton href="/expenses/new" primary>
              + Add expense
            </LinkButton>
          </>
        }
      />

      <Card className="mb-4">
        <form method="get" className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="expense-filters">
          <input name="q" defaultValue={f.q ?? ""} placeholder="Search text" className={inputCls + " lg:col-span-2"} aria-label="Search text" />
          <input type="date" name="from" defaultValue={f.from ?? ""} className={inputCls} aria-label="From date" />
          <input type="date" name="to" defaultValue={f.to ?? ""} className={inputCls} aria-label="To date" />
          <select name="category" defaultValue={f.categoryId ?? ""} className={inputCls} aria-label="Category" data-testid="filter-category">
            <option value="">All categories</option>
            {lookups.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c, u)}
              </option>
            ))}
          </select>
          <select name="sub" defaultValue={f.subCategoryId ?? ""} className={inputCls} aria-label="Sub-category">
            <option value="">All sub-categories</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {label(s, u)}
              </option>
            ))}
          </select>
          <select name="stage" defaultValue={f.stageId ?? ""} className={inputCls} aria-label="Stage" data-testid="filter-stage">
            <option value="">All stages</option>
            {lookups.stages.map((s) => (
              <option key={s.id} value={s.id}>
                {label(s, u)}
              </option>
            ))}
          </select>
          <select name="vendor" defaultValue={f.vendorId ?? ""} className={inputCls} aria-label="Vendor">
            <option value="">All vendors</option>
            {lookups.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select name="status" defaultValue={f.status ?? ""} className={inputCls} aria-label="Payment status" data-testid="filter-status">
            <option value="">Any status</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="credit">Udhaar</option>
            <option value="unpaid">Partial or udhaar</option>
          </select>
          <select name="paidBy" defaultValue={f.paidBy ?? ""} className={inputCls} aria-label="Paid by">
            <option value="">Paid by anyone</option>
            <option value="brother">Brother</option>
            <option value="owner">Me directly</option>
          </select>
          <select name="kind" defaultValue={f.kind ?? ""} className={inputCls} aria-label="Single or collective" data-testid="filter-kind">
            <option value="">Single and collective</option>
            <option value="single">Single expenses only</option>
            <option value="collective">Items of collective expenses</option>
          </select>
          <input name="min" defaultValue={sp1(sp, "min") ?? ""} placeholder="Min amount" inputMode="numeric" className={inputCls} aria-label="Minimum amount" />
          <input name="max" defaultValue={sp1(sp, "max") ?? ""} placeholder="Max amount" inputMode="numeric" className={inputCls} aria-label="Maximum amount" />
          <div className="flex items-center gap-2">
            <button className={btnPrimary} type="submit" data-testid="filter-apply">
              Apply
            </button>
            {active ? (
              <Link href="/expenses" className="text-ink-2 hover:underline">
                Clear
              </Link>
            ) : null}
          </div>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
          <span className="text-muted">Saved filters:</span>
          {presets.length ? null : <span className="text-muted">none yet</span>}
          {presets.map((p) => (
            <span key={p.id} className="inline-flex items-center rounded-full border border-line bg-surface-2">
              <Link href={`/expenses${p.query}`} className="px-3 py-0.5 hover:underline" data-testid="preset-link">
                {p.name}
              </Link>
              <ActionButton action={deletePreset} fields={{ id: p.id }} className="px-2 text-ink-2 hover:text-critical-ink">
                ×
              </ActionButton>
            </span>
          ))}
          {active ? (
            <ActionForm action={savePreset} className="ml-auto flex items-center gap-2">
              <input type="hidden" name="page" value="expenses" />
              <input type="hidden" name="query" value={query} />
              <input name="name" required placeholder="Name this filter" className={inputCls + " w-44"} data-testid="preset-name" />
              <button className={btn} type="submit" data-testid="preset-save">
                Save filter
              </button>
            </ActionForm>
          ) : null}
        </div>
      </Card>

      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm" data-testid="expense-totals">
        <span>
          <strong>{rows.length}</strong> expenses
        </span>
        <span>
          Total <strong className="num" data-testid="total-amount">{pkr(totals.amount)}</strong>
        </span>
        <span>
          Paid <strong className="num">{pkr(totals.paid)}</strong>
        </span>
        <span>
          Remaining <strong className="num" data-testid="total-remaining">{pkr(totals.remaining)}</strong>
        </span>
      </div>

      <Card pad={false}>
        {shown.length ? (
          <div className="overflow-x-auto">
            <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}><table className={tableCls} data-testid="expense-table">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Description</th>
                  <th className={th} data-col="category">
                    Category
                  </th>
                  <th className={th} data-col="stage">
                    Stage
                  </th>
                  <th className={th} data-col="vendor">
                    Vendor
                  </th>
                  <th className={thR} data-col="qty">
                    Qty
                  </th>
                  <th className={thR}>Amount</th>
                  <th className={thR} data-col="paid">
                    Paid
                  </th>
                  <th className={thR} data-col="remaining">
                    Remaining
                  </th>
                  <th className={th} data-col="status">
                    Status
                  </th>
                  <th className={th} data-col="by">
                    By
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => (
                  <tr key={e.id}>
                    <td className={td + " whitespace-nowrap"}>{fmtDate(e.date)}</td>
                    <td className={td}>
                      <Link href={`/expenses/${e.id}`} className="font-medium hover:underline">
                        {e.description}
                      </Link>
                      {e._count.receipts ? <span className="ml-1 text-muted" title="Has receipt">⎙</span> : null}
                      {e.group ? (
                        <div className="text-xs">
                          <Link href={`/expenses/collective/${e.group.id}`} className="text-accent-ink hover:underline" title="Part of a collective expense">
                            ⧉ {e.group.title}
                          </Link>
                        </div>
                      ) : null}
                      {e.note ? <div className="max-w-xs truncate text-xs text-muted">{e.note}</div> : null}
                    </td>
                    <td className={td} data-col="category">
                      {e.category.name}
                      {e.subCategory ? <div className="text-xs text-muted">{e.subCategory.name}</div> : null}
                    </td>
                    <td className={td} data-col="stage">
                      {e.stage?.name ?? <span className="text-muted">None</span>}
                    </td>
                    <td className={td} data-col="vendor">
                      {e.vendor ? (
                        <Link href={`/vendors/${e.vendor.id}`} className="hover:underline">
                          {e.vendor.name}
                        </Link>
                      ) : e.agreement ? (
                        <Link href={`/agreements/${e.agreement.id}`} className="hover:underline">
                          {e.agreement.contractor.name}
                        </Link>
                      ) : null}
                    </td>
                    <td className={tdR} data-col="qty">
                      {e.quantity != null ? `${qty(e.quantity)} ${e.unit ?? ""}` : ""}
                    </td>
                    <td className={tdR + " font-medium"}>{pkr(e.amount)}</td>
                    <td className={tdR} data-col="paid">
                      {pkr(e.paid)}
                    </td>
                    <td className={tdR} data-col="remaining">
                      {e.remaining ? pkr(e.remaining) : ""}
                    </td>
                    <td className={td} data-col="status">
                      <StatusBadge status={e.paymentStatus} />
                    </td>
                    <td className={td + " text-xs text-ink-2"} data-col="by">
                      {e.paidBy === "owner" ? "Me" : "Brother"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        ) : (
          <div className="p-4">
            <Empty>
              {active ? "No expenses match these filters." : "No expenses yet."}{" "}
              <Link href="/expenses/new" className="text-accent-ink hover:underline">
                Add one
              </Link>
            </Empty>
          </div>
        )}
      </Card>
      {pages > 1 ? (
        <div className="mt-3 flex items-center gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/expenses${qs({ ...current, page: p })}`} className={`rounded px-2.5 py-1 ${p === page ? "bg-accent text-white" : "border border-line hover:bg-surface-2"}`}>
              {p}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
