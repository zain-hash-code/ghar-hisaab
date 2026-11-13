import { prisma } from "./db";
import { setSetting } from "./settings";

const CATEGORIES: { name: string; urdu: string }[] = [
  { name: "Materials", urdu: "Saman" },
  { name: "Labour", urdu: "Mazdoori" },
  { name: "Contractor", urdu: "Thekedar" },
  { name: "Government Fees", urdu: "Sarkari Fees" },
  { name: "Transport", urdu: "Karaya" },
  { name: "Equipment Rental", urdu: "Auzar Kiraya" },
  { name: "Utilities", urdu: "Bijli Pani" },
  { name: "Miscellaneous", urdu: "Mutafarriq" },
];

const MATERIAL_SUBS: { name: string; urdu: string }[] = [
  { name: "Cement", urdu: "Cement" },
  { name: "Bricks", urdu: "Eentein" },
  { name: "Sariya (steel)", urdu: "Sariya" },
  { name: "Sand", urdu: "Rait" },
  { name: "Crush", urdu: "Bajri" },
  { name: "Wood", urdu: "Lakri" },
  { name: "Tiles", urdu: "Tiles" },
  { name: "Marble", urdu: "Marble" },
  { name: "Paint", urdu: "Rang" },
  { name: "Electrical", urdu: "Bijli ka saman" },
  { name: "Plumbing", urdu: "Plumbing" },
  { name: "Sanitary", urdu: "Sanitary" },
  { name: "Doors and Windows", urdu: "Darwazay Khirkiyan" },
  { name: "Glass", urdu: "Sheesha" },
  { name: "Hardware", urdu: "Hardware" },
  { name: "Other", urdu: "Deegar" },
];

const STAGES: { name: string; urdu: string }[] = [
  { name: "Site Preparation", urdu: "Jagah ki tayari" },
  { name: "Foundation", urdu: "Bunyaad" },
  { name: "Grey Structure", urdu: "Dhancha" },
  { name: "Roof Slab", urdu: "Chhat / Lantar" },
  { name: "Plaster", urdu: "Plaster" },
  { name: "Electrical and Plumbing Rough-in", urdu: "Wiring aur Pipe" },
  { name: "Flooring", urdu: "Farsh" },
  { name: "Woodwork", urdu: "Lakri ka kaam" },
  { name: "Paint", urdu: "Rang Rogan" },
  { name: "Finishing", urdu: "Finishing" },
  { name: "Exterior and Boundary", urdu: "Bairooni aur Chaar Diwari" },
];

const TRACKED: { name: string; unit: string; sub: string }[] = [
  { name: "Bricks", unit: "piece", sub: "Bricks" },
  { name: "Cement", unit: "bag", sub: "Cement" },
  { name: "Sariya", unit: "kg", sub: "Sariya (steel)" },
  { name: "Sand", unit: "cft", sub: "Sand" },
  { name: "Crush", unit: "cft", sub: "Crush" },
];

/** Idempotent: inserts default data only when the database is empty. */
export async function ensureSeed(): Promise<void> {
  await prisma.project.upsert({
    where: { id: 1 },
    create: { id: 1, name: "My House", address: "Bahawalpur, Punjab" },
    update: {},
  });

  if ((await prisma.category.count()) > 0) return;

  const ids: Record<string, number> = {};
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.category.create({ data: { name: c.name, urduName: c.urdu, sortOrder: i } });
    ids[c.name] = row.id;
  }
  const subIds: Record<string, number> = {};
  for (const [i, s] of MATERIAL_SUBS.entries()) {
    const row = await prisma.subCategory.create({
      data: { categoryId: ids.Materials, name: s.name, urduName: s.urdu, sortOrder: i },
    });
    subIds[s.name] = row.id;
  }
  for (const [i, s] of STAGES.entries()) {
    await prisma.stage.create({ data: { name: s.name, urduName: s.urdu, sortOrder: i } });
  }
  for (const m of TRACKED) {
    await prisma.material.create({ data: { name: m.name, unit: m.unit, subCategoryId: subIds[m.sub] } });
  }
  await setSetting("catMaterialsId", String(ids.Materials));
  await setSetting("catLabourId", String(ids.Labour));
  await setSetting("catContractorId", String(ids.Contractor));
}
