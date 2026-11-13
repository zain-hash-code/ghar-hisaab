import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Prisma } from "@prisma/client";
import JSZip from "jszip";
import { prisma } from "./db";
import { TMP_DIR } from "./paths";
import { UserError } from "./action";
import { setSetting } from "./settings";
import { deleteObject, listObjects, putObject, readObject } from "./storage";

// Parents precede their children, including the nullable links on expenses.
const TABLES = ["Project", "Setting", "Stage", "Category", "SubCategory", "CategoryBudget", "BudgetRevision", "Fund", "Vendor", "Contractor", "Agreement", "Material", "ExpenseGroup", "Expense", "Payment", "Receipt", "ExpenseReceipt", "Reconciliation", "Adjustment", "LabourLog", "MaterialUsage", "MaterialCount", "FilterPreset", "AuditLog", "AgreementSchedule"];
type Row = Record<string, unknown>;
type Snapshot = Record<string, Row[]>;
type Delegate = { findMany(): Promise<Row[]>; deleteMany(): Promise<unknown>; createMany(args: { data: Row[] }): Promise<unknown> };
function table(tx: Prisma.TransactionClient, name: string): Delegate {
  return (tx as unknown as Record<string, Delegate>)[name[0].toLowerCase() + name.slice(1)];
}

export async function cloudBackupZip(reason: string): Promise<Buffer> {
  const snapshot = await prisma.$transaction(async (tx) => {
    const data: Snapshot = {};
    for (const name of TABLES) data[name] = await table(tx, name).findMany();
    return data;
  }, { isolationLevel: "RepeatableRead" as Prisma.TransactionIsolationLevel, timeout: 60_000 });
  const zip = new JSZip();
  zip.file("database.json", JSON.stringify(snapshot));
  const files = [...new Set(snapshot.Receipt.map((r) => String(r.fileName)))];
  for (const name of files) zip.file(`receipts/${name}`, await readObject(`receipts/${name}`));
  zip.file("manifest.json", JSON.stringify({ app: "ghar-hisaab", version: 2, createdAt: new Date().toISOString(), reason, receipts: files.length }));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export async function cloudCreateBackup(reason = "manual") {
  const bytes = await cloudBackupZip(reason);
  const name = `ghar-hisaab-backup-${new Date().toISOString().replace(/[-:.]/g, "")}-${crypto.randomBytes(4).toString("hex")}-${reason}.zip`;
  await putObject(`backups/${name}`, bytes, "application/zip");
  await setSetting("lastBackupAt", new Date().toISOString());
  return name;
}

export async function cloudListBackups() {
  const files = (await listObjects("backups")).filter((f) => f.name.startsWith("ghar-hisaab-backup-") && f.name.endsWith(".zip"));
  files.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  return { folder: "Cloud storage", files };
}

function normalize(name: string, rows: Row[]): Row[] {
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === name)!;
  const fields = model.fields.filter((f) => f.kind === "scalar");
  return rows.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new UserError("Invalid database backup.");
    const result: Row = {};
    for (const field of fields) {
      const value = row[field.name];
      if (value === undefined) continue;
      if (value !== null && field.type === "DateTime") {
        const date = new Date(typeof value === "bigint" ? Number(value) : value as string | number);
        if (!Number.isFinite(date.getTime())) throw new UserError("Backup contains an invalid timestamp.");
        result[field.name] = date;
      } else if (value !== null && field.type === "Boolean") result[field.name] = value === true || value === 1 || value === 1n;
      else result[field.name] = typeof value === "bigint" ? Number(value) : value;
    }
    return result;
  });
}

/** Import desktop SQLite backups as well as cloud JSON backups. */
async function readSnapshot(zip: JSZip): Promise<Snapshot> {
  let data: Snapshot;
  if (zip.file("database.json")) {
    data = JSON.parse(await zip.file("database.json")!.async("string"));
  } else if (zip.file("app.db")) {
    await fs.mkdir(TMP_DIR, { recursive: true });
    const file = path.join(TMP_DIR, `import-${crypto.randomUUID()}.db`);
    await fs.writeFile(file, await zip.file("app.db")!.async("nodebuffer"));
    let db: DatabaseSync | undefined;
    try {
      db = new DatabaseSync(file, { readOnly: true });
      const available = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name));
      data = {};
      for (const name of TABLES) {
        if (!available.has(name) && name !== "ExpenseGroup") throw new UserError(`Backup is missing ${name}.`);
        data[name] = available.has(name) ? db.prepare(`SELECT * FROM "${name}"`).all() : [];
      }
    } finally {
      db?.close();
      await fs.rm(file, { force: true });
    }
  } else throw new UserError("The backup contains no database.");
  if (!data || typeof data !== "object" || !TABLES.every((name) => Array.isArray(data[name]))) throw new UserError("The backup database is incomplete.");
  if (!data.Project.some((row) => row.id === 1)) throw new UserError("The backup has no project.");
  return Object.fromEntries(TABLES.map((name) => [name, normalize(name, data[name])]));
}

export async function cloudRestore(buf: Buffer) {
  let zip: JSZip;
  let snapshot: Snapshot;
  try {
    zip = await JSZip.loadAsync(buf, { checkCRC32: true });
    const manifest = JSON.parse(await zip.file("manifest.json")!.async("string"));
    if (manifest.app !== "ghar-hisaab" || ![1, 2].includes(manifest.version)) throw new Error("Unsupported backup.");
    snapshot = await readSnapshot(zip);
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError("That file is not a valid Ghar Hisaab backup.");
  }
  const entries = Object.values(zip.files).filter((f) => !f.dir && f.name.startsWith("receipts/"));
  const names = new Set(entries.map((f) => f.name.slice("receipts/".length)));
  if (snapshot.Receipt.some((r) => !names.has(String(r.fileName)))) throw new UserError("The backup is missing receipt files.");
  // Preserve old objects until all records have been restored successfully.
  const safetyBackup = await cloudCreateBackup("before-restore");
  const previousFiles = await prisma.receipt.findMany({ select: { fileName: true } });
  const created: string[] = [];
  try {
    const mapping = new Map<string, string>();
    for (const entry of entries) {
      const oldName = entry.name.slice("receipts/".length);
      if (oldName !== path.basename(oldName)) throw new UserError("Invalid receipt filename in backup.");
      const newName = `${crypto.randomUUID()}${path.extname(oldName)}`;
      const key = `receipts/${newName}`;
      const mime = snapshot.Receipt.find((r) => r.fileName === oldName)?.mimeType;
      await putObject(key, await entry.async("nodebuffer"), typeof mime === "string" ? mime : "application/octet-stream");
      created.push(key);
      mapping.set(oldName, newName);
    }
    snapshot.Receipt = snapshot.Receipt.map((r) => ({ ...r, fileName: mapping.get(String(r.fileName)) }));
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`LOCK TABLE ${TABLES.map((name) => `"${name}"`).join(", ")} IN ACCESS EXCLUSIVE MODE`);
      for (const name of [...TABLES].reverse()) await table(tx, name).deleteMany();
      for (const name of TABLES) {
        const rows = snapshot[name];
        for (let offset = 0; offset < rows.length; offset += 100) await table(tx, name).createMany({ data: rows.slice(offset, offset + 100) });
        const model = Prisma.dmmf.datamodel.models.find((m) => m.name === name)!;
        if (model.fields.some((f) => f.name === "id" && f.isId && f.hasDefaultValue && (f.default as { name?: string } | undefined)?.name === "autoincrement")) {
          await tx.$queryRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${name}"', 'id'), COALESCE((SELECT MAX(id) FROM "${name}"), 1), EXISTS(SELECT 1 FROM "${name}"))`);
        }
      }
    }, { timeout: 120_000 });
  } catch (error) {
    await Promise.allSettled(created.map(deleteObject));
    throw error;
  }
  // The safety ZIP retains the previous files; only remove their live copies
  // after the database transaction commits successfully.
  await Promise.allSettled(previousFiles.map((r) => deleteObject(`receipts/${r.fileName}`)));
  await setSetting("lastBackupAt", new Date().toISOString());
  return { safetyBackup, tables: TABLES.length, receipts: entries.length };
}
