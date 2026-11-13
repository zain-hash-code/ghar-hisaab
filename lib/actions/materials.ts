"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { bool, date, optId, reqId, reqNumber, reqStr, str } from "../form";
import { materialExpectedOnSite } from "../queries";
import { qty } from "../format";
import { round2 } from "../calc";

export const saveMaterial = act(async (fd) => {
  const id = optId(fd, "id");
  const data = {
    name: reqStr(fd, "name", "Material name"),
    unit: reqStr(fd, "unit", "Unit"),
    subCategoryId: optId(fd, "subCategoryId"),
    tracked: id ? bool(fd, "tracked") : true,
  };
  if (id) {
    const before = await prisma.material.findUniqueOrThrow({ where: { id } });
    const after = await prisma.material.update({ where: { id }, data });
    await audit("material", id, "update", before, after);
    return { message: "Material saved." };
  }
  const row = await prisma.material.create({ data });
  await audit("material", row.id, "create", null, row);
  return { message: `Now tracking ${row.name}.` };
});

export const addUsage = act(async (fd) => {
  const materialId = reqId(fd, "materialId", "Material");
  const quantity = reqNumber(fd, "quantity", "Quantity used");
  if (quantity <= 0) throw new UserError("Quantity used must be more than zero.");
  const m = await prisma.material.findUniqueOrThrow({ where: { id: materialId } });
  const row = await prisma.materialUsage.create({
    data: { materialId, quantity, date: date(fd, "date"), stageId: optId(fd, "stageId"), note: str(fd, "note") },
  });
  await audit("usage", row.id, "create", null, row);
  return { message: `Recorded ${qty(quantity)} ${m.unit} of ${m.name} used.` };
});

export const addCount = act(async (fd) => {
  const materialId = reqId(fd, "materialId", "Material");
  const counted = reqNumber(fd, "countedQuantity", "Counted quantity");
  const d = date(fd, "date");
  const m = await prisma.material.findUniqueOrThrow({ where: { id: materialId } });
  const expected = await materialExpectedOnSite(materialId, d);
  const difference = round2(expected - counted);
  const row = await prisma.materialCount.create({
    data: { materialId, date: d, countedQuantity: counted, expectedQuantity: expected, difference, note: str(fd, "note") },
  });
  await audit("count", row.id, "create", null, row);
  const msg =
    difference > 0
      ? `Counted ${qty(counted)} ${m.unit}. ${qty(difference)} ${m.unit} less than expected, recorded as wastage or discrepancy.`
      : difference < 0
        ? `Counted ${qty(counted)} ${m.unit}. ${qty(-difference)} ${m.unit} more than expected.`
        : `Counted ${qty(counted)} ${m.unit}. Matches the estimate.`;
  return { message: msg };
});
