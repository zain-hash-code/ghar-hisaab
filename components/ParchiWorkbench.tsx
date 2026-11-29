"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ActionForm } from "./ActionForm";
import { AmountInput } from "./inputs";
import type { ExpenseFormLookups } from "./ExpenseForm";
import { CheckIcon, ImageIcon, PlusIcon, ReceiptListIcon, SearchIcon, ZapIcon } from "./icons";
import { btn, btnGhost, btnPrimary, Field, inputCls } from "./ui";
import { saveExpense } from "@/lib/actions/expenses";
import { linkReceipt } from "@/lib/actions/receipts";

export type WorkbenchReceipt = {
  id: number;
  originalName: string;
  mimeType: string;
  note: string | null;
  uploadedAtLabel: string;
};

export type WorkbenchExpense = {
  id: number;
  date: string;
  dateLabel: string;
  description: string;
  amount: number;
  amountLabel: string;
};

function ZoomOutIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5M8 11h6" />
    </svg>
  );
}

function ZoomInIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
    </svg>
  );
}

function RotateCwIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export function ParchiWorkbench({
  receipts,
  recentExpenses,
  lookups,
  defaultDate,
  defaultStageId,
}: {
  receipts: WorkbenchReceipt[];
  recentExpenses: WorkbenchExpense[];
  lookups: ExpenseFormLookups;
  defaultDate: string;
  defaultStageId?: number | null;
}) {
  const [activeId, setActiveId] = useState<number>(() => receipts[0]?.id ?? 0);
  const [mode, setMode] = useState<"quick" | "link">("quick");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Quick Log state
  const [date, setDate] = useState(defaultDate);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>(String(lookups.catMaterialsId || lookups.categories[0]?.id || ""));
  const [subCategoryId, setSubCategoryId] = useState("");
  const [stageId, setStageId] = useState<string>(defaultStageId ? String(defaultStageId) : "");
  const [paidBy, setPaidBy] = useState("brother");
  const [status, setStatus] = useState<"paid" | "partial" | "credit">("paid");
  const [paidAmount, setPaidAmount] = useState("");
  const [method, setMethod] = useState(lookups.methods[0] ?? "Cash");
  const [note, setNote] = useState("");

  // Link to Existing state
  const [expenseQuery, setExpenseQuery] = useState("");
  const [selectedExpenseId, setSelectedExpenseId] = useState("");

  const activeIndex = Math.max(
    0,
    receipts.findIndex((r) => r.id === activeId),
  );
  const active = receipts[activeIndex] ?? receipts[0];

  const selectedCategory = useMemo(() => lookups.categories.find((c) => String(c.id) === categoryId), [lookups.categories, categoryId]);
  const subs = selectedCategory?.subs ?? [];

  const filteredExpenses = useMemo(() => {
    const q = expenseQuery.trim().toLowerCase();
    if (!q) return recentExpenses;
    return recentExpenses.filter(
      (e) =>
        e.description.toLowerCase().includes(q) ||
        e.dateLabel.toLowerCase().includes(q) ||
        e.date.includes(q) ||
        e.amountLabel.toLowerCase().includes(q) ||
        String(e.amount).includes(q),
    );
  }, [recentExpenses, expenseQuery]);

  if (!active) return null;

  const isImage = active.mimeType.startsWith("image/");

  const selectReceipt = (id: number) => {
    setActiveId(id);
    setZoom(1);
    setRotation(0);
  };

  return (
    <section className="card mb-6 min-w-0 overflow-hidden rounded-xl border border-line bg-surface shadow-xs" data-testid="parchi-workbench">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/40 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-ink">
              <ImageIcon size={16} className="text-accent-ink" />
              Parchi Split Workbench
            </h2>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-ink">{receipts.length} pending</span>
          </div>
          <p className="mt-0.5 text-xs text-ink-2">Inspect a receipt on the left, then log a new expense or link it to an existing one.</p>
        </div>
        {receipts.length > 1 ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className={btnGhost + " border border-line bg-surface text-xs"}
              disabled={activeIndex <= 0}
              onClick={() => selectReceipt(receipts[activeIndex - 1].id)}
            >
              Prev
            </button>
            <span className="px-2 text-xs font-semibold text-ink-2 num">
              {activeIndex + 1} / {receipts.length}
            </span>
            <button
              type="button"
              className={btnGhost + " border border-line bg-surface text-xs"}
              disabled={activeIndex >= receipts.length - 1}
              onClick={() => selectReceipt(receipts[activeIndex + 1].id)}
            >
              Next
            </button>
          </div>
        ) : null}
      </header>

      <div className="grid divide-y divide-line lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        {/* Left pane: Active receipt viewer + thumbnail selector */}
        <div className="flex min-w-0 flex-col bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-ink" title={active.originalName}>
                {active.originalName}
              </div>
              <div className="truncate text-xs text-muted">
                Added {active.uploadedAtLabel}
                {active.note ? ` · ${active.note}` : ""}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {isImage ? (
                <>
                  <button
                    type="button"
                    className={btnGhost + " border border-line px-2 py-1 text-xs"}
                    aria-label="Zoom out"
                    title="Zoom out"
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  >
                    <ZoomOutIcon />
                  </button>
                  <span className="px-1 text-xs font-medium text-ink-2 num">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    className={btnGhost + " border border-line px-2 py-1 text-xs"}
                    aria-label="Zoom in"
                    title="Zoom in"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  >
                    <ZoomInIcon />
                  </button>
                  <button
                    type="button"
                    className={btnGhost + " border border-line px-2 py-1 text-xs"}
                    onClick={() => {
                      setZoom(1);
                      setRotation(0);
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    className={btnGhost + " border border-line px-2 py-1 text-xs"}
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                  >
                    <RotateCwIcon />
                    Rotate 90°
                  </button>
                </>
              ) : null}
              <a
                href={`/api/receipts/${active.id}`}
                target="_blank"
                rel="noreferrer"
                className={btnGhost + " border border-line px-2 py-1 text-xs"}
              >
                <ExternalLinkIcon />
                Open full
              </a>
            </div>
          </div>

          <div className="flex h-[270px] w-full max-w-full overflow-auto bg-surface-2/60 p-4 sm:h-[360px] lg:h-[430px]">
            {isImage ? (
              <div className="m-auto flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/receipts/${active.id}`}
                  alt={active.originalName}
                  className="max-h-[230px] max-w-full rounded-lg border border-line bg-surface object-contain shadow-sm sm:max-h-[320px] lg:max-h-[390px]"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: "center center",
                    transition: "transform 150ms ease",
                  }}
                />
              </div>
            ) : (
              <div className="m-auto flex max-w-xs flex-col items-center gap-3 rounded-xl border border-line bg-surface p-6 text-center shadow-xs">
                <ReceiptListIcon size={36} className="text-accent-ink" />
                <div>
                  <div className="font-semibold text-ink">{active.originalName}</div>
                  <div className="text-xs text-muted">PDF document</div>
                </div>
                <a href={`/api/receipts/${active.id}`} target="_blank" rel="noreferrer" className={btnPrimary}>
                  <ExternalLinkIcon />
                  Open PDF
                </a>
              </div>
            )}
          </div>

          {receipts.length > 0 ? (
            <div className="border-t border-line bg-surface-2/30 px-3 py-2.5">
              <div className="flex gap-2 overflow-x-auto pb-1" role="listbox" aria-label="Inbox receipts">
                {receipts.map((r) => {
                  const selected = r.id === active.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => selectReceipt(r.id)}
                      className={`flex shrink-0 items-center gap-2 rounded-lg border p-1.5 text-left transition-colors cursor-pointer ${
                        selected ? "border-accent bg-accent-soft/50 ring-1 ring-accent" : "border-line bg-surface hover:bg-surface-2"
                      }`}
                    >
                      {r.mimeType.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/receipts/${r.id}`} alt="" className="h-10 w-10 shrink-0 rounded border border-line object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-line bg-surface-2 text-muted">
                          <ReceiptListIcon size={18} />
                        </span>
                      )}
                      <span className="max-w-[110px] truncate text-xs font-medium text-ink">{r.originalName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right pane: Quick Log & Link vs Link to Existing Expense */}
        <div className="flex min-w-0 flex-col p-4">
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-surface-2/60 p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "quick"}
              onClick={() => setMode("quick")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
                mode === "quick" ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink"
              }`}
            >
              <ZapIcon size={14} />
              Quick Log & Link
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "link"}
              onClick={() => setMode("link")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
                mode === "link" ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink"
              }`}
            >
              <LinkIcon />
              Link to Existing Expense
            </button>
          </div>

          {mode === "quick" ? (
            <ActionForm
              action={saveExpense}
              reset={false}
              className="space-y-3"
              onDone={(r) => {
                if (!r.redirect) {
                  setDescription("");
                  setAmount("");
                  setPaidAmount("");
                  setNote("");
                  setStatus("paid");
                }
              }}
            >
              <input type="hidden" name="receiptId" value={active.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Date">
                  <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputCls} />
                </Field>
                <Field label="Total amount">
                  <AmountInput name="amount" value={amount} onChange={setAmount} required placeholder="e.g. 3000 or 50k" />
                </Field>
              </div>

              <Field label="Description">
                <input
                  name="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  placeholder="What was bought on this parchi?"
                  className={inputCls}
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Category">
                  <select
                    name="categoryId"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSubCategoryId("");
                    }}
                    required
                    className={inputCls}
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
                  <select name="subCategoryId" value={subCategoryId} onChange={(e) => setSubCategoryId(e.target.value)} className={inputCls} disabled={!subs.length}>
                    <option value="">{subs.length ? "Optional..." : "None"}</option>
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
                  <select name="stageId" value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputCls}>
                    <option value="">No stage</option>
                    {lookups.stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Paid by">
                  <select name="paidBy" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputCls}>
                    <option value="brother">Brother (from cash given)</option>
                    <option value="owner">Me directly</option>
                  </select>
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Status" className="sm:col-span-2">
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
                          status === v ? "bg-accent text-white" : "bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
                        }`}
                      >
                        <input type="radio" name="paymentStatus" value={v} checked={status === v} onChange={() => setStatus(v)} className="sr-only" />
                        {l}
                      </label>
                    ))}
                  </div>
                </Field>
                {status === "partial" ? (
                  <Field label="Amount paid now">
                    <AmountInput name="paidAmount" value={paidAmount} onChange={setPaidAmount} required />
                  </Field>
                ) : null}
                {status !== "credit" ? (
                  <Field label="Method">
                    <select name="method" value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                      {lookups.methods.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </Field>
                ) : null}
              </div>

              <Field label="Note (optional)">
                <input name="note" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder="Vendor name, slip #, or detail" />
              </Field>

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <button type="submit" name="intent" value="new" className={btnPrimary}>
                  <PlusIcon size={15} />
                  Save & Next Parchi
                </button>
                <button type="submit" name="intent" value="save" className={btn}>
                  Save & Open
                </button>
                <Link href={`/expenses/new?receipt=${active.id}`} className={btnGhost + " ml-auto"}>
                  Open full form
                </Link>
              </div>
            </ActionForm>
          ) : (
            <div className="space-y-3">
              <Field label="Filter recent expenses">
                <div className="relative">
                  <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={expenseQuery}
                    onChange={(e) => setExpenseQuery(e.target.value)}
                    placeholder="Type item, date or amount..."
                    aria-label="Filter recent expenses"
                    className={inputCls + " pl-9"}
                  />
                </div>
              </Field>

              <ActionForm action={linkReceipt} reset={false} className="space-y-3" onDone={() => setSelectedExpenseId("")}>
                <input type="hidden" name="receiptId" value={active.id} />
                <Field label={`Matching expenses (${filteredExpenses.length})`}>
                  <select name="expenseId" value={selectedExpenseId} onChange={(e) => setSelectedExpenseId(e.target.value)} required className={inputCls}>
                    <option value="" disabled>
                      {filteredExpenses.length ? "Select an expense..." : "No matching expenses"}
                    </option>
                    {filteredExpenses.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.dateLabel}, {e.description}, {e.amountLabel}
                      </option>
                    ))}
                  </select>
                </Field>

                {filteredExpenses.length ? (
                  <div className="max-h-52 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface-2/25">
                    {filteredExpenses.slice(0, 30).map((e) => {
                      const picked = selectedExpenseId === String(e.id);
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedExpenseId(String(e.id))}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                            picked ? "bg-accent-soft/60 text-accent-ink" : "hover:bg-surface-2"
                          }`}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-ink">{e.description}</span>
                            <span className="block text-xs text-muted">{e.dateLabel}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 font-semibold text-ink num">
                            {picked ? <CheckIcon size={14} className="text-accent-ink" /> : null}
                            {e.amountLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">No expenses match your search.</p>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <button type="submit" className={btnPrimary} disabled={!selectedExpenseId}>
                    <LinkIcon />
                    Link receipt
                  </button>
                  <Link href={`/expenses/new?receipt=${active.id}`} className={btnGhost + " ml-auto"}>
                    Open full form
                  </Link>
                </div>
              </ActionForm>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
