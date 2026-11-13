import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { cloudEnv, isCloud } from "./cloud";

export const UNLOCK_COOKIE = "gh_unlock";

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const h = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${h}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, h] = stored.split(":");
  if (!salt || !h) return false;
  const test = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(h, "hex");
  return expected.length === test.length && crypto.timingSafeEqual(test, expected);
}

export function unlockToken(stored: string): string {
  return crypto.createHmac("sha256", stored).update("unlocked").digest("hex");
}

export async function getLockHash(): Promise<string> {
  if (isCloud) return cloudEnv("APP_PASSWORD_HASH");
  const row = await prisma.setting.findUnique({ where: { key: "pinHash" } });
  return row?.value ?? "";
}

export async function isPinEnabled(): Promise<boolean> {
  return (await getLockHash()) !== "";
}

export async function isUnlocked(): Promise<boolean> {
  const stored = await getLockHash();
  if (!stored) return true;
  const c = (await cookies()).get(UNLOCK_COOKIE)?.value;
  return c === unlockToken(stored);
}

export async function requireUnlocked(): Promise<void> {
  if (!(await isUnlocked())) throw new Error("The app is locked. Enter your PIN first.");
}
