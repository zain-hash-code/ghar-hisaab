"use server";
import { prisma } from "../db";
import { act, UserError } from "../action";
import { audit } from "../audit";
import { amount, oneOf, optDate, optId, reqId, reqStr, str } from "../form";
import { today } from "../dates";

async function revision(scope: string, refId: number | null, label: string, oldAmount: number, newAmount: number, reason: string) {
  if (oldAmount === newAmount) return;
  await prisma.budgetRevision.create({ data: { scope, refId, label, oldAmount, newAmount, reason } });
}

export const setProjectBudget = act(async (fd) => {
  const amt = amount(fd, "totalBudget", "Total budget", { allowZero: true });
  const p = await prisma.project.findUniqueOrThrow({ where: { id: 1 } });
  await prisma.project.update({ where: { id: 1 }, data: { totalBudget: amt } });
  await revision("project", null, "Total project budget", p.totalBudget, amt, str(fd, "reason"));
  return { message: "Total budget saved." };
});

const STATUSES = ["not_started", "in_progress", "complete"] as const;

export const saveStage = act(async (fd) => {
  const id = optId(fd, "id");
  const status = oneOf(fd, "status", STATUSES, "not_started");
  let startDate = optDate(fd, "startDate", "Start date");
  let endDate = optDate(fd, "endDate", "End date");
  if (status !== "not_started" && !startDate) startDate = today();
  if (status === "complete" && !endDate) endDate = today();
  if (startDate && endDate && endDate < startDate) throw new UserError("End date cannot be before start date.");
  const budget = amount(fd, "budget", "Stage budget", { allowZero: true });
  const data = { name: reqStr(fd, "name", "Stage name"), urduName: str(fd, "urduName"), status, startDate, endDate, budget };
  if (id) {
    const before = await prisma.stage.findUniqueOrThrow({ where: { id } });
    const after = await prisma.stage.update({ where: { id }, data });
    await revision("stage", id, `Stage: ${after.name}`, before.budget, budget, str(fd, "reason"));
    await audit("stage", id, "update", before, after);
    return { message: `Stage "${after.name}" saved.` };
  }
  const max = await prisma.stage.aggregate({ _max: { sortOrder: true } });
  const row = await prisma.stage.create({ data: { ...data, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await revision("stage", row.id, `Stage: ${row.name}`, 0, budget, str(fd, "reason") || "New stage");
  await audit("stage", row.id, "create", null, row);
  return { message: `Stage "${row.name}" added.` };
});

export const moveStage = act(async (fd) => {
  const id = reqId(fd, "id");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const stages = await prisma.stage.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const i = stages.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= stages.length) return;
  [stages[i], stages[j]] = [stages[j], stages[i]];
  await prisma.$transaction(stages.map((s, idx) => prisma.stage.update({ where: { id: s.id }, data: { sortOrder: idx } })));
});

export const setCategoryBudget = act(async (fd) => {
  const categoryId = reqId(fd, "categoryId", "Category");
  const stageId = optId(fd, "stageId");
  const amt = amount(fd, "amount", "Budget", { allowZero: true });
  const cat = await prisma.category.findUniqueOrThrow({ where: { id: categoryId } });
  const stage = stageId ? await prisma.stage.findUnique({ where: { id: stageId } }) : null;
  const existing = await prisma.categoryBudget.findFirst({ where: { categoryId, stageId } });
  const labelText = `Category: ${cat.name}${stage ? ` in ${stage.name}` : ""}`;
  if (amt === 0) {
    if (existing) await prisma.categoryBudget.delete({ where: { id: existing.id } });
  } else if (existing) {
    await prisma.categoryBudget.update({ where: { id: existing.id }, data: { amount: amt } });
  } else {
    await prisma.categoryBudget.create({ data: { categoryId, stageId, amount: amt } });
  }
  await revision("category", categoryId, labelText, existing?.amount ?? 0, amt, str(fd, "reason"));
  return { message: amt === 0 ? "Category budget removed." : "Category budget saved." };
});
