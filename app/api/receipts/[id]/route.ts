import fs from "node:fs/promises";
import { prisma } from "@/lib/db";
import { isUnlocked } from "@/lib/auth";
import { receiptPath } from "@/lib/receipts";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isUnlocked())) return new Response("Locked", { status: 401 });
  const { id } = await ctx.params;
  const r = await prisma.receipt.findUnique({ where: { id: Number(id) } });
  if (!r) return new Response("Not found", { status: 404 });
  try {
    const buf = await fs.readFile(receiptPath(r.fileName));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": r.mimeType, "Cache-Control": "private, max-age=3600", "Content-Disposition": `inline; filename="${encodeURIComponent(r.originalName)}"` },
    });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
