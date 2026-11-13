// Guesses the category of an item from words people write on slips, in English,
// Roman Urdu or Urdu script. Matching is by the names of categories and
// sub-categories, so renamed or new ones are picked up too.

export type SuggestTarget = { categoryId: number; subCategoryId: number | null; words: string[] };

/** Common slip words, keyed by the English name of a default category or sub-category. */
export const SLIP_WORDS: Record<string, string[]> = {
  Bricks: ["brick", "eent", "eint", "int", "اینٹ", "اینٹیں"],
  Sand: ["sand", "rait", "ret", "reet", "ریت", "ریتی"],
  Cement: ["cement", "simint", "سیمنٹ"],
  "Sariya (steel)": ["sariya", "sarya", "saria", "steel", "سریا", "سریہ"],
  Crush: ["crush", "bajri", "bajree", "gravel", "بجری", "روڑی"],
  Wood: ["wood", "lakri", "لکڑی"],
  Paint: ["paint", "rang", "رنگ"],
  Labour: ["labour", "labor", "mazdoori", "mazduri", "mistri", "mazdoor", "مزدوری", "مستری", "مزدور"],
  Transport: ["transport", "karaya", "kiraya", "fare", "rent", "کرایہ", "کرایا", "بھاڑا"],
  Miscellaneous: ["misc", "chai", "chaye", "tea", "food", "khana", "چائے", "کھانا"],
};

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Word list for a category or sub-category: its names plus known slip words. */
export function wordsFor(name: string, urduName?: string | null): string[] {
  const own = [name, urduName ?? ""].map(norm).filter(Boolean);
  return [...new Set([...own, ...(SLIP_WORDS[name] ?? []).map(norm)])];
}

/**
 * Returns the best target for a description. The word named last wins, because it
 * is the main noun in both Urdu and English ("اینٹ کی مزدوری", "brick labour" are
 * labour). Ties go to sub-categories, then to longer words. Very short words only
 * match whole words, so "int" does not match "paint".
 */
export function suggestCategory(description: string, targets: SuggestTarget[]): SuggestTarget | null {
  const d = norm(description);
  if (!d) return null;
  const tokens = new Set(d.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  let best: { t: SuggestTarget; score: number[] } | null = null;
  const better = (a: number[], b: number[]) => {
    const i = a.findIndex((x, j) => x !== b[j]);
    return i >= 0 && a[i] > b[i];
  };
  for (const t of targets) {
    for (const w of t.words) {
      const hit = w.length <= 3 ? tokens.has(w) : d.includes(w);
      if (!hit) continue;
      const score = [d.lastIndexOf(w) + w.length, t.subCategoryId ? 1 : 0, w.length];
      if (!best || better(score, best.score)) best = { t, score };
    }
  }
  return best?.t ?? null;
}
