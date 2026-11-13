// Backup: consistent SQLite snapshot (VACUUM INTO) + receipts folder, zipped.
// Restore: copies every table from the backup into the live database inside one
// transaction on a separate connection, so the running app never loses its handle.
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import JSZip from "jszip";
import { DB_FILE, RECEIPTS_DIR, TMP_DIR } from "./paths";
import { getSettings, setSetting } from "./settings";
import { UserError } from "./action";
import { isCloud } from "./cloud";

const APP_ID = "ghar-hisaab";

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function sqlPath(p: string): string {
  return p.replace(/'/g, "''");
}

async function snapshotDb(target: string) {
  await fs.rm(target, { force: true });
  const db = new DatabaseSync(DB_FILE);
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    db.exec(`VACUUM INTO '${sqlPath(target)}'`);
  } finally {
    db.close();
  }
}

export async function buildBackupZip(reason = "manual"): Promise<Buffer> {
  if (isCloud) return (await import("./cloud-backup")).cloudBackupZip(reason);
  await fs.mkdir(TMP_DIR, { recursive: true });
  const snap = path.join(TMP_DIR, `snap-${Date.now()}.db`);
  await snapshotDb(snap);
  const zip = new JSZip();
  zip.file("app.db", await fs.readFile(snap));
  await fs.rm(snap, { force: true });
  const files = existsSync(RECEIPTS_DIR) ? await fs.readdir(RECEIPTS_DIR) : [];
  const folder = zip.folder("receipts")!;
  for (const f of files) {
    const full = path.join(RECEIPTS_DIR, f);
    if ((await fs.stat(full)).isFile()) folder.file(f, await fs.readFile(full));
  }
  zip.file("manifest.json", JSON.stringify({ app: APP_ID, version: 1, createdAt: new Date().toISOString(), reason, receipts: files.length }, null, 2));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

/** Writes a backup zip into the configured backup folder and returns its full path. */
export async function createBackup(reason = "manual", folderOverride?: string): Promise<string> {
  if (isCloud) return (await import("./cloud-backup")).cloudCreateBackup(reason);
  const settings = await getSettings();
  const folder = folderOverride || settings.backupFolder;
  try {
    await fs.mkdir(folder, { recursive: true });
  } catch {
    throw new UserError(`Cannot create backup folder: ${folder}`);
  }
  const buf = await buildBackupZip(reason);
  const file = path.join(folder, `ghar-hisaab-backup-${stamp()}${reason === "manual" ? "" : "-" + reason}.zip`);
  await fs.writeFile(file, buf);
  await setSetting("lastBackupAt", new Date().toISOString());
  return file;
}

export async function listBackups() {
  if (isCloud) return (await import("./cloud-backup")).cloudListBackups();
  const settings = await getSettings();
  const folder = settings.backupFolder;
  if (!existsSync(folder)) return { folder, files: [] as { name: string; size: number; mtime: Date }[] };
  const names = (await fs.readdir(folder)).filter((n) => n.startsWith("ghar-hisaab-backup-") && n.endsWith(".zip"));
  const files = await Promise.all(
    names.map(async (name) => {
      const st = await fs.stat(path.join(folder, name));
      return { name, size: st.size, mtime: st.mtime };
    }),
  );
  files.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  return { folder, files };
}

export async function backupFilePath(name: string): Promise<string> {
  const settings = await getSettings();
  const safe = path.basename(name);
  if (!safe.startsWith("ghar-hisaab-backup-") || !safe.endsWith(".zip")) throw new UserError("Not a backup file.");
  return isCloud ? `backups/${safe}` : path.join(settings.backupFolder, safe);
}

/** Restores from a backup zip. A safety backup of the current data is made first. */
export async function restoreFromZip(buf: Buffer): Promise<{ safetyBackup: string; tables: number; receipts: number }> {
  if (isCloud) return (await import("./cloud-backup")).cloudRestore(buf);
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new UserError("That file is not a valid backup zip.");
  }
  const manifestFile = zip.file("manifest.json");
  const dbFile = zip.file("app.db");
  if (!manifestFile || !dbFile) throw new UserError("That zip is not a Ghar Hisaab backup (missing manifest or database).");
  const manifest = JSON.parse(await manifestFile.async("string"));
  if (manifest.app !== APP_ID) throw new UserError("That zip was not created by this app.");

  const safetyBackup = await createBackup("before-restore");

  await fs.mkdir(TMP_DIR, { recursive: true });
  const restoreDb = path.join(TMP_DIR, `restore-${Date.now()}.db`);
  await fs.writeFile(restoreDb, await dbFile.async("nodebuffer"));

  const db = new DatabaseSync(DB_FILE);
  let tables = 0;
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(`ATTACH DATABASE '${sqlPath(restoreDb)}' AS bk`);
    const mainTables = (db.prepare("SELECT name FROM main.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations'").all() as { name: string }[]).map((r) => r.name);
    const bkTables = new Set((db.prepare("SELECT name FROM bk.sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name));
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const t of mainTables) {
        db.exec(`DELETE FROM main."${t}"`);
        if (!bkTables.has(t)) continue;
        const mainCols = (db.prepare(`PRAGMA main.table_info("${t}")`).all() as { name: string }[]).map((c) => c.name);
        const bkCols = new Set((db.prepare(`PRAGMA bk.table_info("${t}")`).all() as { name: string }[]).map((c) => c.name));
        const cols = mainCols.filter((c) => bkCols.has(c)).map((c) => `"${c}"`).join(", ");
        if (cols) db.exec(`INSERT INTO main."${t}" (${cols}) SELECT ${cols} FROM bk."${t}"`);
        tables++;
      }
      if (bkTables.has("sqlite_sequence")) {
        db.exec("DELETE FROM main.sqlite_sequence");
        db.exec("INSERT INTO main.sqlite_sequence (name, seq) SELECT name, seq FROM bk.sqlite_sequence");
      }
      const fk = db.prepare("PRAGMA main.foreign_key_check").all();
      if (fk.length) throw new Error(`Backup has ${fk.length} broken references.`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    db.exec("DETACH DATABASE bk");
    db.exec("PRAGMA foreign_keys = ON");
  } finally {
    db.close();
    await fs.rm(restoreDb, { force: true });
  }

  // Replace receipts folder contents.
  await fs.mkdir(RECEIPTS_DIR, { recursive: true });
  for (const f of await fs.readdir(RECEIPTS_DIR)) await fs.rm(path.join(RECEIPTS_DIR, f), { force: true, recursive: true });
  let receipts = 0;
  const entries = Object.values(zip.files).filter((f) => !f.dir && f.name.startsWith("receipts/"));
  for (const f of entries) {
    const name = path.basename(f.name);
    if (!name) continue;
    await fs.writeFile(path.join(RECEIPTS_DIR, name), await f.async("nodebuffer"));
    receipts++;
  }
  await setSetting("lastBackupAt", new Date().toISOString());
  return { safetyBackup, tables, receipts };
}
