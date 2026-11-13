import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "./db";
import { RECEIPTS_DIR } from "./paths";
import { UserError } from "./action";

const ALLOWED: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

const MAX_BYTES = 25 * 1024 * 1024;

export async function saveReceiptFile(file: File) {
  const type = file.type || "image/jpeg";
  const ext = ALLOWED[type];
  if (!ext) throw new UserError(`"${file.name}" is not a supported receipt type. Use JPG, PNG, WEBP, HEIC or PDF.`);
  if (file.size > MAX_BYTES) throw new UserError(`"${file.name}" is larger than 25 MB.`);
  await fs.mkdir(RECEIPTS_DIR, { recursive: true });
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  await fs.writeFile(path.join(RECEIPTS_DIR, fileName), Buffer.from(await file.arrayBuffer()));
  return prisma.receipt.create({ data: { fileName, originalName: file.name || fileName, mimeType: type } });
}

export function receiptPath(fileName: string): string {
  const safe = path.basename(fileName);
  return path.join(RECEIPTS_DIR, safe);
}

export async function removeReceiptFile(fileName: string) {
  await fs.rm(receiptPath(fileName), { force: true });
}
