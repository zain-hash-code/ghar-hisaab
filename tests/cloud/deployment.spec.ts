import { test, expect } from "@playwright/test";
import fs from "node:fs";
import JSZip from "jszip";
import { DatabaseSync } from "node:sqlite";

test("cloud password, large direct uploads, durable backups, and restore work on a phone", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/unlock$/);
  expect((await page.request.get("/api/export/ledger")).status()).toBe(401);
  expect((await page.request.post("/api/uploads", { data: { kind: "receipt" } })).status()).toBe(401);
  await page.getByTestId("unlock-pin").fill("wrong-password");
  await page.getByTestId("unlock-submit").tap();
  await expect(page.locator('p[role="alert"]')).toHaveText("Wrong password.");
  await page.getByTestId("unlock-pin").fill("cloud-test-password-only");
  await page.getByTestId("unlock-submit").tap();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.goto("/funds");
  await page.getByTestId("fund-amount").fill("100000");
  await page.getByTestId("fund-save").tap();
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,00,000");

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const large = Buffer.concat([png, Buffer.alloc(6 * 1024 * 1024)]);
  await page.goto("/expenses/new");
  await page.getByTestId("exp-description").fill("Cloud receipt upload");
  await page.getByTestId("exp-amount").fill("5000");
  await page.getByTestId("exp-receipts").setInputFiles({ name: "large-phone-photo.png", mimeType: "image/png", buffer: large });
  await page.getByTestId("exp-save").tap();
  await expect(page).toHaveURL(/\/expenses\/\d+$/);
  const expenseUrl = page.url();
  const img = page.getByTestId("receipts-card").locator("img").first();
  const src = await img.getAttribute("src");
  expect((await page.request.get(src!)).status()).toBe(200);
  await expect(img).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("exp-detail-amount")).toHaveText("Rs 5,000");

  await page.goto("/settings");
  await expect(page.getByText("Cloud access is protected by your deployment password.", { exact: false })).toBeVisible();
  await expect(page.getByTestId("pin-clear")).toHaveCount(0);

  await page.goto("/settings/backup");
  await page.getByTestId("backup-now").tap();
  await expect(page.getByRole("status").filter({ hasText: "Backup saved" })).toBeVisible();
  const backupName = (await page.getByTestId("backup-list").locator("tbody tr").first().locator("td").first().innerText()).trim();
  const downloadEvent = page.waitForEvent("download");
  await page.getByTestId("backup-download").tap();
  const download = await downloadEvent;
  const file = (await download.path())!;
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  expect(zip.file("database.json")).toBeTruthy();
  expect(Object.keys(zip.files).filter((name) => name.startsWith("receipts/") && !name.endsWith("/"))).toHaveLength(1);

  await page.goto("/funds");
  await page.getByTestId("fund-amount").fill("9999");
  await page.getByTestId("fund-save").tap();
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,09,999");
  await page.goto("/settings/backup");
  const row = page.getByTestId("backup-list").locator("tbody tr").filter({ hasText: backupName });
  await row.getByRole("button", { name: "Restore", exact: true }).tap();
  await row.getByPlaceholder("Type RESTORE").fill("RESTORE");
  await row.getByRole("button", { name: "Restore", exact: true }).tap();
  await expect(page.getByRole("status").filter({ hasText: "Restored 25 tables and 1 receipts" })).toBeVisible();
  await page.goto("/funds");
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,00,000");
  // Imported explicit IDs must not collide with the next generated ID.
  await page.getByTestId("fund-amount").fill("1");
  await page.getByTestId("fund-save").tap();
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,00,001");

  await page.goto("/settings/backup");
  await page.getByTestId("restore-file").setInputFiles(file);
  await page.getByTestId("restore-confirm").fill("RESTORE");
  await page.getByTestId("restore-submit").tap();
  await expect(page.getByRole("status").filter({ hasText: "Restored 25 tables and 1 receipts" })).toBeVisible();
  await page.goto(expenseUrl);
  const restoredSrc = await page.getByTestId("receipts-card").locator("img").first().getAttribute("src");
  const photo = await page.request.get(restoredSrc!);
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/png");

  // An incomplete archive must fail before it can erase existing records.
  const invalid = new JSZip();
  invalid.file("manifest.json", JSON.stringify({ app: "ghar-hisaab", version: 2 }));
  invalid.file("database.json", "{}");
  await page.goto("/settings/backup");
  await page.getByTestId("restore-file").setInputFiles({ name: "invalid.zip", mimeType: "application/zip", buffer: await invalid.generateAsync({ type: "nodebuffer" }) });
  await page.getByTestId("restore-confirm").fill("RESTORE");
  await page.getByTestId("restore-submit").tap();
  await expect(page.locator('p[role="alert"]')).toContainText("incomplete");
  await page.goto("/funds");
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,00,000");
});

test("imports a desktop SQLite backup without weakening cloud access", async ({ page }) => {
  const filename = "data-cloud-test/desktop-fixture.db";
  fs.rmSync(filename, { force: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec(fs.readFileSync("prisma/migrations/20261020191155_init/migration.sql", "utf8"));
    db.exec(fs.readFileSync("prisma/migrations/20261021120000_collective_expenses/migration.sql", "utf8"));
    db.prepare('INSERT INTO "Project" (id, name, updatedAt) VALUES (1, ?, ?)').run("Desktop import test", Date.now());
    db.prepare('INSERT INTO "Fund" (id, date, amount, method, updatedAt) VALUES (7, ?, 123456, ?, ?)').run("2026-11-14", "Cash", Date.now());
  } finally { db.close(); }
  const zip = new JSZip();
  zip.file("manifest.json", JSON.stringify({ app: "ghar-hisaab", version: 1, receipts: 0 }));
  zip.file("app.db", fs.readFileSync(filename));
  await page.goto("/unlock");
  await page.getByTestId("unlock-pin").fill("cloud-test-password-only");
  await page.getByTestId("unlock-submit").tap();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/settings/backup");
  await page.getByTestId("restore-file").setInputFiles({ name: "desktop-backup.zip", mimeType: "application/zip", buffer: await zip.generateAsync({ type: "nodebuffer" }) });
  await page.getByTestId("restore-confirm").fill("RESTORE");
  await page.getByTestId("restore-submit").tap();
  await expect(page.getByRole("status").filter({ hasText: "Restored 25 tables and 0 receipts" })).toBeVisible();
  await page.goto("/funds");
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,23,456");
  await page.getByTestId("fund-amount").fill("1");
  await page.getByTestId("fund-save").tap();
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 1,23,457");
  await page.getByTestId("lock-now").tap();
  await expect(page).toHaveURL(/\/unlock$/);
  expect((await page.request.get("/api/export/ledger")).status()).toBe(401);
});
