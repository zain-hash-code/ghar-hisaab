import { prisma } from "./db";

export type AuditAction = "create" | "update" | "delete" | "restore";

function clean(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  return JSON.stringify(v, (_k, val) => (val instanceof Date ? val.toISOString() : val));
}

export async function audit(entity: string, entityId: number, action: AuditAction, before?: unknown, after?: unknown) {
  await prisma.auditLog.create({
    data: { entity, entityId, action, before: clean(before), after: clean(after) },
  });
}

const IGNORED = new Set(["createdAt", "updatedAt", "deletedAt", "id"]);

/** Returns the fields that changed between two snapshots. */
export function diffFields(before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  const out: { field: string; from: unknown; to: unknown }[] = [];
  if (!before || !after) return out;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const k of keys) {
    if (IGNORED.has(k)) continue;
    const a = before[k];
    const b = after[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ field: k, from: a, to: b });
  }
  return out;
}
