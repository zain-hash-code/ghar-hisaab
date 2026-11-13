"use server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { reqId, str } from "../form";
import { refreshPaymentStatus } from "../queries";
import { removeReceiptFile } from "../receipts";
import { ENTITIES, type Entity } from "../entities";

type Tx = Prisma.TransactionClient;



function delegate(tx: Tx, e: Entity) {
  const map = {
    fund: tx.fund,
    expense: tx.expense,
    collective: tx.expenseGroup,
    payment: tx.payment,
    vendor: tx.vendor,
    contractor: tx.contractor,
    agreement: tx.agreement,
    schedule: tx.agreementSchedule,
    material: tx.material,
    receipt: tx.receipt,
    reconciliation: tx.reconciliation,
    adjustment: tx.adjustment,
    labour: tx.labourLog,
    usage: tx.materialUsage,
    count: tx.materialCount,
    stage: tx.stage,
  } as const;
  // All delegates share findUnique/update/delete by id; the union is narrowed for our use.
  return map[e] as unknown as {
    findUnique(a: { where: { id: number } }): Promise<Record<string, unknown> & { id: number; deletedAt: Date | null } | null>;
    update(a: { where: { id: number }; data: { deletedAt: Date | null } }): Promise<Record<string, unknown>>;
    delete(a: { where: { id: number } }): Promise<unknown>;
  };
}

function entityOf(fd: FormData): Entity {
  const e = str(fd, "entity") as Entity;
  if (!ENTITIES.includes(e)) throw new UserError("Unknown item type.");
  return e;
}

async function setDeleted(tx: Tx, e: Entity, id: number, deleted: boolean) {
  const d = delegate(tx, e);
  const before = await d.findUnique({ where: { id } });
  if (!before) throw new UserError("Item not found.");
  const stamp = deleted ? new Date() : null;
  const after = await d.update({ where: { id }, data: { deletedAt: stamp } });
  await auditTx(tx, e, id, deleted ? "delete" : "restore", before, after);

  // Linked records move together.
  if (e === "labour") {
    const expenseId = before.expenseId as number;
    await tx.expense.update({ where: { id: expenseId }, data: { deletedAt: deleted ? new Date() : null } });
  }
  if (e === "expense") {
    const log = await tx.labourLog.findUnique({ where: { expenseId: id } });
    if (log) await tx.labourLog.update({ where: { id: log.id }, data: { deletedAt: deleted ? new Date() : null } });
  }
  if (e === "collective") {
    // Items share the group's deletion time, so restoring brings back only the items
    // removed with it, not ones that were deleted on their own earlier.
    if (deleted) await tx.expense.updateMany({ where: { groupId: id, deletedAt: null }, data: { deletedAt: stamp } });
    else if (before.deletedAt) await tx.expense.updateMany({ where: { groupId: id, deletedAt: before.deletedAt }, data: { deletedAt: null } });
  }
  if (e === "payment") await refreshPaymentStatus(before.expenseId as number, tx);
}

async function auditTx(tx: Tx, entity: string, entityId: number, action: string, before: unknown, after: unknown) {
  const j = (v: unknown) => (v ? JSON.stringify(v) : null);
  await tx.auditLog.create({ data: { entity, entityId, action, before: j(before), after: j(after) } });
}

export const softDelete = act(async (fd) => {
  const e = entityOf(fd);
  const id = reqId(fd, "id");
  if (e === "stage") {
    const used = await prisma.expense.count({ where: { stageId: id, deletedAt: null } });
    if (used) throw new UserError(`This stage has ${used} expenses. Move them to another stage before deleting it.`);
  }
  await prisma.$transaction((tx) => setDeleted(tx, e, id, true));
  const redirect = str(fd, "redirect") || undefined;
  return { message: "Moved to Trash. You can restore it from Settings, Trash.", redirect };
});

export const restore = act(async (fd) => {
  const e = entityOf(fd);
  const id = reqId(fd, "id");
  await prisma.$transaction((tx) => setDeleted(tx, e, id, false));
  return { message: "Restored." };
});

async function purgeOne(tx: Tx, e: Entity, id: number, filesToRemove: string[]) {
  switch (e) {
    case "expense": {
      await tx.payment.deleteMany({ where: { expenseId: id } });
      await tx.expenseReceipt.deleteMany({ where: { expenseId: id } });
      await tx.labourLog.deleteMany({ where: { expenseId: id } });
      await tx.agreementSchedule.updateMany({ where: { expenseId: id }, data: { expenseId: null } });
      await tx.expense.delete({ where: { id } });
      break;
    }
    case "collective": {
      const items = await tx.expense.findMany({ where: { groupId: id }, select: { id: true } });
      for (const x of items) await purgeOne(tx, "expense", x.id, filesToRemove);
      await tx.expenseGroup.delete({ where: { id } });
      break;
    }
    case "labour": {
      const log = await tx.labourLog.findUnique({ where: { id } });
      await tx.labourLog.delete({ where: { id } });
      if (log) await purgeOne(tx, "expense", log.expenseId, filesToRemove);
      break;
    }
    case "vendor":
      await tx.expense.updateMany({ where: { vendorId: id }, data: { vendorId: null } });
      await tx.vendor.delete({ where: { id } });
      break;
    case "agreement":
      await tx.expense.updateMany({ where: { agreementId: id }, data: { agreementId: null } });
      await tx.agreementSchedule.deleteMany({ where: { agreementId: id } });
      await tx.agreement.delete({ where: { id } });
      break;
    case "contractor": {
      const ags = await tx.agreement.findMany({ where: { contractorId: id }, select: { id: true } });
      for (const a of ags) await purgeOne(tx, "agreement", a.id, filesToRemove);
      await tx.contractor.delete({ where: { id } });
      break;
    }
    case "material":
      await tx.expense.updateMany({ where: { materialId: id }, data: { materialId: null } });
      await tx.materialUsage.deleteMany({ where: { materialId: id } });
      await tx.materialCount.deleteMany({ where: { materialId: id } });
      await tx.material.delete({ where: { id } });
      break;
    case "receipt": {
      const r = await tx.receipt.findUnique({ where: { id } });
      await tx.expenseReceipt.deleteMany({ where: { receiptId: id } });
      await tx.receipt.delete({ where: { id } });
      if (r) filesToRemove.push(r.fileName);
      break;
    }
    case "reconciliation":
      await tx.adjustment.deleteMany({ where: { reconciliationId: id } });
      await tx.reconciliation.delete({ where: { id } });
      break;
    case "stage":
      await tx.expense.updateMany({ where: { stageId: id }, data: { stageId: null } });
      await tx.agreement.updateMany({ where: { stageId: id }, data: { stageId: null } });
      await tx.labourLog.updateMany({ where: { stageId: id }, data: { stageId: null } });
      await tx.materialUsage.updateMany({ where: { stageId: id }, data: { stageId: null } });
      await tx.categoryBudget.deleteMany({ where: { stageId: id } });
      await tx.stage.delete({ where: { id } });
      break;
    case "payment": {
      const p = await tx.payment.findUnique({ where: { id } });
      await tx.payment.delete({ where: { id } });
      if (p) await refreshPaymentStatus(p.expenseId, tx);
      break;
    }
    default:
      await delegate(tx, e).delete({ where: { id } });
  }
}

export const purge = act(async (fd) => {
  const e = entityOf(fd);
  const id = reqId(fd, "id");
  const files: string[] = [];
  await prisma.$transaction(async (tx) => {
    const row = await delegate(tx, e).findUnique({ where: { id } });
    if (!row) throw new UserError("Item not found.");
    if (!row.deletedAt) throw new UserError("Only items in Trash can be deleted permanently.");
    await purgeOne(tx, e, id, files);
  });
  for (const f of files) await removeReceiptFile(f);
  await audit(e, id, "delete", null, { purged: true });
  return { message: "Deleted permanently." };
});

export const emptyTrash = act(async () => {
  const files: string[] = [];
  let n = 0;
  // Children first so parents purge cleanly.
  const order: Entity[] = ["payment", "adjustment", "usage", "count", "schedule", "labour", "collective", "expense", "receipt", "reconciliation", "agreement", "contractor", "vendor", "material", "fund", "stage"];
  await prisma.$transaction(
    async (tx) => {
      for (const e of order) {
        const d = delegate(tx, e) as unknown as { findMany(a: unknown): Promise<{ id: number }[]> };
        const rows = await d.findMany({ where: { deletedAt: { not: null } }, select: { id: true } });
        for (const r of rows) {
          const still = await delegate(tx, e).findUnique({ where: { id: r.id } });
          if (!still) continue;
          await purgeOne(tx, e, r.id, files);
          n++;
        }
      }
    },
    { timeout: 60_000 },
  );
  for (const f of files) await removeReceiptFile(f);
  return { message: `Permanently deleted ${n} items.` };
});
