"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { AmountInput } from "./inputs";
import { AlertIcon, CheckIcon, PlusIcon } from "./icons";
import { btn, btnPrimary, Field, inputCls } from "./ui";
import { createReconciliation } from "@/lib/actions/recon";
import { parseAmount, pkr } from "@/lib/format";
import { REASON_LABELS } from "@/lib/view";

type Balance = {
  given: number;
  brotherPaid: number;
  adjustments: number;
  expected: number;
};

function StepBadge({ n, done }: { n: number; done?: boolean }) {
  return (
    <span
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
        done ? "bg-good/15 text-good-ink" : "bg-accent-soft text-accent-ink"
      }`}
    >
      {done ? <CheckIcon size={13} /> : n}
    </span>
  );
}

export function ReconcilePanel({ balance, defaultDate }: { balance: Balance; defaultDate: string }) {
  const [date, setDate] = useState(defaultDate);
  const [reported, setReported] = useState("");
  const [note, setNote] = useState("");
  const [adjustNow, setAdjustNow] = useState(false);
  const [reason, setReason] = useState("unrecorded_expense");
  const [adjNote, setAdjNote] = useState("");

  const parsedReported = parseAmount(reported);
  const gap = parsedReported === null ? null : balance.expected - parsedReported;

  return (
    <ActionForm
      action={createReconciliation}
      reset={false}
      className="space-y-4"
      testId="recon-form"
      onDone={() => {
        setReported("");
        setNote("");
        setAdjustNow(false);
        setReason("unrecorded_expense");
        setAdjNote("");
      }}
    >
      {/* Step 1: Formula summary */}
      <div className="rounded-xl border border-line bg-surface-2/40 p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-2">
          <StepBadge n={1} done />
          <span>Expected Cash Formula</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
            <div className="text-[11px] font-medium text-muted">Given</div>
            <div className="text-sm font-bold text-ink num">{pkr(balance.given)}</div>
          </div>
          <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
            <div className="text-[11px] font-medium text-muted">− Brother spent</div>
            <div className="text-sm font-bold text-ink num">{pkr(balance.brotherPaid)}</div>
          </div>
          <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
            <div className="text-[11px] font-medium text-muted">− Adjustments</div>
            <div className="text-sm font-bold text-ink num">{pkr(balance.adjustments)}</div>
          </div>
          <div className="rounded-lg border border-accent/30 bg-accent-soft/45 px-2.5 py-2">
            <div className="text-[11px] font-semibold text-accent-ink">= Expected cash</div>
            <div className="text-sm font-extrabold text-accent-ink num">{pkr(balance.expected)}</div>
          </div>
        </div>
      </div>

      {/* Step 2: Date, Reported Cash & Live Gap Preview */}
      <div className="space-y-3 rounded-xl border border-line bg-surface p-3.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-2">
          <StepBadge n={2} done={gap !== null} />
          <span>Enter Cash Reported</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date of check">
            <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputCls} />
          </Field>
          <Field label="Cash he reports in hand">
            <AmountInput name="reported" value={reported} onChange={setReported} required testId="recon-reported" />
          </Field>
        </div>
        <Field label="Note">
          <input name="note" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder="e.g. Counted on phone call" />
        </Field>

        {/* Live gap preview */}
        {gap === null ? (
          <div className="rounded-lg border border-dashed border-line bg-surface-2/35 px-3 py-2 text-xs text-muted">
            Type the cash count your brother has in hand to preview the difference immediately.
          </div>
        ) : gap === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-good/30 bg-good/10 px-3 py-2.5 text-sm font-semibold text-good-ink" role="status">
            <CheckIcon size={16} />
            <span>Matches exactly!</span>
          </div>
        ) : gap > 0 ? (
          <div className="rounded-lg border border-critical/30 bg-critical/10 px-3 py-2.5 text-sm text-critical-ink" role="status">
            <div className="flex items-center gap-2 font-bold">
              <AlertIcon size={16} />
              <span>Short by {pkr(gap)}</span>
            </div>
            <p className="mt-0.5 text-xs">He holds {pkr(gap)} less than expected. Choose how to handle it in Step 3.</p>
          </div>
        ) : (
          <div className="rounded-lg border border-warning/35 bg-warning/15 px-3 py-2.5 text-sm text-warning-ink" role="status">
            <div className="flex items-center gap-2 font-bold">
              <AlertIcon size={16} />
              <span>Extra {pkr(Math.abs(gap))}</span>
            </div>
            <p className="mt-0.5 text-xs">He holds {pkr(Math.abs(gap))} more than expected. Check missed handovers or adjust below.</p>
          </div>
        )}
      </div>

      {/* Step 3: Resolve gap */}
      {gap === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-good/25 bg-good/5 px-3.5 py-2.5 text-xs font-medium text-good-ink">
          <StepBadge n={3} done />
          <span>No gap to explain — ready to save reconciliation.</span>
        </div>
      ) : (
        <fieldset className={`space-y-3 rounded-xl border p-3.5 transition-colors ${gap !== null ? "border-warning/45 bg-surface" : "border-line bg-surface-2/20"}`}>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-2">
            <StepBadge n={3} done={adjustNow} />
            <span>{gap !== null ? "Resolve the difference" : "If there is a gap"}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/40 p-2.5">
            <div className="min-w-0 text-xs text-ink-2">
              <span className="font-semibold text-ink">Did he pay for something not logged yet?</span> Add it directly as an expense so budgets and reports stay accurate.
            </div>
            <Link href="/expenses/new" className={btn + " shrink-0"}>
              <PlusIcon size={14} />
              Log a missed expense
            </Link>
          </div>

          <div className="rounded-lg border border-line bg-surface p-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input type="checkbox" name="adjustNow" checked={adjustNow} onChange={(e) => setAdjustNow(e.target.checked)} data-testid="recon-adjust" />
              <span>Or record this gap as an adjustment now</span>
            </label>
            <div className={`mt-3 grid gap-3 sm:grid-cols-2 ${adjustNow ? "" : "opacity-80"}`}>
              <Field label="Reason">
                <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} data-testid="recon-reason">
                  {Object.entries(REASON_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Explanation">
                <input
                  name="adjNote"
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  className={inputCls}
                  placeholder="Required when reason is Other"
                  data-testid="recon-adj-note"
                />
              </Field>
            </div>
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={btnPrimary} data-testid="recon-save">
          Save reconciliation
        </button>
      </div>
    </ActionForm>
  );
}
