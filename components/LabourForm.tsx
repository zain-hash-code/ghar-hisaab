"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { PlusIcon, XIcon } from "./icons";
import { Badge, btn, btnPrimary, Field, inputCls } from "./ui";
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
      className="space-y-5"
      onDone={() => {
        if (!initial) {
          setLines(fresh());
          setKey((k) => k + 1);
        }
      }}
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      {/* Header card */}
      <section className="space-y-4 rounded-xl border border-line bg-surface-2/25 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Work dates & stage</h2>
          <Badge tone="info">{manDays} man-days</Badge>
        </div>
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
      </section>

      {/* Worker rows table / stacked mobile cards */}
      <div className="overflow-x-auto md:rounded-xl md:border md:border-line md:bg-surface">
        <table className="mobile-entry-table w-full text-sm md:min-w-[600px]">
          <thead className="border-b border-line bg-surface-2/50">
            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-muted">
              <th className="px-3 py-2.5">Role</th>
              <th className="w-24 px-2 py-2.5">People</th>
              <th className="w-24 px-2 py-2.5">Days</th>
              <th className="w-32 px-2 py-2.5">Daily rate</th>
              <th className="w-32 px-2 py-2.5 text-right">Line total</th>
              <th className="w-10 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="md:divide-y md:divide-line/60">
            {lines.map((l, i) => {
              const lineTotal = (Number(l.count) || 0) * (Number(l.days) || 0) * (Number(l.rate.replace(/,/g, "")) || 0);
              return (
                <tr key={i} className="align-middle transition-colors hover:bg-surface-2/35">
                  <td data-label="Role" className="entry-wide md:px-3 md:py-2">
                    <input aria-label="Role" name="role" value={l.role} onChange={(e) => set(i, "role", e.target.value)} className={inputCls + " font-medium"} list="roles" data-testid={`lab-role-${i}`} />
                  </td>
                  <td data-label="People" className="md:px-2 md:py-2">
                    <input aria-label="People" name="count" value={l.count} onChange={(e) => set(i, "count", e.target.value)} inputMode="numeric" className={inputCls + " num"} placeholder="0" data-testid={`lab-count-${i}`} />
                  </td>
                  <td data-label="Days" className="md:px-2 md:py-2">
                    <input aria-label="Days" name="days" value={l.days} onChange={(e) => set(i, "days", e.target.value)} inputMode="decimal" className={inputCls + " num"} data-testid={`lab-days-${i}`} />
                  </td>
                  <td data-label="Daily rate" className="md:px-2 md:py-2">
                    <input aria-label="Daily rate" name="rate" value={l.rate} onChange={(e) => set(i, "rate", e.target.value)} inputMode="numeric" className={inputCls + " num"} data-testid={`lab-rate-${i}`} />
                  </td>
                  <td data-label="Line total" className="font-semibold text-ink num md:px-2 md:py-2 md:text-right">
                    {pkr(lineTotal)}
                  </td>
                  <td data-label="Remove" className="md:px-2 md:py-2">
                    {lines.length > 1 ? (
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-critical/10 hover:text-critical-ink"
                        onClick={() => setLines((xs) => xs.filter((_, j) => j !== i))}
                        aria-label="Remove line"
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

      {/* Live summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/50 p-3.5">
        <button type="button" className={btn} onClick={() => setLines((xs) => [...xs, { role: "", count: "", days: "1", rate: "" }])}>
          <PlusIcon size={15} /> Add line
        </button>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-ink-2">
          <span>{manDays} man-days, total</span>
          <strong className="text-xl font-extrabold text-ink num" data-testid="lab-total">
            {pkr(total)}
          </strong>
        </div>
      </div>

      {/* Payment & note */}
      <section className="rounded-xl border border-line bg-surface-2/25 p-4">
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
          <Field label="Note" className={initial ? "sm:col-span-2 lg:col-span-4" : "sm:col-span-2"}>
            <input name="note" defaultValue={initial?.note ?? ""} className={inputCls} placeholder="Work completed, site notes..." />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
        <button type="submit" className={btnPrimary} data-testid="lab-save">
          {initial ? "Save changes" : "Save labour log"}
        </button>
        {initial ? (
          <Link href="/labour" className="inline-flex items-center px-2 py-1 text-sm font-medium text-ink-2 hover:text-ink hover:underline sm:ml-auto">
            Cancel (Esc)
          </Link>
        ) : null}
      </div>
    </ActionForm>
  );
}
