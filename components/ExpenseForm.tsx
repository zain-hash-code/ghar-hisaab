"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ActionForm } from "./ActionForm";
import { AmountInput, ReceiptInput } from "./inputs";
import { btn, btnPrimary, Field, inputCls } from "./ui";
import { saveExpense } from "@/lib/actions/expenses";
import { parseAmount, pkr } from "@/lib/format";

type Opt = { id: number; name: string };
export type ExpenseFormLookups = {
  categories: (Opt & { subs: (Opt & { materialId: number | null })[] })[];
  stages: Opt[];
  vendors: Opt[];
  agreements: Opt[];
  materials: (Opt & { unit: string })[];
  units: string[];
  methods: string[];
  catMaterialsId: number;
  catContractorId: number;
};

export type ExpenseInitial = {
  id?: number;
  date: string;
  categoryId?: number | null;
  subCategoryId?: number | null;
  stageId?: number | null;
  vendorId?: number | null;
  agreementId?: number | null;
  materialId?: number | null;
  description?: string;
  note?: string;
  quantity?: number | null;
  unit?: string | null;
  unitPrice?: number | null;
  amount?: number | null;
  paidBy?: string;
  dueDate?: string | null;
};

const SESSION_DATE = "gh:lastExpenseDate";

export function ExpenseForm({
  lookups,
  initial,
  receipt,
  defaultStageId,
}: {
  lookups: ExpenseFormLookups;
  initial: ExpenseInitial;
  receipt?: { id: number; url: string; name: string } | null;
  defaultStageId?: number | null;
}) {
  const editing = !!initial.id;
  const [seed, setSeed] = useState<ExpenseInitial>(initial);
  const [formKey, setFormKey] = useState(0);
  const [savedCount, setSavedCount] = useState(0);

  // Batch entry: reuse the last date entered in this browser session.
  useEffect(() => {
    if (editing || initial.description) return;
    try {
      const d = sessionStorage.getItem(SESSION_DATE);
      if (d) {
        setSeed((s) => ({ ...s, date: d }));
        setFormKey((k) => k + 1);
      }
    } catch {
      /* ignore */
    }
  }, [editing, initial.description]);

  return (
    <Inner
      key={formKey}
      lookups={lookups}
      initial={{ ...seed, stageId: seed.stageId ?? defaultStageId ?? null }}
      editing={editing}
      receipt={savedCount === 0 ? receipt : null}
      savedCount={savedCount}
      onSavedNew={(keep) => {
        try {
          sessionStorage.setItem(SESSION_DATE, keep.date);
        } catch {
          /* ignore */
        }
        setSeed(keep);
        setSavedCount((c) => c + 1);
        setFormKey((k) => k + 1);
      }}
      onSaved={(d) => {
        try {
          sessionStorage.setItem(SESSION_DATE, d);
        } catch {
          /* ignore */
        }
      }}
    />
  );
}

function Inner({
  lookups,
  initial,
  editing,
  receipt,
  savedCount,
  onSavedNew,
  onSaved,
}: {
  lookups: ExpenseFormLookups;
  initial: ExpenseInitial;
  editing: boolean;
  receipt?: { id: number; url: string; name: string } | null;
  savedCount: number;
  onSavedNew: (keep: ExpenseInitial) => void;
  onSaved: (date: string) => void;
}) {
  const [date, setDate] = useState(initial.date);
  const [categoryId, setCategoryId] = useState<string>(initial.categoryId ? String(initial.categoryId) : String(lookups.catMaterialsId || ""));
  const [subId, setSubId] = useState<string>(initial.subCategoryId ? String(initial.subCategoryId) : "");
  const [stageId, setStageId] = useState<string>(initial.stageId ? String(initial.stageId) : "");
  const [vendorId, setVendorId] = useState<string>(initial.vendorId ? String(initial.vendorId) : "");
  const [materialId, setMaterialId] = useState<string>(initial.materialId ? String(initial.materialId) : "");
  const [agreementId, setAgreementId] = useState<string>(initial.agreementId ? String(initial.agreementId) : "");
  const [quantity, setQuantity] = useState(initial.quantity != null ? String(initial.quantity) : "");
  const [unit, setUnit] = useState(initial.unit ?? "");
  const [unitPrice, setUnitPrice] = useState(initial.unitPrice != null ? String(initial.unitPrice) : "");
  const [amount, setAmount] = useState(initial.amount != null ? String(initial.amount) : "");
  const [amountTouched, setAmountTouched] = useState(editing || initial.amount != null);
  const [status, setStatus] = useState<"paid" | "partial" | "credit">("paid");
  const [paidBy, setPaidBy] = useState(initial.paidBy ?? "brother");
  const [method, setMethod] = useState(lookups.methods[0] ?? "Cash");

  const category = lookups.categories.find((c) => String(c.id) === categoryId);
  const subs = category?.subs ?? [];
  const isMaterial = Number(categoryId) === lookups.catMaterialsId;

  // Auto-calculate amount from quantity x unit price until the amount is typed by hand.
  const q = Number(quantity.replace(/,/g, ""));
  const up = parseAmount(unitPrice);
  const computed = quantity && up !== null && Number.isFinite(q) ? Math.round(q * up) : null;
  useEffect(() => {
    if (!amountTouched && computed !== null) setAmount(String(computed));
  }, [computed, amountTouched]);

  const pickSub = (v: string) => {
    setSubId(v);
    const sub = subs.find((s) => String(s.id) === v);
    if (sub?.materialId) {
      setMaterialId(String(sub.materialId));
      const m = lookups.materials.find((x) => x.id === sub.materialId);
      if (m && !unit) setUnit(m.unit);
    } else if (!editing) {
      setMaterialId("");
    }
  };

  const total = parseAmount(amount);
  const selectedMaterial = useMemo(() => lookups.materials.find((m) => String(m.id) === materialId), [lookups.materials, materialId]);

  return (
    <ActionForm
      action={saveExpense}
      reset={false}
      cancelHref={editing ? `/expenses/${initial.id}` : "/expenses"}
      testId="expense-form"
      className="space-y-5"
      onDone={(r) => {
        onSaved(date);
        if (!r.redirect) {
          onSavedNew({ date, categoryId: Number(categoryId) || null, stageId: Number(stageId) || null, paidBy });
        }
      }}
    >
      {editing ? <input type="hidden" name="id" value={initial.id} /> : null}
      {receipt ? <input type="hidden" name="receiptId" value={receipt.id} /> : null}
      {savedCount > 0 ? (
        <p className="rounded-md bg-good/10 px-3 py-2 text-sm text-good-ink" role="status">
          ✓ {savedCount} saved this session. Date, category, stage and paid-by are kept for the next entry.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Date">
          <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputCls} data-testid="exp-date" autoFocus={!editing} />
        </Field>
        <Field label="Category">
          <select
            name="categoryId"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubId("");
              if (!editing) setMaterialId("");
            }}
            required
            className={inputCls}
            data-testid="exp-category"
          >
            <option value="">Choose...</option>
            {lookups.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sub-category">
          <select name="subCategoryId" value={subId} onChange={(e) => pickSub(e.target.value)} className={inputCls} disabled={!subs.length} data-testid="exp-sub">
            <option value="">{subs.length ? "Choose..." : "None"}</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Stage">
          <select name="stageId" value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputCls} data-testid="exp-stage">
            <option value="">No stage</option>
            {lookups.stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Description" className="sm:col-span-2">
          <input name="description" defaultValue={initial.description ?? ""} required placeholder="e.g. Cement, Maple Leaf" className={inputCls} data-testid="exp-description" />
        </Field>
        <Field label="Vendor">
          <select name="vendorId" value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputCls} data-testid="exp-vendor">
            <option value="">No vendor</option>
            <option value="new">+ New vendor...</option>
            {lookups.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </Field>
        {vendorId === "new" ? (
          <Field label="New vendor name">
            <input name="newVendor" required className={inputCls} placeholder="Shop or person" data-testid="exp-new-vendor" />
          </Field>
        ) : (
          <Field label="Contractor agreement">
            <select name="agreementId" value={agreementId} onChange={(e) => setAgreementId(e.target.value)} className={inputCls}>
              <option value="">None</option>
              {lookups.agreements.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {vendorId === "new" ? <input type="hidden" name="agreementId" value={agreementId} /> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Quantity" hint={selectedMaterial ? `Counts towards ${selectedMaterial.name} stock (${selectedMaterial.unit})` : undefined}>
          <input name="quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" className={inputCls + " num"} placeholder="e.g. 500" data-testid="exp-quantity" />
        </Field>
        <Field label="Unit">
          <input name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} list="unit-list" className={inputCls} placeholder="bag, piece, truck..." data-testid="exp-unit" />
          <datalist id="unit-list">
            {lookups.units.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </Field>
        <Field label="Unit price">
          <AmountInput name="unitPrice" value={unitPrice} onChange={setUnitPrice} placeholder="e.g. 1250" testId="exp-unit-price" />
        </Field>
        <Field label="Total amount" hint={computed !== null && amountTouched && total !== computed ? `Quantity x price = ${pkr(computed)}` : undefined}>
          <AmountInput
            name="amount"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setAmountTouched(v.trim() !== "");
            }}
            required
            testId="exp-amount"
          />
        </Field>
      </div>

      {isMaterial || materialId ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Track in stock as">
            <select name="materialId" value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={inputCls} data-testid="exp-material">
              <option value="">Not tracked</option>
              {lookups.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </Field>
        </div>
      ) : (
        <input type="hidden" name="materialId" value="" />
      )}

      <fieldset className="rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Payment</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {!editing ? (
            <Field label="Status">
              <div className="flex overflow-hidden rounded-md border border-line" role="radiogroup">
                {(
                  [
                    ["paid", "Paid"],
                    ["partial", "Partial"],
                    ["credit", "Udhaar"],
                  ] as const
                ).map(([v, l]) => (
                  <label key={v} className={`flex-1 cursor-pointer px-2 py-1.5 text-center text-sm ${status === v ? "bg-accent text-white" : "bg-surface hover:bg-surface-2"}`}>
                    <input type="radio" name="paymentStatus" value={v} checked={status === v} onChange={() => setStatus(v)} className="sr-only" data-testid={`exp-status-${v}`} />
                    {l}
                  </label>
                ))}
              </div>
            </Field>
          ) : null}
          {!editing && status === "partial" ? (
            <Field label="Amount paid now">
              <AmountInput name="paidAmount" required testId="exp-paid-amount" />
            </Field>
          ) : null}
          <Field label="Paid by" hint="Only brother-paid amounts reduce the cash he holds.">
            <select name="paidBy" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputCls} data-testid="exp-paid-by">
              <option value="brother">Brother (from cash given)</option>
              <option value="owner">Me directly</option>
            </select>
          </Field>
          {!editing && status !== "credit" ? (
            <Field label="Method">
              <select name="method" value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                {lookups.methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
          ) : null}
          {editing || status !== "paid" ? (
            <Field label="Due date (optional)">
              <input type="date" name="dueDate" defaultValue={initial.dueDate ?? ""} className={inputCls} />
            </Field>
          ) : null}
        </div>
        {editing ? <p className="mt-3 text-xs text-muted">Payments for this expense are managed on its detail page.</p> : null}
      </fieldset>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Receipt photos">
          {receipt ? (
            <div className="mb-2 flex items-center gap-2 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={receipt.url} alt="" className="h-14 w-14 rounded border border-line object-cover" />
              <span>From inbox: {receipt.name}</span>
            </div>
          ) : null}
          <ReceiptInput testId="exp-receipts" />
        </Field>
        <Field label="Note">
          <textarea name="note" defaultValue={initial.note ?? ""} rows={3} className={inputCls} placeholder="Anything worth remembering" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="submit" name="intent" value="save" className={btnPrimary} data-testid="exp-save">
          Save
        </button>
        {!editing ? (
          <button type="submit" name="intent" value="new" className={btn} data-testid="exp-save-new">
            Save and New
          </button>
        ) : null}
        {!editing ? (
          <Link href="/expenses/new?from=last" className={btn}>
            Duplicate last entry
          </Link>
        ) : null}
        <Link href={editing ? `/expenses/${initial.id}` : "/expenses"} className="ml-auto text-ink-2 hover:underline">
          Cancel (Esc)
        </Link>
      </div>
    </ActionForm>
  );
}
