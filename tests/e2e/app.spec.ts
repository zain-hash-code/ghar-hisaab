import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import fs from "node:fs";

// One shared browser page: each step builds on the data entered by the previous one.
test.describe.configure({ mode: "serial" });

let page: Page;

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const now = new Date();
const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
/** n days ago, but never before the first of this month so monthly reports include it. */
function d(n: number) {
  const x = new Date(now);
  x.setDate(x.getDate() - n);
  return iso(x < monthStart ? monthStart : x);
}
const TODAY = iso(now);
const MONTH_START = iso(monthStart);

// 1x1 PNG used as a receipt photo.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function toast(text: string | RegExp) {
  await expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();
}

async function stat(id: string) {
  return (await page.getByTestId(`${id}-value`).innerText()).trim();
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("dialog", (dlg) => dlg.dismiss());
});

test.afterAll(async () => {
  await page.close();
});

test("first run shows the empty dashboard with setup steps", async () => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Welcome. Start in three steps.")).toBeVisible();
  expect(await stat("stat-given")).toBe("Rs 0");
  // Every sidebar section is reachable.
  for (const name of ["Funds", "Expenses", "Pending Payments", "Reconcile", "Budgets and Stages", "Contractors", "Vendors", "Labour", "Materials", "Receipts", "Reports", "Settings"]) {
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name })).toBeVisible();
  }
});

test("project details and dates are saved", async () => {
  await page.goto("/settings");
  await page.getByTestId("project-name").fill("Ghar, Model Town B");
  await page.getByTestId("project-start").fill(d(25));
  const end = new Date(now.getFullYear() + 1, now.getMonth(), 28);
  await page.getByTestId("project-end").fill(iso(end));
  await page.getByTestId("project-save").click();
  await toast("Project details saved.");
  await page.reload();
  await expect(page.getByTestId("project-name")).toHaveValue("Ghar, Model Town B");
  await expect(page.locator("aside")).toContainText("Ghar, Model Town B");
});

test("total and stage budgets, with lakh and crore input", async () => {
  await page.goto("/budgets");
  await page.getByTestId("total-budget").fill("1.5 crore");
  await expect(page.getByTestId("total-budget-form")).toContainText("= Rs 1,50,00,000");
  await page.getByTestId("total-budget-save").click();
  await toast("Total budget saved.");
  await expect(page.getByTestId("budget-mismatch")).toBeVisible();

  // Foundation (id 2): 6 lakh, in progress.
  const foundation = page.getByTestId("stage-edit-2");
  await foundation.getByTestId("stage-budget-2").fill("6 lakh");
  await foundation.getByTestId("stage-status-2").selectOption("in_progress");
  await foundation.getByPlaceholder("Reason").fill("Initial estimate");
  await foundation.getByTestId("stage-save-2").click();
  await toast(/Stage "Foundation" saved/);

  // Grey Structure (id 3): 40 lakh.
  await page.getByTestId("stage-budget-3").fill("4000000");
  await page.getByTestId("stage-save-3").click();
  await toast(/Stage "Grey Structure" saved/);

  await page.reload();
  await expect(page.getByTestId("revisions")).toContainText("Total project budget");
  await expect(page.getByTestId("revisions")).toContainText("Stage: Foundation");
  await expect(page.getByTestId("revisions")).toContainText("Initial estimate");
  await expect(page.getByTestId("bva-table")).toContainText("Rs 6,00,000");
});

test("funds given to brother with a running total", async () => {
  await page.goto("/funds");
  await page.getByTestId("fund-date").fill(d(20));
  await page.getByTestId("fund-amount").fill("500000");
  await page.getByTestId("fund-note").fill("First instalment for foundation");
  await page.getByTestId("fund-save").click();
  await toast("Saved: Rs 5,00,000 given");

  await page.getByTestId("fund-date").fill(d(10));
  await page.getByTestId("fund-amount").fill("3 lakh");
  await page.getByTestId("fund-method").selectOption("JazzCash");
  await page.getByTestId("fund-save").click();
  await toast("Saved: Rs 3,00,000 given");

  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 8,00,000");
  const table = page.getByTestId("funds-table");
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.locator("tbody tr").first()).toContainText("Rs 8,00,000"); // running total on the latest row
  await expect(table.locator("tbody tr").first()).toContainText("JazzCash");
});

test("validation errors are shown and nothing is saved", async () => {
  await page.goto("/funds");
  await page.getByTestId("fund-amount").fill("abc");
  await page.getByTestId("fund-save").click();
  await expect(page.locator('p[role="alert"]')).toContainText("Amount must be a valid amount");
  await expect(page.getByTestId("funds-table").locator("tbody tr")).toHaveCount(2);
});

test("expense with quantity x unit price, new vendor and stock tracking", async () => {
  await page.goto("/expenses/new");
  await page.getByTestId("exp-date").fill(d(18));
  await page.getByTestId("exp-category").selectOption({ label: "Materials (Saman)" });
  await page.getByTestId("exp-sub").selectOption({ label: "Cement" });
  // Current in-progress stage is preselected.
  await expect(page.getByTestId("exp-stage")).toHaveValue("2");
  await expect(page.getByTestId("exp-material")).toHaveValue("2"); // Cement material
  await expect(page.getByTestId("exp-unit")).toHaveValue("bag");
  await page.getByTestId("exp-description").fill("Cement, Maple Leaf");
  await page.getByTestId("exp-vendor").selectOption("new");
  await page.getByTestId("exp-new-vendor").fill("Ali Traders");
  await page.getByTestId("exp-quantity").fill("500");
  await page.getByTestId("exp-unit-price").fill("1250");
  await expect(page.getByTestId("exp-amount")).toHaveValue("625000");
  await page.getByTestId("exp-save").click();
  await page.waitForURL(/\/expenses\/1$/);
  await expect(page.getByTestId("exp-detail-amount")).toHaveText("Rs 6,25,000");
  await expect(page.getByTestId("exp-remaining")).toHaveText("Rs 0");
  await expect(page.getByText("Counts towards Cement")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ali Traders" })).toBeVisible();
});

test("batch entry: partial payment, Save and New keeps date and stage, udhaar, owner-paid", async () => {
  await page.goto("/expenses/new");
  await page.getByTestId("exp-date").fill(d(15));
  await page.getByTestId("exp-category").selectOption({ label: "Materials (Saman)" });
  await page.getByTestId("exp-sub").selectOption({ label: "Bricks (Eentein)" });
  await page.getByTestId("exp-description").fill("Bricks, awal number");
  await page.getByTestId("exp-vendor").selectOption("new");
  await page.getByTestId("exp-new-vendor").fill("Bahawal Bricks");
  await page.getByTestId("exp-quantity").fill("10000");
  await page.getByTestId("exp-unit-price").fill("14");
  await expect(page.getByTestId("exp-amount")).toHaveValue("140000");
  await page.getByTestId("exp-status-partial").check({ force: true });
  await page.getByTestId("exp-paid-amount").fill("100000");
  await page.getByTestId("exp-save-new").click();
  await toast("Saved: Bricks, awal number, Rs 1,40,000.");
  await expect(page.getByText("1 saved this session")).toBeVisible();
  // Kept for the next entry.
  await expect(page.getByTestId("exp-date")).toHaveValue(d(15));
  await expect(page.getByTestId("exp-stage")).toHaveValue("2");
  await expect(page.getByTestId("exp-description")).toHaveValue("");

  // Sand on udhaar with a due date in the past.
  await page.getByTestId("exp-category").selectOption({ label: "Materials (Saman)" });
  await page.getByTestId("exp-sub").selectOption({ label: "Sand (Rait)" });
  await page.getByTestId("exp-description").fill("Sand, 2 trolleys");
  await page.getByTestId("exp-vendor").selectOption({ label: "Ali Traders" });
  await page.getByTestId("exp-amount").fill("30000");
  await page.getByTestId("exp-status-credit").check({ force: true });
  await page.locator('input[name="dueDate"]').fill(d(1) < TODAY ? d(1) : TODAY);
  await page.getByTestId("exp-save-new").click();
  await toast("Saved: Sand, 2 trolleys, Rs 30,000.");
  await expect(page.getByText("2 saved this session")).toBeVisible();

  // Fee paid by me directly, no stage.
  await page.getByTestId("exp-category").selectOption({ label: "Government Fees (Sarkari Fees)" });
  await page.getByTestId("exp-stage").selectOption("");
  await page.getByTestId("exp-description").fill("Map approval fee");
  await page.getByTestId("exp-amount").fill("50k");
  await page.getByTestId("exp-paid-by").selectOption("owner");
  await page.getByTestId("exp-save").click();
  await page.waitForURL(/\/expenses\/4$/);
  await expect(page.getByTestId("exp-detail-amount")).toHaveText("Rs 50,000");
  await expect(page.getByText("Me directly")).toBeVisible();
});

test("dashboard shows the four headline numbers and alerts", async () => {
  await page.goto("/");
  expect(await stat("stat-given")).toBe("Rs 8 Lakh");
  expect(await stat("stat-spent")).toBe("Rs 8.45 Lakh");
  // 8,00,000 given - 6,25,000 - 1,00,000 paid by brother. The owner-paid fee does not count.
  expect(await stat("stat-cash")).toBe("Rs 75,000");
  expect(await stat("stat-outstanding")).toBe("Rs 70,000");
  await expect(page.getByTestId("current-stage")).toHaveText("Foundation (Bunyaad)");
  // Foundation spent 7,95,000 against 6,00,000.
  await expect(page.getByTestId("stage-row-2")).toContainText("Over budget");
  await expect(page.getByTestId("attention")).toContainText("Over budget: Foundation (Bunyaad)");
  await expect(page.getByTestId("nudge-recon")).toBeVisible();
  await expect(page.getByTestId("nudge-backup")).toBeVisible();
  await expect(page.getByTestId("pending-list")).toContainText("Bahawal Bricks");
  await expect(page.getByTestId("pending-list")).toContainText("Ali Traders");
  await expect(page.getByTestId("top-materials")).toContainText("Cement, 500 bag");
  await expect(page.getByTestId("chart-monthly")).toBeVisible();
  await expect(page.getByTestId("chart-cumulative")).toBeVisible();
  await expect(page.getByTestId("chart-categories")).toContainText("Materials (Saman)");
  await expect(page.getByTestId("projection")).toContainText("Projected final cost by stages");
  await expect(page.getByTestId("recent")).toContainText("Map approval fee");
});

test("pending payments: pay the remaining bricks balance", async () => {
  await page.goto("/payments");
  await expect(page.getByTestId("pending-total-value")).toHaveText("Rs 70,000");
  await expect(page.getByTestId("pending-row-3")).toContainText("Overdue");
  await page.getByTestId("pay-open-2").click();
  await expect(page.getByTestId("pay-amount-2")).toHaveValue("40000");
  await page.getByTestId("pay-amount-2").fill("50000");
  await page.getByTestId("pay-save-2").click();
  await expect(page.locator('p[role="alert"]')).toContainText("more than the Rs 40,000 still owed");
  await page.getByTestId("pay-amount-2").fill("40000");
  await page.getByTestId("pay-save-2").click();
  await toast("Payment of Rs 40,000 recorded. Fully paid now.");
  await expect(page.getByTestId("pending-total-value")).toHaveText("Rs 30,000");
  await expect(page.getByTestId("pending-row-2")).toHaveCount(0);
  await page.getByTestId("group-payee").click();
  await expect(page.getByText("Rs 30,000 owed")).toBeVisible();
});

test("reconciliation with a gap, adjustment, reverse and restore", async () => {
  await page.goto("/reconcile");
  await expect(page.getByTestId("recon-expected-value")).toHaveText("Rs 35,000");
  await page.getByTestId("recon-reported").fill("30000");
  await page.getByTestId("recon-adjust").check();
  await page.getByTestId("recon-reason").selectOption("counting_error");
  await page.getByTestId("recon-adj-note").fill("Rs 5,000 given to mistri as advance, not recorded");
  await page.getByTestId("recon-save").click();
  await toast("Reconciled. Gap of Rs 5,000 adjusted.");
  await expect(page.getByTestId("recon-expected-value")).toHaveText("Rs 30,000");
  await expect(page.getByTestId("recon-table")).toContainText("Adjusted");
  await expect(page.getByTestId("gap-trend")).toBeVisible();

  // Reverse the adjustment.
  await page.getByTestId("reverse-1").click();
  await page.getByTestId("reverse-1-yes").click();
  await toast("Moved to Trash");
  await expect(page.getByTestId("recon-expected-value")).toHaveText("Rs 35,000");
  await expect(page.getByTestId("recon-table")).toContainText("Rs 5,000 open");

  // Restore it from Trash.
  await page.goto("/settings/trash");
  await page.getByTestId("restore-adjustment-1").click();
  await toast("Restored.");
  await page.goto("/reconcile");
  await expect(page.getByTestId("recon-expected-value")).toHaveText("Rs 30,000");
  await page.goto("/");
  await expect(page.getByTestId("nudge-recon")).toHaveCount(0);
  await expect(page.getByTestId("last-recon")).toContainText("adjusted");
});

test("contractor agreement per sq ft, planned installment and payment", async () => {
  await page.goto("/contractors");
  await page.getByTestId("contractor-name").fill("Ustad Rafiq");
  await page.getByTestId("contractor-trade").selectOption("mason");
  await page.getByTestId("contractor-save").click();
  await page.waitForURL(/\/contractors\/1$/);
  await page.getByTestId("new-agreement").click();
  await page.getByTestId("ag-scope").fill("Grey structure labour, ground floor");
  await page.getByTestId("ag-stage").selectOption("3");
  await page.getByTestId("ag-pricing").selectOption("per_sqft");
  await page.getByTestId("ag-rate").fill("450");
  await page.getByTestId("ag-qty").fill("2250");
  await expect(page.getByTestId("agreement-form")).toContainText("Rate x quantity = Rs 10,12,500");
  await page.getByTestId("ag-save").click();
  await page.waitForURL(/\/agreements\/1$/);
  await expect(page.getByTestId("ag-remaining-value")).toHaveText("Rs 10,12,500");

  // Plan an installment that is already due.
  await page.getByTestId("sched-date").fill(d(2) < TODAY ? d(2) : TODAY);
  await page.getByTestId("sched-amount").fill("2 lakh");
  await page.getByTestId("sched-save").click();
  await toast("Planned installment added.");
  await page.goto("/");
  await expect(page.getByTestId("attention")).toContainText("Ustad Rafiq");

  // Pay it (paid by me), against the plan.
  await page.goto("/agreements/1");
  const form = page.getByTestId("installment-form");
  await page.getByTestId("inst-amount").fill("200000");
  await form.locator('select[name="paidBy"]').selectOption("owner");
  await form.locator('select[name="scheduleId"]').selectOption({ index: 1 });
  await page.getByTestId("inst-save").click();
  await toast("Installment of Rs 2,00,000 recorded.");
  await expect(page.getByTestId("ag-paid-value")).toHaveText("Rs 2,00,000");
  await expect(page.getByTestId("ag-remaining-value")).toHaveText("Rs 8,12,500");
  await expect(page.getByTestId("schedule")).toContainText("Paid");
  await page.getByTestId("ag-progress").fill("25");
  await page.getByTestId("ag-progress-save").click();
  await toast("Progress set to 25%.");
  await page.goto("/");
  await expect(page.getByTestId("attention")).not.toContainText("Ustad Rafiq");
  // Owner-paid installment leaves the brother's cash unchanged.
  expect(await stat("stat-cash")).toBe("Rs 30,000");
});

test("labour log creates a labour expense with a live total", async () => {
  await page.goto("/funds");
  await page.getByTestId("fund-amount").fill("100000");
  await page.getByTestId("fund-save").click();
  await toast("Saved: Rs 1,00,000 given");

  await page.goto("/labour");
  await page.getByTestId("lab-from").fill(d(6));
  await page.getByTestId("lab-to").fill(TODAY);
  await page.getByTestId("lab-stage").selectOption("2");
  await page.getByTestId("lab-count-0").fill("2");
  await page.getByTestId("lab-days-0").fill("6");
  await page.getByTestId("lab-count-1").fill("4");
  await page.getByTestId("lab-days-1").fill("6");
  await expect(page.getByTestId("lab-total")).toHaveText("Rs 66,000");
  await page.getByTestId("lab-save").click();
  await toast("Labour log saved: Rs 66,000.");
  await expect(page.getByTestId("labour-table")).toContainText("Rs 66,000");
  await expect(page.getByTestId("labour-weekly")).toBeVisible();
  await expect(page.getByTestId("labour-monthly")).toContainText("Rs 66,000");
  await page.goto("/");
  // 30,000 + 1,00,000 - 66,000
  expect(await stat("stat-cash")).toBe("Rs 64,000");
});

test("material usage and a physical count", async () => {
  await page.goto("/materials");
  await expect(page.getByTestId("onsite-Cement")).toHaveText("500");
  await expect(page.getByTestId("onsite-Bricks")).toHaveText("10,000");
  await page.getByTestId("usage-material").selectOption({ label: "Cement (bag)" });
  await page.getByTestId("usage-qty").fill("400");
  await page.getByTestId("usage-save").click();
  await toast("Recorded 400 bag of Cement used.");
  await expect(page.getByTestId("onsite-Cement")).toHaveText("100");
  await page.getByTestId("count-material").selectOption({ label: "Cement (bag)" });
  await page.getByTestId("count-qty").fill("90");
  await page.getByTestId("count-save").click();
  await toast("Counted 90 bag. 10 bag less than expected");
  await expect(page.getByTestId("onsite-Cement")).toHaveText("90");
  await expect(page.getByTestId("stock-Cement")).toContainText("10 short of estimate");
});

test("receipt inbox: upload, create an expense from it, attach another", async () => {
  await page.goto("/receipts");
  await page.getByTestId("inbox-file").setInputFiles({ name: "parchi-trolley.png", mimeType: "image/png", buffer: PNG });
  await page.getByTestId("inbox-upload").click();
  await toast("1 receipt added to the inbox.");
  await expect(page.getByTestId("receipt-grid")).toContainText("parchi-trolley.png");
  await page.getByRole("link", { name: "Create expense" }).first().click();
  await page.waitForURL(/receipt=/);
  await expect(page.getByText("From inbox: parchi-trolley.png")).toBeVisible();
  await page.getByTestId("exp-category").selectOption({ label: "Transport (Karaya)" });
  await page.getByTestId("exp-stage").selectOption("");
  await page.getByTestId("exp-description").fill("Tractor trolley karaya");
  await page.getByTestId("exp-amount").fill("3000");
  await page.getByTestId("exp-save").click();
  await page.waitForURL(/\/expenses\/\d+$/);
  await expect(page.getByTestId("receipts-card")).toContainText("Receipts (1)");
  const img = page.getByTestId("receipts-card").locator("img").first();
  await expect(img).toBeVisible();
  const res = await page.request.get((await img.getAttribute("src"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");

  // Attach a second photo directly on the expense.
  await page.getByTestId("attach-file").setInputFiles({ name: "second.png", mimeType: "image/png", buffer: PNG });
  await page.getByTestId("attach-save").click();
  await toast("Receipt attached.");
  await expect(page.getByTestId("receipts-card")).toContainText("Receipts (2)");
  await page.goto("/receipts");
  await expect(page.getByText("Inbox is empty")).toBeVisible();
});

test("editing an expense keeps an edit history", async () => {
  await page.goto("/expenses/4/edit");
  await page.getByTestId("exp-amount").fill("55000");
  await page.getByTestId("exp-save").click();
  await page.waitForURL(/\/expenses\/4$/);
  await expect(page.getByTestId("exp-detail-amount")).toHaveText("Rs 55,000");
  await expect(page.getByTestId("history")).toContainText("Edited");
  await expect(page.getByTestId("history")).toContainText("amount");
  await expect(page.getByTestId("history")).toContainText("50,000");
  await expect(page.getByTestId("history")).toContainText("55,000");
  // Fully paid single payment follows the new amount.
  await expect(page.getByTestId("exp-remaining")).toHaveText("Rs 0");
});

test("delete moves to Trash and restore brings it back", async () => {
  await page.goto("/expenses/3");
  await page.getByTestId("exp-delete").click();
  await page.getByTestId("exp-delete-yes").click();
  await page.waitForURL(/\/expenses$/);
  await expect(page.getByTestId("expense-table")).not.toContainText("Sand, 2 trolleys");
  await page.goto("/payments");
  await expect(page.getByText("Nothing is owed.")).toBeVisible();
  await page.goto("/settings/trash");
  await expect(page.getByTestId("trash-expense-3")).toBeVisible();
  await page.getByTestId("restore-expense-3").click();
  await toast("Restored.");
  await page.goto("/payments");
  await expect(page.getByTestId("pending-total-value")).toHaveText("Rs 30,000");
});

test("expense filters, totals, saved filter and column chooser", async () => {
  await page.goto("/expenses");
  await expect(page.getByTestId("expense-totals")).toContainText("7 expenses");
  await page.getByTestId("filter-status").selectOption("unpaid");
  await page.getByTestId("filter-apply").click();
  await expect(page.getByTestId("expense-table").locator("tbody tr")).toHaveCount(1);
  await expect(page.getByTestId("total-remaining")).toHaveText("Rs 30,000");
  await page.getByTestId("preset-name").fill("Udhaar");
  await page.getByTestId("preset-save").click();
  await toast('Filter "Udhaar" saved.');
  await page.goto("/expenses");
  await page.getByTestId("preset-link").filter({ hasText: "Udhaar" }).click();
  await expect(page).toHaveURL(/status=unpaid/);
  await expect(page.getByTestId("expense-table").locator("tbody tr")).toHaveCount(1);

  await page.goto("/expenses?stage=2");
  await expect(page.getByTestId("expense-totals")).toContainText("4 expenses");

  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("checkbox", { name: "Vendor" }).uncheck();
  await expect(page.locator('th[data-col="vendor"]')).toBeHidden();
  await page.getByRole("checkbox", { name: "Vendor" }).check();
  await expect(page.locator('th[data-col="vendor"]')).toBeVisible();
});

test("global search finds vendors and expenses", async () => {
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search" }).fill("Ali");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/search\?q=Ali/);
  const r = page.getByTestId("search-results");
  await expect(r).toContainText("Vendors (1)");
  await expect(r).toContainText("Ali Traders");
  await expect(r).toContainText("Cement, Maple Leaf");
  await page.goto("/vendors/1");
  await expect(page.getByTestId("vendor-owed-value")).toHaveText("Rs 30,000");
  await expect(page.getByTestId("vendor-statement")).toContainText("Payment (Cash) for Cement, Maple Leaf");
});

test("category budget overrun appears in Needs attention; stage filter narrows the dashboard", async () => {
  await page.goto("/budgets");
  await page.getByTestId("cat-budget-5").fill("1000");
  await page.getByTestId("cat-budget-save-5").click();
  await toast("Category budget saved.");
  await page.goto("/");
  await expect(page.getByTestId("attention")).toContainText("Over budget: Transport (Karaya)");

  await page.getByTestId("dash-stage").selectOption("3");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.waitForURL(/stage=3/);
  expect(await stat("stat-spent")).toBe("Rs 2 Lakh");
  await expect(page.getByTestId("budget-progress")).toContainText("Grey Structure");
  await expect(page.getByTestId("budget-progress")).toContainText("5% used");
});

test("reports: monthly, stage, and printing", async () => {
  await page.goto(`/reports?type=monthly&month=${TODAY.slice(0, 7)}`);
  await expect(page.getByTestId("rep-funds-value")).toHaveText("Rs 9,00,000");
  // 6,25,000 + 1,40,000 + 30,000 + 55,000 + 2,00,000 + 66,000 + 3,000
  await expect(page.getByTestId("rep-spent-value")).toHaveText("Rs 11,19,000");
  await expect(page.getByTestId("rep-closing-value")).toHaveText("Rs 61,000");
  await page.goto("/reports?type=stage");
  await expect(page.getByTestId("report-stage")).toContainText("Foundation (Bunyaad)");
  await expect(page.getByTestId("report-stage")).toContainText("Rs 8,61,000");
  await page.goto("/reports?type=vendor&vendorId=2");
  await expect(page.getByTestId("report-vendor")).toContainText("Bahawal Bricks");
  await page.goto("/reports?type=contractor&agreementId=1");
  await expect(page.getByTestId("report-contractor")).toContainText("Rs 8,12,500");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.locator(".print-only").first()).toBeVisible();
  await page.emulateMedia({ media: "screen" });
});

test("Excel exports contain every sheet and the data", async () => {
  await page.goto("/reports");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-ledger").click()]);
  expect(download.suggestedFilename()).toMatch(/^ghar-hisaab-ledger-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile((await download.path())!);
  const names = wb.worksheets.map((w) => w.name);
  for (const n of ["Project", "Funds", "Expenses", "Payments", "Vendors", "Contractors", "Agreements", "Reconciliations", "Adjustments", "Labour", "Material usage", "Stock counts", "Stages and budgets"]) expect(names).toContain(n);
  expect(wb.getWorksheet("Expenses")!.rowCount).toBe(1 + 7);
  expect(wb.getWorksheet("Funds")!.rowCount).toBe(1 + 3);

  await page.goto("/expenses?status=unpaid");
  const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-expenses").click()]);
  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.readFile((await dl2.path())!);
  expect(wb2.getWorksheet("Expenses")!.rowCount).toBe(2);
});

test("backup to folder, change data, restore from the backup", async () => {
  await page.goto("/settings/backup");
  await page.getByTestId("backup-now").click();
  await toast(/Backup saved to .*ghar-hisaab-backup-/);
  await page.reload();
  await expect(page.getByTestId("backup-list").locator("tbody tr")).toHaveCount(1);

  // Download a backup zip and check its contents.
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-download").click()]);
  const zipPath = (await download.path())!;
  const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
  expect(Object.keys(zip.files)).toContain("app.db");
  expect(Object.keys(zip.files)).toContain("manifest.json");
  expect(Object.keys(zip.files).filter((f) => f.startsWith("receipts/") && !f.endsWith("/"))).toHaveLength(2);

  // A change made after the backup...
  await page.goto("/funds");
  await page.getByTestId("fund-amount").fill("999999");
  await page.getByTestId("fund-save").click();
  await toast("Saved: Rs 9,99,999 given");
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 18,99,999");

  // ...is undone by restoring from the folder backup.
  await page.goto("/settings/backup");
  const row = page.getByTestId("backup-list").locator("tbody tr").last();
  await row.getByRole("button", { name: "Restore" }).click();
  await row.getByPlaceholder("Type RESTORE").fill("RESTORE");
  await row.getByRole("button", { name: "Restore" }).click();
  await toast(/Restored \d+ tables and 2 receipts/);
  await page.goto("/funds");
  await expect(page.getByTestId("funds-total-value")).toHaveText("Rs 9,00,000");
  // A safety backup was made before restoring.
  await page.goto("/settings/backup");
  await expect(page.getByTestId("backup-list")).toContainText("before-restore");

  // Restore by uploading the downloaded zip also works, and requires confirmation.
  await page.getByTestId("restore-file").setInputFiles(zipPath);
  await page.getByTestId("restore-submit").click();
  await expect(page.locator('p[role="alert"]')).toContainText("Type RESTORE to confirm");
  await page.getByTestId("restore-confirm").fill("RESTORE");
  await page.getByTestId("restore-submit").click();
  await toast(/Restored \d+ tables and 2 receipts/);
  await page.goto("/");
  expect(await stat("stat-cash")).toBe("Rs 61,000");
  // Receipts still load after restore.
  await page.goto("/expenses/7");
  const src = await page.getByTestId("receipts-card").locator("img").first().getAttribute("src");
  expect((await page.request.get(src!)).status()).toBe(200);
});

test("PIN lock protects the app", async () => {
  await page.goto("/settings");
  await page.getByTestId("pin-new").fill("12");
  await page.getByTestId("pin-confirm").fill("12");
  await page.getByTestId("pin-save").click();
  await expect(page.locator('p[role="alert"]')).toContainText("PIN must be 4 to 8 digits.");
  await page.getByTestId("pin-new").fill("4821");
  await page.getByTestId("pin-confirm").fill("4821");
  await page.getByTestId("pin-save").click();
  await toast("PIN set.");
  await page.getByTestId("lock-now").click();
  await page.waitForURL(/\/unlock$/);
  // Data is not reachable while locked.
  await page.goto("/expenses");
  await expect(page).toHaveURL(/\/unlock$/);
  expect((await page.request.get("/api/export/ledger")).status()).toBe(401);
  await page.getByTestId("unlock-pin").fill("0000");
  await page.getByTestId("unlock-submit").click();
  await expect(page.locator('p[role="alert"]')).toContainText("Wrong PIN.");
  await page.getByTestId("unlock-pin").fill("4821");
  await page.getByTestId("unlock-submit").click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/settings");
  await page.getByTestId("pin-clear-current").fill("4821");
  await page.getByTestId("pin-clear").click();
  await toast("PIN removed.");
  await expect(page.getByTestId("lock-now")).toHaveCount(0);
});

test("permanent delete from Trash", async () => {
  await page.goto("/funds");
  const row = page.getByTestId("funds-table").locator("tbody tr").first();
  await row.getByRole("button", { name: "Delete" }).click();
  await row.getByRole("button", { name: "Yes" }).click();
  await toast("Moved to Trash");
  await page.goto("/settings/trash");
  const item = page.getByTestId("trash-table").locator("tbody tr").filter({ hasText: "Fund" }).first();
  await item.getByRole("button", { name: "Delete forever" }).click();
  await item.getByRole("button", { name: "Yes" }).click();
  await toast("Deleted permanently.");
  await expect(page.getByText("Trash is empty.")).toBeVisible();
  void MONTH_START;
});

test("collective expense: one slip with many items, each with its own category", async () => {
  // The items of a real handwritten slip, in Urdu as written on it.
  const slip: [string, string][] = [
    ["اینٹ", "58500"],
    ["ریت", "4250"],
    ["اینٹ کی مزدوری", "11000"],
    ["سیمنٹ", "5000"],
    ["سیمنٹ", "5000"],
    ["کرایہ", "1000"],
    ["چائے", "1000"],
    ["سریا", "11800"],
    ["سیمنٹ بجری", "10550"],
    ["مزدوری", "8000"],
  ];
  await page.goto("/expenses/new");
  await page.getByRole("link", { name: /Add collective expense/ }).click();
  await page.waitForURL(/\/expenses\/collective\/new$/);
  await page.getByTestId("col-date").fill(d(1));
  await page.getByTestId("col-title").fill("Slip from Zahid");
  for (const [i, [desc, amt]] of slip.entries()) {
    await page.getByTestId(`col-desc-${i}`).fill(desc);
    await page.getByTestId(`col-amount-${i}`).fill(amt);
  }
  // Categories are guessed from the Urdu words.
  await expect(page.getByTestId("col-sub-0").locator("option:checked")).toContainText("Bricks");
  await expect(page.getByTestId("col-cat-2").locator("option:checked")).toContainText("Labour");
  await expect(page.getByTestId("col-cat-5").locator("option:checked")).toContainText("Transport");
  await expect(page.getByTestId("col-cat-6").locator("option:checked")).toContainText("Miscellaneous");
  await expect(page.getByTestId("col-total")).toHaveText("Rs 1,16,100");
  // Cross-check against the total written on the slip.
  await page.getByTestId("col-slip-total").fill("116000");
  await expect(page.getByTestId("col-slip-check")).toContainText("Off by Rs 100");
  await page.getByTestId("col-slip-total").fill("116100");
  await expect(page.getByTestId("col-slip-check")).toContainText("Matches the slip");
  await page.getByTestId("col-receipts").setInputFiles({ name: "slip.png", mimeType: "image/png", buffer: PNG });
  await page.getByTestId("col-save").click();
  await toast("Saved: Slip from Zahid, 10 items, Rs 1,16,100.");
  await page.waitForURL(/\/expenses\/collective\/\d+$/);
  const url = page.url();
  await expect(page.getByTestId("col-detail-total")).toHaveText("Rs 1,16,100");
  await expect(page.getByTestId("col-items").locator("tbody tr")).toHaveCount(10);

  // Each item is a normal expense, linked back to its slip, with the slip photo.
  await page.goto("/expenses?kind=collective");
  await expect(page.getByTestId("expense-totals")).toContainText("10 expenses");
  await expect(page.getByTestId("total-amount")).toHaveText("Rs 1,16,100");
  await page.getByTestId("expense-table").getByRole("link", { name: "سریا" }).click();
  await expect(page.getByTestId("exp-group-link")).toContainText("Slip from Zahid");
  await expect(page.getByTestId("receipts-card").locator("img")).toHaveCount(1);

  // Editing: remove the tea, correct the sand.
  await page.goto(url + "/edit");
  await page.getByRole("button", { name: "Remove item 7" }).click();
  await page.getByTestId("col-amount-1").fill("4500");
  await page.getByTestId("col-save").click();
  await toast(/Collective expense updated: Rs 1,15,350\. 1 removed item/);
  await expect(page.getByTestId("col-detail-total")).toHaveText("Rs 1,15,350");
  await expect(page.getByTestId("col-items").locator("tbody tr")).toHaveCount(9);
  await expect(page.getByTestId("history")).toContainText("Edited");

  // Deleting the slip moves every item to Trash; restoring brings back only those.
  await page.getByTestId("col-delete").click();
  await page.getByTestId("col-delete-yes").click();
  await page.waitForURL(/\/expenses\/collective$/);
  await expect(page.getByText("No collective expenses yet.")).toBeVisible();
  await page.goto("/expenses?kind=collective");
  await expect(page.getByTestId("expense-totals")).toContainText("0 expenses");
  await page.goto("/settings/trash");
  const row = page.getByTestId("trash-table").locator("tbody tr").filter({ hasText: "Collective expense" });
  await expect(row).toContainText("Rs 1,15,350");
  await row.getByRole("button", { name: "Restore" }).click();
  await toast("Restored.");
  // The tea removed earlier stays in Trash.
  await expect(page.getByTestId("trash-table")).toContainText("چائے");
  await page.goto("/expenses/collective");
  await expect(page.getByTestId("collective-table")).toContainText("Rs 1,15,350");
});

test("responsive layouts fit phones, tablets and desktop without page overflow", async ({ browser }, testInfo) => {
  const routes = ["/", "/funds", "/funds/1", "/expenses", "/expenses?status=unpaid", "/expenses/new", "/expenses/1", "/expenses/1/edit", "/expenses/collective", "/expenses/collective/new", "/expenses/collective/1", "/expenses/collective/1/edit", "/payments", "/reconcile", "/budgets", "/contractors", "/contractors/1", "/agreements/1", "/vendors", "/vendors/1", "/labour", "/labour/1", "/materials", "/receipts", "/reports", "/settings", "/settings/categories", "/settings/backup", "/settings/trash", "/search?q=Ali"];
  const issues: string[] = [];
  for (const width of [320, 375, 390, 430, 640, 768, 1024, 1440]) {
    const mobile = await browser.newPage({ viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: true });
    mobile.on("pageerror", (e) => issues.push(`${width}px: ${e.message}`));
    for (const route of routes) {
      const response = await mobile.goto(route);
      expect(response?.status(), route).toBe(200);
      await expect(mobile.locator("main h1")).toBeVisible();
      const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) issues.push(`${width}px ${route}: ${overflow}px overflow`);
      if (width < 768) {
        const small = await mobile.locator('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea').evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().height > 0 && (el.getBoundingClientRect().height < 44 || parseFloat(getComputedStyle(el).fontSize) < 16)).length);
        if (small) issues.push(`${width}px ${route}: ${small} small form controls`);
      }
      if (width === 390 && ["/", "/expenses/new", "/expenses/collective/new", "/labour"].includes(route)) {
        await testInfo.attach(`phone-${route.replaceAll("/", "-") || "dashboard"}`, { body: await mobile.screenshot({ fullPage: true }), contentType: "image/png" });
      }
    }
    await mobile.close();
  }
  expect(issues).toEqual([]);
});

test("phone touch navigation and stacked item forms work", async ({ browser }) => {
  const mobile = await browser.newPage({ viewport: { width: 320, height: 480 }, isMobile: true, hasTouch: true });
  await mobile.goto("/");
  const menu = mobile.getByRole("button", { name: "Menu", exact: true });
  await menu.tap();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await mobile.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Settings", exact: true }).tap();
  await expect(mobile).toHaveURL(/\/settings$/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await mobile.getByTestId("add-menu").tap();
  await mobile.getByRole("menuitem", { name: "Collective expense (slip)", exact: true }).tap();
  await expect(mobile).toHaveURL(/\/expenses\/collective\/new$/);
  await mobile.getByTestId("col-title").fill("Mobile slip");
  for (const [i, [description, amount]] of [["Cement", "1000"], ["Sand", "2000"]].entries()) {
    await mobile.getByTestId(`col-desc-${i}`).fill(description);
    await mobile.getByTestId(`col-amount-${i}`).fill(amount);
  }
  await expect(mobile.getByTestId("col-total")).toHaveText("Rs 3,000");
  // Every field of the stacked form fits without horizontal swiping.
  const outside = await mobile.getByTestId("col-lines").locator("input:not([type=hidden]), select, button").evaluateAll((els) => els.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < 0 || r.right > document.documentElement.clientWidth); }).length);
  expect(outside).toBe(0);
  await mobile.getByTestId("col-save").tap();
  await expect(mobile).toHaveURL(/\/expenses\/collective\/\d+$/);
  await expect(mobile.getByTestId("col-detail-total")).toHaveText("Rs 3,000");
  await mobile.goto("/labour");
  await mobile.getByTestId("lab-count-0").fill("2");
  await mobile.getByTestId("lab-days-0").fill("3");
  await expect(mobile.getByTestId("lab-total")).toHaveText("Rs 15,000");
  await mobile.getByTestId("lab-save").tap();
  await expect(mobile.getByRole("status").filter({ hasText: "Labour log saved: Rs 15,000." })).toBeVisible();
  await mobile.goto("/settings");
  await mobile.getByTestId("pin-new").fill("4821");
  await mobile.getByTestId("pin-confirm").fill("4821");
  await mobile.getByTestId("pin-save").tap();
  await expect(mobile.getByTestId("lock-now")).toBeVisible();
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await mobile.getByTestId("lock-now").tap();
  await expect(mobile).toHaveURL(/\/unlock$/);
  await mobile.getByTestId("unlock-pin").fill("4821");
  await mobile.getByTestId("unlock-submit").tap();
  await expect(mobile).toHaveURL(/\/$/);
  await mobile.goto("/settings");
  await mobile.getByTestId("pin-clear-current").fill("4821");
  await mobile.getByTestId("pin-clear").tap();
  await expect(mobile.getByTestId("lock-now")).toHaveCount(0);
  await mobile.close();
});
