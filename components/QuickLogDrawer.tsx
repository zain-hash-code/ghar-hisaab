"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ActionForm } from "./ActionForm";
import type { ExpenseFormLookups } from "./ExpenseForm";
import { PlusIcon, UsersIcon, WalletIcon, XIcon, ZapIcon } from "./icons";
import { AmountInput, ReceiptInput } from "./inputs";
import { btn, btnPrimary, Field, inputCls } from "./ui";
import { saveExpense } from "@/lib/actions/expenses";
import { saveFund } from "@/lib/actions/funds";
import { saveLabourLog } from "@/lib/actions/labour";
import { parseAmount, pkr } from "@/lib/format";

export type QuickLogTab = "expense" | "fund" | "labour";

type LabourLineRow = { role: string; count: string; days: string; rate: string };

export function QuickLogDrawer({
  open,
  onClose,
  lookups,
  defaults,
  defaultStageId,
  today,
  initialTab = "expense",
}: {
  open: boolean;
  onClose: () => void;
  lookups: ExpenseFormLookups;
  defaults: { mistri: number; mazdoor: number };
  defaultStageId: number | null;
  today: string;
  initialTab?: QuickLogTab;
}) {
  const [tab, setTab] = useState<QuickLogTab>(initialTab);
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSessionKey((k) => k + 1);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tabs: { id: QuickLogTab; label: string; icon: React.ReactNode }[] = [
    { id: "expense", label: "Expense", icon: <ZapIcon size={14} /> },
    { id: "fund", label: "Give cash", icon: <WalletIcon size={14} /> },
    { id: "labour", label: "Labour", icon: <UsersIcon size={14} /> },
  ];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
      data-testid="quick-log-drawer"
    >
      <div className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
              <ZapIcon size={16} />
            </span>
            <div>
              <h2 id="quick-log-title" className="text-base font-bold tracking-tight text-ink">
                Quick Log
              </h2>
              <p className="text-xs text-muted">Record right here without leaving this page</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            data-testid="quick-log-close"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink md:h-9 md:w-9 cursor-pointer"
          >
            <XIcon size={18} />
          </button>
        </div>

        <div className="border-b border-line bg-surface-2/40 px-4 py-2 sm:px-5">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface p-1" role="tablist" aria-label="Entry type">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  data-testid={`quick-tab-${t.id}`}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? "bg-accent text-white shadow-xs" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === "expense" ? (
            <QuickExpenseForm
              key={`exp-${sessionKey}`}
              lookups={lookups}
              defaultStageId={defaultStageId}
              today={today}
              onClose={onClose}
            />
          ) : null}
          {tab === "fund" ? (
            <QuickFundForm
              key={`fund-${sessionKey}`}
              methods={lookups.methods}
              today={today}
              onClose={onClose}
            />
          ) : null}
          {tab === "labour" ? (
            <QuickLabourForm
              key={`lab-${sessionKey}`}
              stages={lookups.stages}
              methods={lookups.methods}
              defaults={defaults}
              defaultStageId={defaultStageId}
              today={today}
              onClose={onClose}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function QuickExpenseForm({
  lookups,
  defaultStageId,
  today,
  onClose,
}: {
  lookups: ExpenseFormLookups;
  defaultStageId: number | null;
  today: string;
  onClose: () => void;
}) {
  const [date, setDate] = useState(today);
  const [categoryId, setCategoryId] = useState<string>(String(lookups.catMaterialsId || lookups.categories[0]?.id || ""));
  const [subId, setSubId] = useState<string>("");
  const [stageId, setStageId] = useState<string>(defaultStageId ? String(defaultStageId) : "");
  const [vendorId, setVendorId] = useState<string>("");
  const [materialId, setMaterialId] = useState<string>("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [status, setStatus] = useState<"paid" | "partial" | "credit">("paid");
  const [paidBy, setPaidBy] = useState("brother");
  const [method, setMethod] = useState(lookups.methods[0] ?? "Cash");
  const [showQtyVendor, setShowQtyVendor] = useState(false);
  const [showReceiptNote, setShowReceiptNote] = useState(false);

  const category = lookups.categories.find((c) => String(c.id) === categoryId);
  const subs = category?.subs ?? [];
  const isMaterial = Number(categoryId) === lookups.catMaterialsId;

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
    } else {
      setMaterialId("");
    }
  };

  const total = parseAmount(amount);
  const selectedMaterial = useMemo(() => lookups.materials.find((m) => String(m.id) === materialId), [lookups.materials, materialId]);

  return (
    <ActionForm
      action={saveExpense}
      reset={false}
      testId="quick-expense-form"
      className="space-y-4"
      onDone={() => {
        onClose();
      }}
    >
      <input type="hidden" name="intent" value="new" />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date">
          <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputCls} data-testid="quick-exp-date" />
        </Field>
        <Field label="Amount" hint={computed !== null && amountTouched && total !== computed ? `Qty × price = ${pkr(computed)}` : undefined}>
          <AmountInput
            name="amount"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setAmountTouched(v.trim() !== "");
            }}
            required
            testId="quick-exp-amount"
          />
        </Field>
      </div>

      <Field label="Description">
        <input name="description" required autoFocus placeholder="e.g. Cement, Maple Leaf" className={inputCls} data-testid="quick-exp-description" />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">
          <select
            name="categoryId"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubId("");
              setMaterialId("");
            }}
            required
            className={inputCls}
            data-testid="quick-exp-category"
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
          <select name="subCategoryId" value={subId} onChange={(e) => pickSub(e.target.value)} className={inputCls} disabled={!subs.length} data-testid="quick-exp-sub">
            <option value="">{subs.length ? "Choose..." : "None"}</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Stage">
          <select name="stageId" value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputCls} data-testid="quick-exp-stage">
            <option value="">No stage</option>
            {lookups.stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paid by">
          <select name="paidBy" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputCls} data-testid="quick-exp-paid-by">
            <option value="brother">Brother (from cash given)</option>
            <option value="owner">Me directly</option>
          </select>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Status">
          <div className="flex overflow-hidden rounded-lg border border-line" role="radiogroup">
            {(
              [
                ["paid", "Paid"],
                ["partial", "Partial"],
                ["credit", "Udhaar"],
              ] as const
            ).map(([v, l]) => (
              <label
                key={v}
                className={`flex flex-1 cursor-pointer items-center justify-center px-2 py-2 text-center text-sm font-medium transition-colors ${
                  status === v ? "bg-accent text-white" : "bg-surface text-ink-2 hover:bg-surface-2"
                }`}
              >
                <input
                  type="radio"
                  name="paymentStatus"
                  value={v}
                  checked={status === v}
                  onChange={() => setStatus(v)}
                  className="sr-only"
                  data-testid={`quick-exp-status-${v}`}
                />
                {l}
              </label>
            ))}
          </div>
        </Field>
        {status !== "credit" ? (
          <Field label="Method">
            <select name="method" value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls} data-testid="quick-exp-method">
              {lookups.methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Due date (optional)">
            <input type="date" name="dueDate" className={inputCls} data-testid="quick-exp-due-date" />
          </Field>
        )}
      </div>

      {status === "partial" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount paid now">
            <AmountInput name="paidAmount" required testId="quick-exp-paid-amount" />
          </Field>
          <Field label="Due date (optional)">
            <input type="date" name="dueDate" className={inputCls} data-testid="quick-exp-due-date" />
          </Field>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => setShowQtyVendor((v) => !v)}
          aria-expanded={showQtyVendor}
          data-testid="quick-exp-toggle-qty"
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            showQtyVendor ? "border-accent/40 bg-accent-soft/60 text-accent-ink" : "border-line bg-surface-2/60 text-ink-2 hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {showQtyVendor ? "− Qty & Vendor" : "+ Qty & Vendor"}
        </button>
        <button
          type="button"
          onClick={() => setShowReceiptNote((v) => !v)}
          aria-expanded={showReceiptNote}
          data-testid="quick-exp-toggle-receipt"
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            showReceiptNote ? "border-accent/40 bg-accent-soft/60 text-accent-ink" : "border-line bg-surface-2/60 text-ink-2 hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {showReceiptNote ? "− Receipt & Note" : "+ Receipt & Note"}
        </button>
      </div>

      {showQtyVendor ? (
        <div className="space-y-3 rounded-xl border border-line bg-surface-2/35 p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Quantity" hint={selectedMaterial ? `${selectedMaterial.name} (${selectedMaterial.unit})` : undefined}>
              <input name="quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" className={inputCls + " num"} placeholder="e.g. 500" data-testid="quick-exp-quantity" />
            </Field>
            <Field label="Unit">
              <input name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} list="quick-unit-list" className={inputCls} placeholder="bag, piece..." data-testid="quick-exp-unit" />
              <datalist id="quick-unit-list">
                {lookups.units.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </Field>
            <Field label="Unit price">
              <AmountInput name="unitPrice" value={unitPrice} onChange={setUnitPrice} placeholder="e.g. 1250" testId="quick-exp-unit-price" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Vendor">
              <select name="vendorId" value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputCls} data-testid="quick-exp-vendor">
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
                <input name="newVendor" required className={inputCls} placeholder="Shop or person" data-testid="quick-exp-new-vendor" />
              </Field>
            ) : isMaterial || materialId ? (
              <Field label="Track in stock as">
                <select name="materialId" value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={inputCls} data-testid="quick-exp-material">
                  <option value="">Not tracked</option>
                  {lookups.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <input type="hidden" name="materialId" value="" />
            )}
          </div>
          {vendorId === "new" ? (
            isMaterial || materialId ? (
              <Field label="Track in stock as">
                <select name="materialId" value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={inputCls} data-testid="quick-exp-material">
                  <option value="">Not tracked</option>
                  {lookups.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <input type="hidden" name="materialId" value="" />
            )
          ) : null}
        </div>
      ) : (
        <input type="hidden" name="materialId" value={materialId} />
      )}

      {showReceiptNote ? (
        <div className="space-y-3 rounded-xl border border-line bg-surface-2/35 p-3">
          <Field label="Receipt photos">
            <ReceiptInput testId="quick-exp-receipts" />
          </Field>
          <Field label="Note">
            <textarea name="note" rows={2} className={inputCls} placeholder="Anything worth remembering" data-testid="quick-exp-note" />
          </Field>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="quick-exp-save">
          Save expense
        </button>
        <button type="button" onClick={onClose} className={btn}>
          Cancel
        </button>
        <Link href="/expenses/new" onClick={onClose} className="ml-auto text-xs font-medium text-accent-ink hover:underline">
          Full form
        </Link>
      </div>
    </ActionForm>
  );
}

function QuickFundForm({
  methods,
  today,
  onClose,
}: {
  methods: string[];
  today: string;
  onClose: () => void;
}) {
  return (
    <ActionForm
      action={saveFund}
      reset={false}
      testId="quick-fund-form"
      className="space-y-4"
      onDone={() => {
        onClose();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date">
          <input type="date" name="date" defaultValue={today} required className={inputCls} data-testid="quick-fund-date" />
        </Field>
        <Field label="Method">
          <select name="method" className={inputCls} data-testid="quick-fund-method">
            {methods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Amount">
        <AmountInput name="amount" required testId="quick-fund-amount" />
      </Field>

      <Field label="Note (optional)">
        <input name="note" className={inputCls} placeholder="e.g. For cement and bricks" data-testid="quick-fund-note" />
      </Field>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="quick-fund-save">
          Save handover
        </button>
        <button type="button" onClick={onClose} className={btn}>
          Cancel
        </button>
        <Link href="/funds" onClick={onClose} className="ml-auto text-xs font-medium text-accent-ink hover:underline">
          All funds
        </Link>
      </div>
    </ActionForm>
  );
}

function QuickLabourForm({
  stages,
  methods,
  defaults,
  defaultStageId,
  today,
  onClose,
}: {
  stages: { id: number; name: string }[];
  methods: string[];
  defaults: { mistri: number; mazdoor: number };
  defaultStageId: number | null;
  today: string;
  onClose: () => void;
}) {
  const [lines, setLines] = useState<LabourLineRow[]>([
    { role: "Mistri", count: "", days: "1", rate: String(defaults.mistri) },
    { role: "Mazdoor", count: "", days: "1", rate: String(defaults.mazdoor) },
  ]);
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "credit">("paid");

  const setLine = (i: number, k: keyof LabourLineRow, v: string) => {
    setLines((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  };

  const total = lines.reduce((a, l) => a + (Number(l.count) || 0) * (Number(l.days) || 0) * (Number(l.rate.replace(/,/g, "")) || 0), 0);
  const manDays = lines.reduce((a, l) => a + (Number(l.count) || 0) * (Number(l.days) || 0), 0);

  return (
    <ActionForm
      action={saveLabourLog}
      reset={false}
      testId="quick-labour-form"
      className="space-y-4"
      onDone={() => {
        onClose();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From date">
          <input type="date" name="dateFrom" defaultValue={today} required className={inputCls} data-testid="quick-lab-from" />
        </Field>
        <Field label="To date" hint="Same date for a single day.">
          <input type="date" name="dateTo" defaultValue={today} className={inputCls} data-testid="quick-lab-to" />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Stage">
          <select name="stageId" defaultValue={defaultStageId ? String(defaultStageId) : ""} className={inputCls} data-testid="quick-lab-stage">
            <option value="">No stage</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paid by">
          <select name="paidBy" defaultValue="brother" className={inputCls} data-testid="quick-lab-paid-by">
            <option value="brother">Brother</option>
            <option value="owner">Me directly</option>
          </select>
        </Field>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-2">Workers</span>
          <span className="text-xs text-ink-2">
            {manDays} man-days · <strong className="text-ink num" data-testid="quick-lab-total">{pkr(total)}</strong>
          </span>
        </div>

        {lines.map((l, i) => {
          const lineTotal = (Number(l.count) || 0) * (Number(l.days) || 0) * (Number(l.rate.replace(/,/g, "")) || 0);
          return (
            <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-2/35 p-2.5">
              <div className="col-span-2 flex items-center gap-2">
                <input
                  aria-label="Role"
                  name="role"
                  value={l.role}
                  onChange={(e) => setLine(i, "role", e.target.value)}
                  list="quick-lab-roles"
                  placeholder="Role (e.g. Mistri)"
                  className={inputCls}
                  data-testid={`quick-lab-role-${i}`}
                />
                {lines.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setLines((xs) => xs.filter((_, j) => j !== i))}
                    aria-label="Remove line"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 hover:text-critical-ink md:h-10 md:w-10 cursor-pointer"
                  >
                    <XIcon size={15} />
                  </button>
                ) : null}
              </div>
              <Field label="People">
                <input
                  aria-label="People"
                  name="count"
                  value={l.count}
                  onChange={(e) => setLine(i, "count", e.target.value)}
                  inputMode="numeric"
                  placeholder="0"
                  className={inputCls + " num"}
                  data-testid={`quick-lab-count-${i}`}
                />
              </Field>
              <Field label="Days">
                <input
                  aria-label="Days"
                  name="days"
                  value={l.days}
                  onChange={(e) => setLine(i, "days", e.target.value)}
                  inputMode="decimal"
                  className={inputCls + " num"}
                  data-testid={`quick-lab-days-${i}`}
                />
              </Field>
              <Field label="Daily rate">
                <input
                  aria-label="Daily rate"
                  name="rate"
                  value={l.rate}
                  onChange={(e) => setLine(i, "rate", e.target.value)}
                  inputMode="numeric"
                  className={inputCls + " num"}
                  data-testid={`quick-lab-rate-${i}`}
                />
              </Field>
              <div className="flex flex-col justify-end pb-1 text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Line total</span>
                <span className="text-sm font-bold text-ink num">{pkr(lineTotal)}</span>
              </div>
            </div>
          );
        })}

        <datalist id="quick-lab-roles">
          <option value="Mistri" />
          <option value="Mazdoor" />
          <option value="Electrician" />
          <option value="Plumber" />
          <option value="Carpenter" />
          <option value="Painter" />
          <option value="Steel fixer" />
        </datalist>

        <button
          type="button"
          onClick={() => setLines((xs) => [...xs, { role: "", count: "", days: "1", rate: "" }])}
          className={btn + " w-full"}
        >
          <PlusIcon size={14} /> Add worker line
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Payment">
          <select
            name="paymentStatus"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as "paid" | "credit")}
            className={inputCls}
            data-testid="quick-lab-status"
          >
            <option value="paid">Paid now</option>
            <option value="credit">Not paid yet (udhaar)</option>
          </select>
        </Field>
        {paymentStatus === "paid" ? (
          <Field label="Method">
            <select name="method" className={inputCls} data-testid="quick-lab-method">
              {methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      <Field label="Note (optional)">
        <input name="note" className={inputCls} placeholder="Work details or contractor note" data-testid="quick-lab-note" />
      </Field>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="quick-lab-save">
          Save labour log
        </button>
        <button type="button" onClick={onClose} className={btn}>
          Cancel
        </button>
        <Link href="/labour" onClick={onClose} className="ml-auto text-xs font-medium text-accent-ink hover:underline">
          All labour
        </Link>
      </div>
    </ActionForm>
  );
}
