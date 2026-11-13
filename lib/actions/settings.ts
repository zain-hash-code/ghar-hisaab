"use server";
import { cookies } from "next/headers";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { amount, bool, optDate, optId, reqId, reqStr, str } from "../form";
import { getSettings, setSetting } from "../settings";
import { getLockHash, hashPin, isUnlocked, unlockToken, UNLOCK_COOKIE, verifyPin } from "../auth";
import { isCloud } from "../cloud";

export const saveProject = act(async (fd) => {
  const before = await prisma.project.findUniqueOrThrow({ where: { id: 1 } });
  const startDate = optDate(fd, "startDate", "Start date");
  const targetEndDate = optDate(fd, "targetEndDate", "Target completion");
  if (startDate && targetEndDate && targetEndDate < startDate) throw new UserError("Target completion cannot be before the start date.");
  const after = await prisma.project.update({
    where: { id: 1 },
    data: {
      name: reqStr(fd, "name", "Project name"),
      address: str(fd, "address"),
      plotSize: str(fd, "plotSize"),
      coveredArea: str(fd, "coveredArea"),
      startDate,
      targetEndDate,
    },
  });
  await audit("project", 1, "update", before, after);
  return { message: "Project details saved." };
});

export const saveCategory = act(async (fd) => {
  const id = optId(fd, "id");
  const data = { name: reqStr(fd, "name", "Category name"), urduName: str(fd, "urduName"), archived: bool(fd, "archived") };
  if (id) {
    const s = await getSettings();
    if (data.archived && [s.catMaterialsId, s.catLabourId, s.catContractorId].includes(id))
      throw new UserError("Materials, Labour and Contractor are used by the app and cannot be archived. You can rename them.");
    await prisma.category.update({ where: { id }, data });
    return { message: "Category saved." };
  }
  const max = await prisma.category.aggregate({ _max: { sortOrder: true } });
  await prisma.category.create({ data: { ...data, archived: false, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  return { message: `Category "${data.name}" added.` };
});

export const moveCategory = act(async (fd) => {
  const id = reqId(fd, "id");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const rows = await prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const i = rows.findIndex((r) => r.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
  await prisma.$transaction(rows.map((r, idx) => prisma.category.update({ where: { id: r.id }, data: { sortOrder: idx } })));
});

export const saveSubCategory = act(async (fd) => {
  const id = optId(fd, "id");
  const name = reqStr(fd, "name", "Sub-category name");
  const urduName = str(fd, "urduName");
  if (id) {
    await prisma.subCategory.update({ where: { id }, data: { name, urduName, archived: bool(fd, "archived") } });
    return { message: "Sub-category saved." };
  }
  const categoryId = reqId(fd, "categoryId", "Category");
  const max = await prisma.subCategory.aggregate({ _max: { sortOrder: true }, where: { categoryId } });
  await prisma.subCategory.create({ data: { categoryId, name, urduName, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  return { message: `Sub-category "${name}" added.` };
});

function lines(text: string): string[] {
  return [...new Set(text.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean))];
}

export const saveLists = act(async (fd) => {
  const units = lines(str(fd, "units"));
  const methods = lines(str(fd, "paymentMethods"));
  if (!units.length) throw new UserError("Keep at least one unit.");
  if (!methods.length) throw new UserError("Keep at least one payment method.");
  await setSetting("units", JSON.stringify(units));
  await setSetting("paymentMethods", JSON.stringify(methods));
  return { message: "Lists saved." };
});

export const savePreferences = act(async (fd) => {
  const recon = Number(str(fd, "reconReminderDays"));
  const backup = Number(str(fd, "backupReminderDays"));
  if (!Number.isInteger(recon) || recon < 1) throw new UserError("Reconciliation reminder must be a whole number of days.");
  if (!Number.isInteger(backup) || backup < 1) throw new UserError("Backup reminder must be a whole number of days.");
  await setSetting("reconReminderDays", String(recon));
  await setSetting("backupReminderDays", String(backup));
  await setSetting("defaultMistriRate", String(amount(fd, "defaultMistriRate", "Mistri rate", { allowZero: true })));
  await setSetting("defaultMazdoorRate", String(amount(fd, "defaultMazdoorRate", "Mazdoor rate", { allowZero: true })));
  if (!isCloud) {
    await setSetting("backupFolder", str(fd, "backupFolder"));
    await setSetting("autoBackupOnStart", bool(fd, "autoBackupOnStart") ? "true" : "false");
  }
  await setSetting("shortAmounts", bool(fd, "shortAmounts") ? "true" : "false");
  await setSetting("showUrdu", bool(fd, "showUrdu") ? "true" : "false");
  return { message: "Preferences saved." };
});

export const setPin = act(async (fd) => {
  if (isCloud) throw new UserError("Cloud access is managed by the deployment password.");
  const pin = str(fd, "pin");
  if (!/^\d{4,8}$/.test(pin)) throw new UserError("PIN must be 4 to 8 digits.");
  if (pin !== str(fd, "confirm")) throw new UserError("The two PINs do not match.");
  const s = await getSettings();
  if (s.pinHash && !verifyPin(str(fd, "current"), s.pinHash)) throw new UserError("Current PIN is wrong.");
  const h = hashPin(pin);
  await setSetting("pinHash", h);
  (await cookies()).set(UNLOCK_COOKIE, unlockToken(h), { httpOnly: true, sameSite: "strict", path: "/" });
  return { message: "PIN set. The app will ask for it when the browser is reopened." };
});

export const clearPin = act(async (fd) => {
  if (isCloud) throw new UserError("Cloud access cannot be disabled.");
  const s = await getSettings();
  if (s.pinHash && !verifyPin(str(fd, "current"), s.pinHash)) throw new UserError("Current PIN is wrong.");
  await setSetting("pinHash", "");
  (await cookies()).delete(UNLOCK_COOKIE);
  return { message: "PIN removed." };
});

export const unlock = act(
  async (fd) => {
    const hash = await getLockHash();
    if (!hash) return { redirect: "/" };
    if (!verifyPin(str(fd, "pin"), hash)) throw new UserError(isCloud ? "Wrong password." : "Wrong PIN.");
    (await cookies()).set(UNLOCK_COOKIE, unlockToken(hash), { httpOnly: true, secure: process.env.VERCEL === "1", sameSite: "strict", path: "/" });
    const next = str(fd, "next");
    return { redirect: next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/" };
  },
  { skipLock: true },
);

export const lockNow = act(async () => {
  (await cookies()).delete(UNLOCK_COOKIE);
  return { redirect: "/unlock" };
});

export const savePreset = act(async (fd) => {
  const name = reqStr(fd, "name", "Preset name");
  const page = reqStr(fd, "page", "Page");
  const query = str(fd, "query");
  await prisma.filterPreset.create({ data: { name, page, query } });
  return { message: `Filter "${name}" saved.` };
});

export const deletePreset = act(async (fd) => {
  await prisma.filterPreset.delete({ where: { id: reqId(fd, "id") } });
  return { message: "Filter removed." };
});

export async function checkUnlocked(): Promise<boolean> {
  return isUnlocked();
}
