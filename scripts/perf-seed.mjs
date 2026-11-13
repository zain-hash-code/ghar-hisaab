// Fills a throwaway database (DATA_DIR, default ./data-perf) with 10,000 expenses for performance checks.
// Usage: DATA_DIR=data-perf node scripts/db.mjs deploy && DATA_DIR=data-perf node scripts/perf-seed.mjs
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dataDir = path.resolve(process.env.DATA_DIR || "data-perf");
const db = new DatabaseSync(path.join(dataDir, "app.db"));
const N = Number(process.env.N || 10000);
const now = Date.now();
const iso = (t) => new Date(t).toISOString().slice(0, 10);

db.exec("BEGIN");
db.exec("INSERT OR IGNORE INTO Project (id, name, address, plotSize, coveredArea, totalBudget, createdAt, updatedAt) VALUES (1, 'Perf House', 'Bahawalpur', '', '', 300000000, 0, 0)");
const cats = ["Materials", "Labour", "Contractor", "Government Fees", "Transport", "Equipment Rental", "Utilities", "Miscellaneous"];
const catIds = cats.map((c, i) => {
  db.prepare("INSERT INTO Category (name, urduName, sortOrder, archived, createdAt, updatedAt) VALUES (?, '', ?, 0, 0, 0)").run(c, i);
  return Number(db.prepare("SELECT last_insert_rowid() AS id").get().id);
});
const stageIds = [];
for (let i = 0; i < 11; i++) {
  db.prepare("INSERT INTO Stage (name, urduName, sortOrder, status, budget, createdAt, updatedAt) VALUES (?, '', ?, ?, ?, 0, 0)").run(`Stage ${i + 1}`, i, i < 3 ? "complete" : i === 3 ? "in_progress" : "not_started", 2000000);
  stageIds.push(Number(db.prepare("SELECT last_insert_rowid() AS id").get().id));
}
for (const [k, v] of [["catMaterialsId", catIds[0]], ["catLabourId", catIds[1]], ["catContractorId", catIds[2]]]) {
  db.prepare("INSERT OR REPLACE INTO Setting (key, value) VALUES (?, ?)").run(k, String(v));
}
const vendorIds = [];
for (let i = 0; i < 60; i++) {
  db.prepare("INSERT INTO Vendor (name, phone, location, supplies, note, createdAt, updatedAt) VALUES (?, '', '', '', '', 0, 0)").run(`Vendor ${i + 1}`);
  vendorIds.push(Number(db.prepare("SELECT last_insert_rowid() AS id").get().id));
}
for (let i = 0; i < 300; i++) {
  db.prepare("INSERT INTO Fund (date, amount, method, note, createdAt, updatedAt) VALUES (?, ?, 'Cash', '', ?, ?)").run(iso(now - (i % 540) * 86400000), 500000, now, now);
}
const insE = db.prepare(
  "INSERT INTO Expense (date, amount, categoryId, stageId, vendorId, description, note, paidBy, paymentStatus, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, '', 'brother', ?, ?, ?)",
);
const insP = db.prepare("INSERT INTO Payment (expenseId, date, amount, method, paidBy, note, createdAt, updatedAt) VALUES (?, ?, ?, 'Cash', 'brother', '', ?, ?)");
for (let i = 0; i < N; i++) {
  const date = iso(now - (i % 540) * 86400000);
  const amount = 1000 + ((i * 7919) % 200000);
  const status = i % 10 === 0 ? "credit" : "paid";
  insE.run(date, amount, catIds[i % catIds.length], stageIds[i % stageIds.length], vendorIds[i % vendorIds.length], `Item ${i}`, status, now - i, now - i);
  const id = Number(db.prepare("SELECT last_insert_rowid() AS id").get().id);
  if (status === "paid") insP.run(id, date, amount, now, now);
}
db.exec("COMMIT");
console.log(`Inserted ${N} expenses into ${dataDir}`);
