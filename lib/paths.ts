import path from "node:path";
import os from "node:os";
import { isCloud } from "./cloud";

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || (isCloud ? path.join(os.tmpdir(), "ghar-hisaab") : "data"));
export const DB_FILE = path.join(DATA_DIR, "app.db");
export const RECEIPTS_DIR = path.join(DATA_DIR, "receipts");
export const DEFAULT_BACKUP_DIR = path.join(DATA_DIR, "backups");
export const TMP_DIR = path.join(DATA_DIR, "tmp");
