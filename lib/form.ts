import { UserError } from "./action";
import { isISODate } from "./dates";
import { parseAmount } from "./format";

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function reqStr(fd: FormData, key: string, label: string): string {
  const v = str(fd, key);
  if (!v) throw new UserError(`${label} is required.`);
  return v;
}

export function optStr(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v ? v : null;
}

export function optId(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function reqId(fd: FormData, key: string, label = "Item"): number {
  const n = optId(fd, key);
  if (!n) throw new UserError(`${label} is required.`);
  return n;
}

export function amount(fd: FormData, key: string, label: string, opts: { allowZero?: boolean } = {}): number {
  const v = parseAmount(str(fd, key));
  if (v === null) throw new UserError(`${label} must be a valid amount, for example 125000 or 1.25 lakh.`);
  if (!opts.allowZero && v <= 0) throw new UserError(`${label} must be more than zero.`);
  return v;
}

export function optAmount(fd: FormData, key: string, label: string): number | null {
  const s = str(fd, key);
  if (!s) return null;
  const v = parseAmount(s);
  if (v === null) throw new UserError(`${label} must be a valid amount.`);
  return v;
}

export function signedAmount(fd: FormData, key: string, label: string): number {
  const s = str(fd, key).replace(/,/g, "");
  const n = Number(s);
  if (!s || !Number.isFinite(n)) throw new UserError(`${label} must be a number.`);
  return Math.round(n);
}

export function optNumber(fd: FormData, key: string, label: string): number | null {
  const s = str(fd, key).replace(/,/g, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new UserError(`${label} must be a positive number.`);
  return n;
}

export function reqNumber(fd: FormData, key: string, label: string): number {
  const n = optNumber(fd, key, label);
  if (n === null) throw new UserError(`${label} is required.`);
  return n;
}

export function date(fd: FormData, key: string, label = "Date"): string {
  const v = str(fd, key);
  if (!isISODate(v)) throw new UserError(`${label} must be a valid date.`);
  return v;
}

export function optDate(fd: FormData, key: string, label = "Date"): string | null {
  const v = str(fd, key);
  if (!v) return null;
  if (!isISODate(v)) throw new UserError(`${label} must be a valid date.`);
  return v;
}

export function oneOf<T extends string>(fd: FormData, key: string, values: readonly T[], fallback: T): T {
  const v = str(fd, key) as T;
  return values.includes(v) ? v : fallback;
}

export function bool(fd: FormData, key: string): boolean {
  const v = str(fd, key);
  return v === "on" || v === "true" || v === "1";
}

export function files(fd: FormData, key: string): File[] {
  return fd.getAll(key).filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0);
}
