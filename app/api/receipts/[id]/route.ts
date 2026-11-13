import fs from "node:fs/promises";
import { prisma } from "@/lib/db";
import { isUnlocked } from "@/lib/auth";
import { receiptPath } from "@/lib/receipts";
import { isCloud } from "@/lib/cloud";
import { signedDownload } from "@/lib/storage";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) return new Response("Not found", { status: 404 });
  const r = await prisma.receipt.findUnique({ where: { id: Number(id) } });
  if (!r || r.deletedAt) return new Response("Not found", { status: 404 });
  try {
    if (isCloud) return Response.redirect(await signedDownload(`receipts/${r.fileName}`), 302);
    const buf = await fs.readFile(receiptPath(r.fileName));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": r.mimeType, "Cache-Control": "private, max-age=3600", "Content-Disposition": `inline; filename="${encodeURIComponent(r.originalName)}"` },
    });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
