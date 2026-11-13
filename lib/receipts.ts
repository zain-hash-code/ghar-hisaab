import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "./db";
import { RECEIPTS_DIR } from "./paths";
import { UserError } from "./action";
import { isCloud } from "./cloud";
import { putObject, readObject, deleteObject } from "./storage";

export const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

export const MAX_RECEIPT_BYTES = 25 * 1024 * 1024;

export async function saveReceiptFile(file: File) {
  const type = file.type || "image/jpeg";
  const ext = RECEIPT_TYPES[type];
  if (!ext) throw new UserError(`"${file.name}" is not a supported receipt type. Use JPG, PNG, WEBP, HEIC or PDF.`);
  if (file.size > MAX_RECEIPT_BYTES) throw new UserError(`"${file.name}" is larger than 25 MB.`);
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (isCloud) await putObject(`receipts/${fileName}`, bytes, type);
  else {
    await fs.mkdir(RECEIPTS_DIR, { recursive: true });
    await fs.writeFile(path.join(RECEIPTS_DIR, fileName), bytes);
  }
  return prisma.receipt.create({ data: { fileName, originalName: file.name || fileName, mimeType: type } });
}

export function receiptPath(fileName: string): string {
  const safe = path.basename(fileName);
  return path.join(RECEIPTS_DIR, safe);
}

export async function removeReceiptFile(fileName: string) {
  if (isCloud) await deleteObject(`receipts/${path.basename(fileName)}`);
  else await fs.rm(receiptPath(fileName), { force: true });
}

export async function readReceiptFile(fileName: string) {
  return isCloud ? readObject(`receipts/${path.basename(fileName)}`) : fs.readFile(receiptPath(fileName));
}
