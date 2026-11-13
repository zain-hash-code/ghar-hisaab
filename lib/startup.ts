import fs from "node:fs/promises";
import { prisma } from "./db";
import { ensureSeed } from "./seed";
import { getSettings } from "./settings";
import { RECEIPTS_DIR, TMP_DIR } from "./paths";
import { isCloud } from "./cloud";

export async function onStart() {
  // Cloud migrations and seeding run once during deployment, not on cold starts.
  if (isCloud) return;
  try {
    await fs.mkdir(RECEIPTS_DIR, { recursive: true });
    await fs.mkdir(TMP_DIR, { recursive: true });
    // WAL keeps the database safe on unexpected shutdown and allows the backup reader alongside the app.
    await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
    await ensureSeed();
    const s = await getSettings();
    if (s.autoBackupOnStart) {
      const { createBackup } = await import("./backup");
      const file = await createBackup("auto");
      console.log(`[ghar-hisaab] automatic backup saved to ${file}`);
    }
  } catch (e) {
    console.error("[ghar-hisaab] startup failed", e);
  }
}
