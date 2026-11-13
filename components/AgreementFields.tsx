"use client";
import { useState } from "react";
import { Field, inputCls } from "./ui";
import { AmountInput } from "./inputs";
import { pkr } from "@/lib/format";

type Initial = {
  scope?: string;
  stageId?: number | null;
  pricingType?: string;
  rate?: number;
  estimatedQuantity?: number;
  agreedTotal?: number;
  startDate?: string | null;
  expectedEndDate?: string | null;
  percentComplete?: number;
  note?: string;
};

/** Agreement inputs with live calculation of the agreed total from rate x quantity. */
export function AgreementFields({ stages, initial = {} }: { stages: { id: number; name: string }[]; initial?: Initial }) {
  const [pricing, setPricing] = useState(initial.pricingType ?? "lump_sum");
  const [rate, setRate] = useState(initial.rate ? String(initial.rate) : "");
  const [q, setQ] = useState(initial.estimatedQuantity ? String(initial.estimatedQuantity) : "");
  const [total, setTotal] = useState(initial.agreedTotal ? String(initial.agreedTotal) : "");
  const computed = Math.round((Number(rate.replace(/,/g, "")) || 0) * (Number(q.replace(/,/g, "")) || 0));
  const unitWord = pricing === "per_sqft" ? "sq ft" : pricing === "per_day" ? "days" : "units";
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Scope of work" className="sm:col-span-2">
        <input name="scope" defaultValue={initial.scope ?? ""} required className={inputCls} placeholder="e.g. Grey structure labour, ground floor" data-testid="ag-scope" />
      </Field>
      <Field label="Stage">
        <select name="stageId" defaultValue={initial.stageId ?? ""} className={inputCls} data-testid="ag-stage">
          <option value="">No stage</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Pricing">
        <select name="pricingType" value={pricing} onChange={(e) => setPricing(e.target.value)} className={inputCls} data-testid="ag-pricing">
          <option value="lump_sum">Lump sum</option>
          <option value="per_sqft">Per sq ft</option>
          <option value="per_day">Per day</option>
          <option value="per_unit">Per unit</option>
        </select>
      </Field>
      {pricing !== "lump_sum" ? (
        <>
          <Field label="Rate (Rs)">
            <input name="rate" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="numeric" className={inputCls + " num"} data-testid="ag-rate" />
          </Field>
          <Field label={`Estimated ${unitWord}`}>
            <input name="estimatedQuantity" value={q} onChange={(e) => setQ(e.target.value)} inputMode="decimal" className={inputCls + " num"} data-testid="ag-qty" />
          </Field>
        </>
      ) : null}
      <Field label="Agreed total" hint={pricing !== "lump_sum" && computed ? `Rate x quantity = ${pkr(computed)}. Leave empty to use it.` : undefined}>
        <AmountInput name="agreedTotal" value={total} onChange={setTotal} placeholder={pricing !== "lump_sum" && computed ? String(computed) : "e.g. 15 lakh"} testId="ag-total" />
      </Field>
      <Field label="Start date">
        <input type="date" name="startDate" defaultValue={initial.startDate ?? ""} className={inputCls} />
      </Field>
      <Field label="Expected end date">
        <input type="date" name="expectedEndDate" defaultValue={initial.expectedEndDate ?? ""} className={inputCls} />
      </Field>
      <Field label="Percent complete">
        <input name="percentComplete" type="number" min={0} max={100} defaultValue={initial.percentComplete ?? 0} className={inputCls} />
      </Field>
      <Field label="Note" className="sm:col-span-2">
        <input name="note" defaultValue={initial.note ?? ""} className={inputCls} />
      </Field>
    </div>
  );
}
