"use client";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { AmountInput, ReceiptInput } from "./inputs";
import { btn, btnPrimary, Field, inputCls } from "./ui";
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

  return (
    <ActionForm action={saveCollective} reset={false} cancelHref={editing ? `/expenses/collective/${initial.id}` : "/expenses/collective"} testId="collective-form" className="space-y-5">
      {editing ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Date">
          <input type="date" name="date" defaultValue={initial?.date ?? today} required className={inputCls} data-testid="col-date" />
        </Field>
        <Field label="Title" className="lg:col-span-1">
          <input name="title" dir="auto" defaultValue={initial?.title ?? ""} required placeholder="e.g. Slip from Zahid" className={inputCls} data-testid="col-title" autoFocus={!editing} />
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

      <div
        className="overflow-x-auto"
        onKeyDown={(e) => {
          // Enter moves to the next item instead of saving a half-typed slip.
          const row = (e.target as HTMLElement).closest("tr");
          if (e.key !== "Enter" || !row || (e.target as HTMLElement).tagName !== "INPUT") return;
          e.preventDefault();
          const next = row.nextElementSibling?.querySelector<HTMLInputElement>('input[aria-label="Item" name="lineDescription"]');
          next?.focus();
        }}
      >
        <table className="mobile-entry-table w-full min-w-[760px] text-sm" data-testid="col-lines">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted">
              <th className="w-6 py-1 pr-2">#</th>
              <th className="py-1 pr-2">Item</th>
              <th className="w-40 py-1 pr-2">Category</th>
              <th className="w-40 py-1 pr-2">Sub-category</th>
              <th className="w-20 py-1 pr-2">Qty</th>
              <th className="w-20 py-1 pr-2">Unit</th>
              <th className="w-36 py-1 pr-2">Amount</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const subs = lookups.categories.find((c) => String(c.id) === l.categoryId)?.subs ?? [];
              const last = i === lines.length - 1;
              return (
                <tr key={l.key} className="align-top">
                  <td data-label="Item number" className="py-1.5 pr-2 text-muted num">{i + 1}</td>
                  <td data-label="Item" className="entry-wide py-1 pr-2">
                    <input type="hidden" name="lineId" value={l.id ?? ""} />
                    <input aria-label="Item" name="lineDescription" dir="auto" value={l.description} onChange={(e) => describe(l, e.target.value)} placeholder={last ? "Next item..." : "e.g. Cement"} className={inputCls} data-testid={`col-desc-${i}`} />
                  </td>
                  <td data-label="Category" className="entry-wide py-1 pr-2">
                    <select
                      aria-label="Category" name="lineCategoryId"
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
                  <td data-label="Sub-category" className="entry-wide py-1 pr-2">
                    <select aria-label="Sub-category" name="lineSubCategoryId" value={l.subCategoryId} onChange={(e) => set(l.key, { subCategoryId: e.target.value, picked: true })} className={inputCls} disabled={!subs.length} data-testid={`col-sub-${i}`}>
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
                  <td data-label="Qty" className="py-1 pr-2">
                    <input aria-label="Quantity" name="lineQuantity" value={l.quantity} onChange={(e) => set(l.key, { quantity: e.target.value })} inputMode="decimal" className={inputCls + " num"} />
                  </td>
                  <td data-label="Unit" className="py-1 pr-2">
                    <input aria-label="Unit" name="lineUnit" value={l.unit} onChange={(e) => set(l.key, { unit: e.target.value })} list="col-units" className={inputCls} />
                  </td>
                  <td data-label="Amount" className="entry-wide py-1 pr-2">
                    <AmountInput name="lineAmount" ariaLabel="Amount" value={l.amount} onChange={(v) => set(l.key, { amount: v })} placeholder="0" testId={`col-amount-${i}`} />
                  </td>
                  <td data-label="Remove" className="py-1">
                    {!last ? (
                      <button type="button" className="px-2 py-1.5 text-ink-2 hover:text-critical-ink" onClick={() => setLines((xs) => xs.filter((x) => x.key !== l.key))} aria-label={`Remove item ${i + 1}`}>
                        ×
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

      <div className="grid gap-4 rounded-lg bg-surface-2 p-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-1 text-sm">
          <div>
            {filled.length} items, total{" "}
            <strong className="text-lg text-ink num" data-testid="col-total">
              {pkr(total)}
            </strong>
          </div>
          {byCategory.size > 1 ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
              {[...byCategory].map(([name, amt]) => (
                <span key={name}>
                  {name} <span className="num">{pkr(amt)}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="sm:w-56">
          <label className="mb-1 block text-xs font-medium text-ink-2" htmlFor="slip-total">
            Total written on the slip (to check)
          </label>
          <AmountInput name="_slipTotal" id="slip-total" value={slipTotal} onChange={setSlipTotal} placeholder="optional" testId="col-slip-total" />
          {slip !== null && slipTotal.trim() ? (
            <span className={`mt-1 block text-xs font-medium ${slip === total ? "text-good-ink" : "text-critical-ink"}`} data-testid="col-slip-check">
              {slip === total ? "✓ Matches the slip" : `Off by ${pkr(Math.abs(slip - total))} (${slip > total ? "slip is higher" : "items are higher"})`}
            </span>
          ) : null}
        </div>
      </div>

      <fieldset className="rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Payment</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={editing ? "New items are" : "Status"} hint={editing ? "Existing items keep their payments." : "Udhaar items can be paid later one by one."}>
            <div className="flex overflow-hidden rounded-md border border-line" role="radiogroup">
              {(
                [
                  ["paid", "Paid"],
                  ["credit", "Udhaar"],
                ] as const
              ).map(([v, l]) => (
                <label key={v} className={`flex-1 cursor-pointer px-2 py-1.5 text-center text-sm ${status === v ? "bg-accent text-white" : "bg-surface hover:bg-surface-2"}`}>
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
      </fieldset>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label={editing ? "Add slip photos" : "Slip photo"} hint="The photo is linked to every item on the slip.">
          <ReceiptInput testId="col-receipts" />
        </Field>
        <Field label="Note">
          <textarea name="note" defaultValue={initial?.note ?? ""} rows={3} className={inputCls} placeholder="Anything worth remembering" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="col-save">
          {editing ? "Save changes" : "Save collective expense"}
        </button>
        <button type="button" className={btn} onClick={() => setLines((xs) => [...xs, blank(fallbackCat)])}>
          + Add item
        </button>
      </div>
    </ActionForm>
  );
}
