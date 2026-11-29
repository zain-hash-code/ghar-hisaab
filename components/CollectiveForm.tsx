"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { AlertIcon, CheckIcon, PlusIcon, XIcon } from "./icons";
import { AmountInput, ReceiptInput } from "./inputs";
import { Badge, btn, btnPrimary, Field, inputCls } from "./ui";
import { saveCollective } from "@/lib/actions/collective";
import { parseAmount, pkr } from "@/lib/format";
import { suggestCategory, type SuggestTarget } from "@/lib/suggest";
import type { ExpenseFormLookups } from "./ExpenseForm";

type Line = {
  key: number;
  id: number | null;
  description: string;
  categoryId: string;
  subCategoryId: string;
  quantity: string;
  unit: string;
  amount: string;
  /** Category was chosen by hand, so stop guessing it from the description. */
  picked: boolean;
};

export type CollectiveInitial = {
  id: number;
  date: string;
  title: string;
  note: string;
  stageId: number | null;
  vendorId: number | null;
  paidBy: string;
  allPaid: boolean;
  lines: { id: number; description: string; categoryId: number; subCategoryId: number | null; quantity: number | null; unit: string | null; amount: number }[];
};

let nextKey = 1;
const blank = (categoryId: string): Line => ({ key: nextKey++, id: null, description: "", categoryId, subCategoryId: "", quantity: "", unit: "", amount: "", picked: false });

export function CollectiveForm({
  lookups,
  targets,
  today,
  defaultStageId,
  initial,
}: {
  lookups: ExpenseFormLookups;
  targets: SuggestTarget[];
  today: string;
  defaultStageId?: number | null;
  initial?: CollectiveInitial;
}) {
  const editing = !!initial;
  const fallbackCat = String(lookups.catMaterialsId || lookups.categories[0]?.id || "");
  const [lines, setLines] = useState<Line[]>(() =>
    initial
      ? [
          ...initial.lines.map((l) => ({
            key: nextKey++,
            id: l.id,
            description: l.description,
            categoryId: String(l.categoryId),
            subCategoryId: l.subCategoryId ? String(l.subCategoryId) : "",
            quantity: l.quantity != null ? String(l.quantity) : "",
            unit: l.unit ?? "",
            amount: String(l.amount),
            picked: true,
          })),
          blank(fallbackCat),
        ]
      : [blank(fallbackCat), blank(fallbackCat), blank(fallbackCat)],
  );
  const [status, setStatus] = useState<"paid" | "credit">(initial && !initial.allPaid ? "credit" : "paid");
  const [slipTotal, setSlipTotal] = useState("");

  const set = (key: number, patch: Partial<Line>) =>
    setLines((xs) => {
      const out = xs.map((x) => (x.key === key ? { ...x, ...patch } : x));
      // Keep one empty row at the bottom so the next item can be typed straight away.
      const last = out[out.length - 1];
      if (last.description || last.amount) out.push(blank(fallbackCat));
      return out;
    });

  const describe = (l: Line, description: string) => {
    const patch: Partial<Line> = { description };
    if (!l.picked) {
      const s = suggestCategory(description, targets);
      if (s) {
        patch.categoryId = String(s.categoryId);
        patch.subCategoryId = s.subCategoryId ? String(s.subCategoryId) : "";
      }
    }
    set(l.key, patch);
  };

  const filled = lines.filter((l) => l.description || l.amount);
  const total = filled.reduce((a, l) => a + (parseAmount(l.amount) ?? 0), 0);
  const slip = parseAmount(slipTotal);
  const byCategory = new Map<string, number>();
  for (const l of filled) {
    const name = lookups.categories.find((c) => String(c.id) === l.categoryId)?.name ?? "No category";
    byCategory.set(name, (byCategory.get(name) ?? 0) + (parseAmount(l.amount) ?? 0));
  }
  const cancelHref = editing ? `/expenses/collective/${initial.id}` : "/expenses/collective";

  return (
    <ActionForm action={saveCollective} reset={false} cancelHref={cancelHref} testId="collective-form" className="space-y-5">
      {editing ? <input type="hidden" name="id" value={initial.id} /> : null}

      {/* Header card */}
      <section className="space-y-4 rounded-xl border border-line bg-surface-2/25 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Slip details</h2>
          <Badge tone="info">{filled.length} {filled.length === 1 ? "item" : "items"}</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date">
            <input type="date" name="date" defaultValue={initial?.date ?? today} required className={inputCls} data-testid="col-date" />
          </Field>
          <Field label="Title">
            <input name="title" dir="auto" defaultValue={initial?.title ?? ""} required placeholder="e.g. Slip from Zahid" className={inputCls + " font-medium"} data-testid="col-title" autoFocus={!editing} />
          </Field>
          <Field label="Stage">
            <select name="stageId" defaultValue={initial?.stageId ?? defaultStageId ?? ""} className={inputCls} data-testid="col-stage">
              <option value="">No stage</option>
              {lookups.stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vendor" hint="Leave empty when items came from different shops.">
            <select name="vendorId" defaultValue={initial?.vendorId ?? ""} className={inputCls}>
              <option value="">No vendor</option>
              {lookups.vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      {/* Slip lines table / stacked mobile cards */}
      <div
        className="overflow-x-auto md:rounded-xl md:border md:border-line md:bg-surface"
        onKeyDown={(e) => {
          // Enter moves to the next item instead of saving a half-typed slip.
          const row = (e.target as HTMLElement).closest("tr");
          if (e.key !== "Enter" || !row || (e.target as HTMLElement).tagName !== "INPUT") return;
          e.preventDefault();
          const next = row.nextElementSibling?.querySelector<HTMLInputElement>('input[aria-label="Item"][name="lineDescription"]');
          next?.focus();
        }}
      >
        <table className="mobile-entry-table w-full text-sm md:min-w-[760px]" data-testid="col-lines">
          <thead className="border-b border-line bg-surface-2/50">
            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-muted">
              <th className="w-8 px-3 py-2.5">#</th>
              <th className="px-2 py-2.5">Item</th>
              <th className="w-40 px-2 py-2.5">Category</th>
              <th className="w-40 px-2 py-2.5">Sub-category</th>
              <th className="w-20 px-2 py-2.5">Qty</th>
              <th className="w-20 px-2 py-2.5">Unit</th>
              <th className="w-36 px-2 py-2.5">Amount</th>
              <th className="w-10 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="md:divide-y md:divide-line/60">
            {lines.map((l, i) => {
              const subs = lookups.categories.find((c) => String(c.id) === l.categoryId)?.subs ?? [];
              const last = i === lines.length - 1;
              return (
                <tr key={l.key} className="align-top transition-colors hover:bg-surface-2/35">
                  <td data-label="Item number" className="text-muted num md:px-3 md:py-3">
                    {i + 1}
                  </td>
                  <td data-label="Item" className="entry-wide md:px-2 md:py-2">
                    <input type="hidden" name="lineId" value={l.id ?? ""} />
                    <input
                      aria-label="Item"
                      name="lineDescription"
                      dir="auto"
                      value={l.description}
                      onChange={(e) => describe(l, e.target.value)}
                      placeholder={last ? "Next item..." : "e.g. Cement"}
                      className={inputCls}
                      data-testid={`col-desc-${i}`}
                    />
                  </td>
                  <td data-label="Category" className="entry-wide md:px-2 md:py-2">
                    <select
                      aria-label="Category"
                      name="lineCategoryId"
                      value={l.categoryId}
                      onChange={(e) => set(l.key, { categoryId: e.target.value, subCategoryId: "", picked: true })}
                      className={inputCls}
                      data-testid={`col-cat-${i}`}
                    >
                      <option value="">Choose...</option>
                      {lookups.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td data-label="Sub-category" className="entry-wide md:px-2 md:py-2">
                    <select
                      aria-label="Sub-category"
                      name="lineSubCategoryId"
                      value={l.subCategoryId}
                      onChange={(e) => set(l.key, { subCategoryId: e.target.value, picked: true })}
                      className={inputCls}
                      disabled={!subs.length}
                      data-testid={`col-sub-${i}`}
                    >
                      <option value="">None</option>
                      {subs.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {/* Disabled selects are not submitted; keep the columns aligned. */}
                    {!subs.length ? <input type="hidden" aria-label="Sub-category" name="lineSubCategoryId" value="" /> : null}
                  </td>
                  <td data-label="Qty" className="md:px-2 md:py-2">
                    <input aria-label="Quantity" name="lineQuantity" value={l.quantity} onChange={(e) => set(l.key, { quantity: e.target.value })} inputMode="decimal" className={inputCls + " num"} />
                  </td>
                  <td data-label="Unit" className="md:px-2 md:py-2">
                    <input aria-label="Unit" name="lineUnit" value={l.unit} onChange={(e) => set(l.key, { unit: e.target.value })} list="col-units" className={inputCls} />
                  </td>
                  <td data-label="Amount" className="entry-wide md:px-2 md:py-2">
                    <AmountInput name="lineAmount" ariaLabel="Amount" value={l.amount} onChange={(v) => set(l.key, { amount: v })} placeholder="0" testId={`col-amount-${i}`} />
                  </td>
                  <td data-label="Remove" className="md:px-2 md:py-2">
                    {!last ? (
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-critical/10 hover:text-critical-ink"
                        onClick={() => setLines((xs) => xs.filter((x) => x.key !== l.key))}
                        aria-label={`Remove item ${i + 1}`}
                      >
                        <XIcon size={15} />
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <datalist id="col-units">
          {lookups.units.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </div>

      {/* Live totals & slip cross-check banner */}
      <div className="grid gap-4 rounded-xl border border-line bg-surface-2/50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0 space-y-2 text-sm">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-ink-2">{filled.length} items, total</span>
            <strong className="text-xl font-extrabold text-ink num" data-testid="col-total">
              {pkr(total)}
            </strong>
          </div>
          {byCategory.size > 1 ? (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {[...byCategory].map(([name, amt]) => (
                <span key={name} className="rounded-md border border-line bg-surface px-2 py-0.5 text-ink-2">
                  {name} <span className="font-semibold text-ink num">{pkr(amt)}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="min-w-0 sm:w-64">
          <label className="mb-1.5 block text-xs font-semibold text-ink-2" htmlFor="slip-total">
            Total written on the slip (to check)
          </label>
          <AmountInput name="_slipTotal" id="slip-total" value={slipTotal} onChange={setSlipTotal} placeholder="optional" testId="col-slip-total" />
          {slip !== null && slipTotal.trim() ? (
            <div
              className={`mt-2 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                slip === total ? "border-good/30 bg-good/10 text-good-ink" : "border-critical/30 bg-critical/10 text-critical-ink"
              }`}
              data-testid="col-slip-check"
            >
              {slip === total ? <CheckIcon size={14} className="shrink-0" /> : <AlertIcon size={14} className="shrink-0" />}
              <span>{slip === total ? "Matches the slip" : `Off by ${pkr(Math.abs(slip - total))} (${slip > total ? "slip is higher" : "items are higher"})`}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Payment */}
      <section className="space-y-4 rounded-xl border border-line bg-surface-2/25 p-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Payment</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={editing ? "New items are" : "Status"} hint={editing ? "Existing items keep their payments." : "Udhaar items can be paid later one by one."}>
            <div className="flex gap-1 rounded-lg border border-line bg-surface p-1" role="radiogroup">
              {(
                [
                  ["paid", "Paid"],
                  ["credit", "Udhaar"],
                ] as const
              ).map(([v, l]) => (
                <label
                  key={v}
                  className={`flex flex-1 cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-center text-sm font-semibold transition-colors ${
                    status === v ? "bg-accent text-white shadow-xs" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  <input type="radio" name="paymentStatus" value={v} checked={status === v} onChange={() => setStatus(v)} className="sr-only" data-testid={`col-status-${v}`} />
                  {l}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Paid by" hint="Only brother-paid amounts reduce the cash he holds.">
            <select name="paidBy" defaultValue={initial?.paidBy ?? "brother"} className={inputCls} data-testid="col-paid-by">
              <option value="brother">Brother (from cash given)</option>
              <option value="owner">Me directly</option>
            </select>
          </Field>
          {status === "paid" ? (
            <Field label="Method">
              <select name="method" className={inputCls}>
                {lookups.methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 rounded-xl border border-line bg-surface-2/25 p-4 lg:grid-cols-2">
        <Field label={editing ? "Add slip photos" : "Slip photo"} hint="The photo is linked to every item on the slip.">
          <ReceiptInput testId="col-receipts" />
        </Field>
        <Field label="Note">
          <textarea name="note" defaultValue={initial?.note ?? ""} rows={4} className={inputCls} placeholder="Anything worth remembering" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="col-save">
          {editing ? "Save changes" : "Save collective expense"}
        </button>
        <button type="button" className={btn} onClick={() => setLines((xs) => [...xs, blank(fallbackCat)])}>
          <PlusIcon size={15} /> Add item
        </button>
        <Link href={cancelHref} className="inline-flex items-center px-2 py-1 text-sm font-medium text-ink-2 hover:text-ink hover:underline sm:ml-auto">
          Cancel (Esc)
        </Link>
      </div>
    </ActionForm>
  );
}
