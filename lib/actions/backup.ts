"use server";
import fs from "node:fs/promises";
import { act, UserError } from "../action";
import { backupFilePath, createBackup, restoreFromZip } from "../backup";
import { files, str } from "../form";
import { isCloud } from "../cloud";
import { deleteObject, readObject } from "../storage";
import { readUploadTicket } from "../upload-ticket";

export const backupNow = act(async (fd) => {
  const folder = str(fd, "folder") || undefined;
  const file = await createBackup("manual", folder);
  return { message: `Backup saved to ${file}` };
});

export const restoreUpload = act(async (fd) => {
  if (isCloud) {
    if (str(fd, "confirm") !== "RESTORE") throw new UserError("Type RESTORE to confirm. All current data will be replaced.");
    const ticket = readUploadTicket(str(fd, "backupTicket"));
    if (ticket.kind !== "backup") throw new UserError("Choose a backup zip file.");
    try {
      const bytes = await readObject(ticket.key);
      if (bytes.length !== ticket.size) throw new UserError("Backup upload is incomplete.");
      const r = await restoreFromZip(bytes);
      return { message: `Restored ${r.tables} tables and ${r.receipts} receipts. Safety backup: ${r.safetyBackup}` };
    } finally { await deleteObject(ticket.key).catch(() => undefined); }
  }
  const [f] = files(fd, "backup");
  if (!f) throw new UserError("Choose a backup zip file.");
  if (str(fd, "confirm") !== "RESTORE") throw new UserError('Type RESTORE to confirm. All current data will be replaced.');
  const r = await restoreFromZip(Buffer.from(await f.arrayBuffer()));
  return { message: `Restored ${r.tables} tables and ${r.receipts} receipts. Your previous data was saved first to ${r.safetyBackup}` };
});

export const restoreFromFolder = act(async (fd) => {
  const p = await backupFilePath(str(fd, "name"));
  if (str(fd, "confirm") !== "RESTORE") throw new UserError('Type RESTORE to confirm. All current data will be replaced.');
  const buf = await (isCloud ? readObject(p) : fs.readFile(p)).catch(() => {
    throw new UserError("Backup file not found.");
  });
  const r = await restoreFromZip(buf);
  return { message: `Restored ${r.tables} tables and ${r.receipts} receipts. Your previous data was saved first to ${r.safetyBackup}` };
});
