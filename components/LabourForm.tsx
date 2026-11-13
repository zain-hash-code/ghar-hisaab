"use client";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { btn, btnPrimary, Field, inputCls } from "./ui";
import { saveLabourLog } from "@/lib/actions/labour";
import { pkr } from "@/lib/format";

type Line = { role: string; count: string; days: string; rate: string };

export function LabourForm({
  stages,
  methods,
  defaults,
  initial,
  today,
}: {
  stages: { id: number; name: string }[];
  methods: string[];
  defaults: { mistri: number; mazdoor: number };
  today: string;
  initial?: { id: number; dateFrom: string; dateTo: string; stageId: number | null; note: string; paidBy: string; lines: { role: string; count: number; days: number; rate: number }[] };
}) {
  const fresh = (): Line[] => [
    { role: "Mistri", count: "", days: "1", rate: String(defaults.mistri) },
    { role: "Mazdoor", count: "", days: "1", rate: String(defaults.mazdoor) },
  ];
  const [lines, setLines] = useState<Line[]>(initial ? initial.lines.map((l) => ({ role: l.role, count: String(l.count), days: String(l.days), rate: String(l.rate) })) : fresh());
  const [key, setKey] = useState(0);
  const total = lines.reduce((a, l) => a + (Number(l.count) || 0) * (Number(l.days) || 0) * (Number(l.rate.replace(/,/g, "")) || 0), 0);
  const manDays = lines.reduce((a, l) => a + (Number(l.count) || 0) * (Number(l.days) || 0), 0);
  const set = (i: number, k: keyof Line, v: string) => setLines((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  return (
    <ActionForm
      key={key}
      action={saveLabourLog}
      reset={!initial}
      cancelHref="/labour"
      testId="labour-form"
      className="space-y-4"
      onDone={() => {
        if (!initial) {
          setLines(fresh());
          setKey((k) => k + 1);
        }
      }}
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From date">
          <input type="date" name="dateFrom" defaultValue={initial?.dateFrom ?? today} required className={inputCls} data-testid="lab-from" />
        </Field>
        <Field label="To date" hint="Leave as is for a single day.">
          <input type="date" name="dateTo" defaultValue={initial?.dateTo ?? today} className={inputCls} data-testid="lab-to" />
        </Field>
        <Field label="Stage">
          <select name="stageId" defaultValue={initial?.stageId ?? ""} className={inputCls} data-testid="lab-stage">
            <option value="">No stage</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paid by">
          <select name="paidBy" defaultValue={initial?.paidBy ?? "brother"} className={inputCls}>
            <option value="brother">Brother</option>
            <option value="owner">Me directly</option>
          </select>
        </Field>
      </div>

      <div className="overflow-x-auto">
        <table className="mobile-entry-table w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted">
              <th className="py-1 pr-2">Role</th>
              <th className="py-1 pr-2">People</th>
              <th className="py-1 pr-2">Days</th>
              <th className="py-1 pr-2">Daily rate</th>
              <th className="py-1 pr-2 text-right">Line total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td data-label="Role" className="entry-wide py-1 pr-2">
                  <input aria-label="Role" name="role" value={l.role} onChange={(e) => set(i, "role", e.target.value)} className={inputCls} list="roles" data-testid={`lab-role-${i}`} />
                </td>
                <td data-label="People" className="py-1 pr-2">
                  <input aria-label="People" name="count" value={l.count} onChange={(e) => set(i, "count", e.target.value)} inputMode="numeric" className={inputCls + " num"} placeholder="0" data-testid={`lab-count-${i}`} />
                </td>
                <td data-label="Days" className="py-1 pr-2">
                  <input aria-label="Days" name="days" value={l.days} onChange={(e) => set(i, "days", e.target.value)} inputMode="decimal" className={inputCls + " num"} data-testid={`lab-days-${i}`} />
                </td>
                <td data-label="Daily rate" className="py-1 pr-2">
                  <input aria-label="Daily rate" name="rate" value={l.rate} onChange={(e) => set(i, "rate", e.target.value)} inputMode="numeric" className={inputCls + " num"} data-testid={`lab-rate-${i}`} />
                </td>
                <td data-label="Line total" className="num py-1 pr-2 text-right">{pkr((Number(l.count) || 0) * (Number(l.days) || 0) * (Number(l.rate.replace(/,/g, "")) || 0))}</td>
                <td data-label="Remove" className="py-1">
                  {lines.length > 1 ? (
                    <button type="button" className="px-2 text-ink-2 hover:text-critical-ink" onClick={() => setLines((xs) => xs.filter((_, j) => j !== i))} aria-label="Remove line">
                      ×
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="roles">
          <option value="Mistri" />
          <option value="Mazdoor" />
          <option value="Electrician" />
          <option value="Plumber" />
          <option value="Carpenter" />
          <option value="Painter" />
          <option value="Steel fixer" />
        </datalist>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} onClick={() => setLines((xs) => [...xs, { role: "", count: "", days: "1", rate: "" }])}>
          + Add line
        </button>
        <span className="text-ink-2">
          {manDays} man-days, total <strong className="text-ink num" data-testid="lab-total">{pkr(total)}</strong>
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!initial ? (
          <Field label="Payment">
            <select name="paymentStatus" defaultValue="paid" className={inputCls}>
              <option value="paid">Paid now</option>
              <option value="credit">Not paid yet (udhaar)</option>
            </select>
          </Field>
        ) : null}
        {!initial ? (
          <Field label="Method">
            <select name="method" className={inputCls}>
              {methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="Note" className="sm:col-span-2">
          <input name="note" defaultValue={initial?.note ?? ""} className={inputCls} />
        </Field>
      </div>
      <button type="submit" className={btnPrimary} data-testid="lab-save">
        {initial ? "Save changes" : "Save labour log"}
      </button>
    </ActionForm>
  );
}
