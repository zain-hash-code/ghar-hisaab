import { prisma } from "./db";
import { DEFAULT_BACKUP_DIR } from "./paths";

export const SETTING_DEFAULTS: Record<string, string> = {
  paymentMethods: JSON.stringify(["Cash", "JazzCash", "Easypaisa", "Bank Transfer", "Other"]),
  units: JSON.stringify(["bag", "piece", "kg", "ton", "ft", "sq ft", "cft", "truck", "trolley", "day", "litre", "set", "lot"]),
  reconReminderDays: "14",
  backupReminderDays: "7",
  backupFolder: "",
  lastBackupAt: "",
  autoBackupOnStart: "false",
  defaultMistriRate: "2500",
  defaultMazdoorRate: "1500",
  shortAmounts: "true",
  showUrdu: "true",
  pinHash: "",
  catMaterialsId: "0",
  catLabourId: "0",
  catContractorId: "0",
};

export type AppSettings = {
  paymentMethods: string[];
  units: string[];
  reconReminderDays: number;
  backupReminderDays: number;
  backupFolder: string;
  lastBackupAt: string;
  autoBackupOnStart: boolean;
  defaultMistriRate: number;
  defaultMazdoorRate: number;
  shortAmounts: boolean;
  showUrdu: boolean;
  pinHash: string;
  catMaterialsId: number;
  catLabourId: number;
  catContractorId: number;
};

function parseList(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export async function getRawSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  const out: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export async function getSettings(): Promise<AppSettings> {
  const r = await getRawSettings();
  return {
    paymentMethods: parseList(r.paymentMethods),
    units: parseList(r.units),
    reconReminderDays: Number(r.reconReminderDays) || 14,
    backupReminderDays: Number(r.backupReminderDays) || 7,
    backupFolder: r.backupFolder || DEFAULT_BACKUP_DIR,
    lastBackupAt: r.lastBackupAt,
    autoBackupOnStart: r.autoBackupOnStart === "true",
    defaultMistriRate: Number(r.defaultMistriRate) || 0,
    defaultMazdoorRate: Number(r.defaultMazdoorRate) || 0,
    shortAmounts: r.shortAmounts === "true",
    showUrdu: r.showUrdu === "true",
    pinHash: r.pinHash,
    catMaterialsId: Number(r.catMaterialsId) || 0,
    catLabourId: Number(r.catLabourId) || 0,
    catContractorId: Number(r.catContractorId) || 0,
  };
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
