import crypto from "node:crypto";
import { isUnlocked } from "@/lib/auth";
import { isCloud } from "@/lib/cloud";
import { prisma } from "@/lib/db";
import { MAX_RECEIPT_BYTES, RECEIPT_TYPES } from "@/lib/receipts";
import { readObject, signedUpload } from "@/lib/storage";
import { readUploadTicket, signUploadTicket } from "@/lib/upload-ticket";

export async function POST(req: Request) {
  if (!isCloud) return new Response("Not found", { status: 404 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return new Response("Forbidden", { status: 403 });
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  try {
    const input = await req.json();
    if (typeof input.ticket === "string") {
      const ticket = readUploadTicket(input.ticket);
      if (ticket.kind !== "receipt") throw new Error("Invalid receipt upload.");
      const bytes = await readObject(ticket.key);
      if (bytes.length !== ticket.size) throw new Error("Upload is incomplete. Please try again.");
      const fileName = ticket.key.slice("receipts/".length);
      const receipt = await prisma.receipt.findFirst({ where: { fileName } }) ?? await prisma.receipt.create({
        data: { fileName, originalName: ticket.name, mimeType: ticket.type },
      });
      return Response.json({ receiptId: receipt.id });
    }
    const kind = input.kind === "backup" ? "backup" : "receipt";
    const type = typeof input.type === "string" ? input.type : "";
    const ext = kind === "backup" ? ".zip" : RECEIPT_TYPES[type];
    const max = kind === "backup" ? 50 * 1024 * 1024 : MAX_RECEIPT_BYTES;
    if (!ext || !Number.isSafeInteger(input.size) || input.size <= 0 || input.size > max || typeof input.name !== "string") {
      return Response.json({ error: kind === "backup" ? "Choose a backup zip under 50 MB." : "Choose a supported receipt under 25 MB." }, { status: 400 });
    }
    const key = `${kind === "backup" ? "uploads" : "receipts"}/${crypto.randomUUID()}${ext}`;
    const ticket = signUploadTicket({ key, name: input.name, type, size: input.size, kind, expires: Date.now() + 60 * 60 * 1000 });
    return Response.json({ url: await signedUpload(key), ticket });
  } catch (error) {
    console.error("[upload]", error instanceof Error ? error.message : "Upload failed");
    return Response.json({ error: "Could not complete the upload. Please try again." }, { status: 400 });
  }
}
