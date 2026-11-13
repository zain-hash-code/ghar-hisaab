import type { ExpenseFormLookups } from "@/components/ExpenseForm";
import { label, type Lookups } from "./queries";
import { wordsFor, type SuggestTarget } from "./suggest";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function sp1(sp: Record<string, string | string[] | undefined>, k: string): string | undefined {
  const v = sp[k];
  return typeof v === "string" && v ? v : undefined;
}

export function expenseFormLookups(l: Lookups): ExpenseFormLookups {
  const u = l.settings.showUrdu;
  const matBySub = new Map(l.materials.filter((m) => m.subCategoryId).map((m) => [m.subCategoryId!, m.id]));
  return {
    categories: l.categories.map((c) => ({
      id: c.id,
      name: label(c, u),
      subs: c.subCategories.map((s) => ({ id: s.id, name: label(s, u), materialId: matBySub.get(s.id) ?? null })),
    })),
    stages: l.stages.map((s) => ({ id: s.id, name: label(s, u) })),
    vendors: l.vendors.map((v) => ({ id: v.id, name: v.name })),
    agreements: l.agreements.map((a) => ({ id: a.id, name: `${a.contractor.name}: ${a.scope}` })),
    materials: l.materials.filter((m) => m.tracked).map((m) => ({ id: m.id, name: m.name, unit: m.unit })),
    units: l.settings.units,
    methods: l.settings.paymentMethods,
    catMaterialsId: l.settings.catMaterialsId,
    catContractorId: l.settings.catContractorId,
  };
}

/** Category guesses for collective expense items, from active categories and sub-categories. */
export function suggestTargets(l: Lookups): SuggestTarget[] {
  return l.categories.flatMap((c) => [
    { categoryId: c.id, subCategoryId: null, words: wordsFor(c.name, c.urduName) },
    ...c.subCategories.map((s) => ({ categoryId: c.id, subCategoryId: s.id, words: wordsFor(s.name, s.urduName) })),
  ]);
}

export function qs(params: Record<string, string | number | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}

export const REASON_LABELS: Record<string, string> = {
  unrecorded_expense: "Unrecorded expense",
  counting_error: "Counting error",
  returned_money: "Money returned",
  other: "Other",
};

export const TRADE_LABELS: Record<string, string> = {
  mason: "Mason (raj mistri)",
  electrician: "Electrician",
  plumber: "Plumber",
  carpenter: "Carpenter",
  painter: "Painter",
  tile: "Tile fixer",
  general: "General thekedar",
  other: "Other",
};

export const PRICING_LABELS: Record<string, string> = {
  lump_sum: "Lump sum",
  per_sqft: "Per sq ft",
  per_day: "Per day",
  per_unit: "Per unit",
};
