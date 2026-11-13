const intFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const qtyFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Pakistani grouping: Rs 1,25,000 */
export function pkr(n: number | null | undefined): string {
  const v = Math.round(n ?? 0);
  return (v < 0 ? "-Rs " : "Rs ") + intFmt.format(Math.abs(v));
}

/** Lakh / crore short form: Rs 12.5 Lakh, Rs 1.25 Cr */
export function shortPkr(n: number | null | undefined): string {
  const v = Math.round(n ?? 0);
  const a = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  const trim = (x: number) => String(Number(x.toFixed(2)));
  if (a >= 10_000_000) return `${sign}Rs ${trim(a / 10_000_000)} Cr`;
  if (a >= 100_000) return `${sign}Rs ${trim(a / 100_000)} Lakh`;
  return pkr(v);
}

export function money(n: number | null | undefined, short = false): string {
  return short ? shortPkr(n) : pkr(n);
}

/** Compact axis label for charts. */
export function axisPkr(n: number): string {
  const a = Math.abs(n);
  if (a >= 10_000_000) return `${Number((n / 10_000_000).toFixed(1))}Cr`;
  if (a >= 100_000) return `${Number((n / 100_000).toFixed(1))}L`;
  if (a >= 1000) return `${Number((n / 1000).toFixed(0))}k`;
  return String(n);
}

export function qty(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  return qtyFmt.format(n);
}

export function pct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

/**
 * Parses amounts typed the way people say them:
 * "125000", "1,25,000", "12.5 lakh", "12.5L", "50k", "1.2 crore", "1.2cr".
 * Returns null when the text is not a valid non-negative amount.
 */
export function parseAmount(input: string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  let s = String(input).trim().toLowerCase().replace(/,/g, "").replace(/^rs\.?\s*/, "");
  if (!s) return null;
  let mult = 1;
  const m = s.match(/^([0-9]*\.?[0-9]+)\s*(k|thousand|l|lac|lakh|lakhs|cr|crore|crores)?$/);
  if (!m) return null;
  const unit = m[2];
  if (unit === "k" || unit === "thousand") mult = 1000;
  else if (unit && unit.startsWith("l")) mult = 100_000;
  else if (unit && unit.startsWith("cr")) mult = 10_000_000;
  s = m[1];
  const v = Number(s) * mult;
  if (!Number.isFinite(v) || v < 0) return null;
  return Math.round(v);
}
