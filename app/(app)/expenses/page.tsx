import Link from "next/link";
import { prisma } from "@/lib/db";
import { expenseWhere, getLookups, label, listExpenses, listExpensesLite, parseExpenseFilters } from "@/lib/queries";
import { pkr, qty } from "@/lib/format";
import { fmtDate } from "@/lib/dates";
import { qs, sp1, type SearchParams } from "@/lib/view";
import { ColumnChooser } from "@/components/inputs";
import { ActionButton, ActionForm } from "@/components/ActionForm";
import { ChevronDownIcon, ImageIcon, LayersIcon, SearchIcon, XIcon } from "@/components/icons";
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
  const hasSecondaryFilters = Boolean(
    f.subCategoryId || f.vendorId || f.paidBy || f.kind || f.from || f.to || f.min !== undefined || f.max !== undefined || f.agreementId || f.materialId,
  );
  const onlyKey = (key: keyof typeof current, val: string) =>
    active && current[key] === val && KEYS.every((k) => k === key || !current[k]);

  const quickChips = [
    { label: "All", href: "/expenses", selected: !active },
    { label: "Unpaid / Udhaar", href: "/expenses?status=unpaid", selected: onlyKey("status", "unpaid") },
    { label: "Brother Cash", href: "/expenses?paidBy=brother", selected: onlyKey("paidBy", "brother") },
    { label: "Paid by Me", href: "/expenses?paidBy=owner", selected: onlyKey("paidBy", "owner") },
    { label: "Collective Slips", href: "/expenses?kind=collective", selected: onlyKey("kind", "collective") },
  ];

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

      <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Quick filters">
        {quickChips.map((chip) => (
          <Link
            key={chip.href}
            href={chip.href}
            className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              chip.selected
                ? "border-accent bg-accent text-white shadow-xs"
                : "border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
            }`}
          >
            {chip.label}
          </Link>
        ))}
      </div>

      <Card className="mb-4">
        <form method="get" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6" data-testid="expense-filters">
          <div className="relative lg:col-span-2">
            <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={f.q ?? ""} placeholder="Search text" className={inputCls + " pl-9"} aria-label="Search text" />
          </div>
          <select name="category" defaultValue={f.categoryId ?? ""} className={inputCls} aria-label="Category" data-testid="filter-category">
            <option value="">All categories</option>
            {lookups.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c, u)}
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
          <select name="status" defaultValue={f.status ?? ""} className={inputCls} aria-label="Payment status" data-testid="filter-status">
            <option value="">Any status</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="credit">Udhaar</option>
            <option value="unpaid">Partial or udhaar</option>
          </select>
          <div className="flex flex-wrap items-center gap-2">
            <button className={btnPrimary + " flex-1 sm:flex-initial"} type="submit" data-testid="filter-apply">
              Apply
            </button>
            {active ? (
              <Link href="/expenses" className="inline-flex items-center px-2 text-sm font-medium text-ink-2 hover:text-ink hover:underline">
                Clear
              </Link>
            ) : null}
          </div>

          <details open={hasSecondaryFilters} className="group col-span-full rounded-lg border border-line bg-surface-2/35 px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-ink-2 select-none hover:text-ink">
              <span className="inline-flex items-center gap-1.5">
                <ChevronDownIcon size={14} className="transition-transform group-open:rotate-180" />
                More filters
                {hasSecondaryFilters ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] text-accent-ink">Active</span> : null}
              </span>
              <span className="text-[11px] font-normal text-muted">Sub-category, vendor, date range, amount, kind</span>
            </summary>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select name="sub" defaultValue={f.subCategoryId ?? ""} className={inputCls} aria-label="Sub-category">
                <option value="">All sub-categories</option>
                {subs.map((s) => (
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
              <input type="date" name="from" defaultValue={f.from ?? ""} className={inputCls} aria-label="From date" />
              <input type="date" name="to" defaultValue={f.to ?? ""} className={inputCls} aria-label="To date" />
              <input name="min" defaultValue={sp1(sp, "min") ?? ""} placeholder="Min amount" inputMode="numeric" className={inputCls} aria-label="Minimum amount" />
              <input name="max" defaultValue={sp1(sp, "max") ?? ""} placeholder="Max amount" inputMode="numeric" className={inputCls} aria-label="Maximum amount" />
            </div>
          </details>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
          <span className="text-muted">Saved filters:</span>
          {presets.length ? null : <span className="text-muted">none yet</span>}
          {presets.map((p) => (
            <span key={p.id} className="inline-flex items-center rounded-full border border-line bg-surface-2">
              <Link href={`/expenses${p.query}`} className="inline-flex items-center px-3 py-0.5 hover:underline" data-testid="preset-link">
                {p.name}
              </Link>
              <ActionButton action={deletePreset} fields={{ id: p.id }} className="inline-flex items-center px-2 py-1 text-ink-2 hover:text-critical-ink">
                <XIcon size={13} />
                <span className="sr-only">Remove filter {p.name}</span>
              </ActionButton>
            </span>
          ))}
          {active ? (
            <ActionForm action={savePreset} className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
              <input type="hidden" name="page" value="expenses" />
              <input type="hidden" name="query" value={query} />
              <input name="name" required placeholder="Name this filter" className={inputCls + " w-full sm:w-44"} data-testid="preset-name" />
              <button className={btn} type="submit" data-testid="preset-save">
                Save filter
              </button>
            </ActionForm>
          ) : null}
        </div>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm" data-testid="expense-totals">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-xs">
          <strong>{rows.length}</strong> expenses
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-xs">
          <span className="text-muted">Total</span>
          <strong className="num" data-testid="total-amount">{pkr(totals.amount)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-xs">
          <span className="text-muted">Paid</span>
          <strong className="num">{pkr(totals.paid)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 shadow-xs">
          <span className="text-muted">Remaining</span>
          <strong className={`num ${totals.remaining > 0 ? "text-warning-ink" : ""}`} data-testid="total-remaining">{pkr(totals.remaining)}</strong>
        </span>
      </div>

      <Card pad={false}>
        {shown.length ? (
          <div className="table-scroll" role="region" aria-label="Scrollable table" tabIndex={0}>
            <table className={`${tableCls} mobile-cards`} data-testid="expense-table">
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
                    <td className={td + " whitespace-nowrap"} data-label="Date">
                      {fmtDate(e.date)}
                    </td>
                    <td className={td + " card-span"} data-label="Description">
                      <Link href={`/expenses/${e.id}`} className="font-semibold hover:underline">
                        {e.description}
                      </Link>
                      {e._count.receipts ? (
                        <span className="ml-1.5 inline-flex items-center text-muted align-middle" title="Has receipt">
                          <ImageIcon size={13} />
                          <span className="sr-only">Has receipt</span>
                        </span>
                      ) : null}
                      {e.group ? (
                        <div className="mt-0.5 text-xs">
                          <Link href={`/expenses/collective/${e.group.id}`} className="inline-flex items-center gap-1 text-accent-ink hover:underline" title="Part of a collective expense">
                            <LayersIcon size={12} />
                            <span>{e.group.title}</span>
                          </Link>
                        </div>
                      ) : null}
                      {e.note ? <div className="max-w-xs truncate text-xs text-muted">{e.note}</div> : null}
                    </td>
                    <td className={td} data-col="category" data-label="Category">
                      {e.category.name}
                      {e.subCategory ? <div className="text-xs text-muted">{e.subCategory.name}</div> : null}
                    </td>
                    <td className={td} data-col="stage" data-label="Stage">
                      {e.stage?.name ?? <span className="text-muted">None</span>}
                    </td>
                    <td className={td} data-col="vendor" data-label="Vendor">
                      {e.vendor ? (
                        <Link href={`/vendors/${e.vendor.id}`} className="hover:underline">
                          {e.vendor.name}
                        </Link>
                      ) : e.agreement ? (
                        <Link href={`/agreements/${e.agreement.id}`} className="hover:underline">
                          {e.agreement.contractor.name}
                        </Link>
                      ) : (
                        <span className="text-muted md:hidden">—</span>
                      )}
                    </td>
                    <td className={tdR} data-col="qty" data-label="Qty">
                      {e.quantity != null ? `${qty(e.quantity)} ${e.unit ?? ""}` : <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={tdR + " font-semibold"} data-label="Amount">
                      {pkr(e.amount)}
                    </td>
                    <td className={tdR} data-col="paid" data-label="Paid">
                      {pkr(e.paid)}
                    </td>
                    <td className={tdR} data-col="remaining" data-label="Remaining">
                      {e.remaining ? pkr(e.remaining) : <span className="text-muted md:hidden">—</span>}
                    </td>
                    <td className={td} data-col="status" data-label="Status">
                      <StatusBadge status={e.paymentStatus} />
                    </td>
                    <td className={td + " text-xs text-ink-2"} data-col="by" data-label="Paid by">
                      {e.paidBy === "owner" ? "Me" : "Brother"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/expenses${qs({ ...current, page: p })}`} className={`inline-flex items-center rounded px-2.5 py-1 ${p === page ? "bg-accent text-white" : "border border-line hover:bg-surface-2"}`}>
              {p}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
