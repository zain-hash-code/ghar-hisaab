import fs from "node:fs/promises";
import path from "node:path";
import { isUnlocked } from "@/lib/auth";
import { backupFilePath, buildBackupZip } from "@/lib/backup";
import { setSetting } from "@/lib/settings";
import { createBackup } from "@/lib/backup";
import { isCloud } from "@/lib/cloud";
import { signedDownload } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  const name = new URL(req.url).searchParams.get("file");
  if (isCloud) {
    const file = name ? await backupFilePath(name) : `backups/${await createBackup("download")}`;
    return Response.redirect(await signedDownload(file, path.basename(file)), 302);
  }
  let buf: Buffer;
  let fileName: string;
  if (name) {
    try {
      const p = await backupFilePath(name);
      buf = await fs.readFile(p);
      fileName = path.basename(p);
    } catch {
      return new Response("Not found", { status: 404 });
    }
  } else {
    buf = await buildBackupZip("download");
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    fileName = `ghar-hisaab-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.zip`;
    await setSetting("lastBackupAt", d.toISOString());
  }
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${fileName}"` },
  });
}
