import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

let page: Page;

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function toast(p: Page, text: string | RegExp) {
  await expect(p.getByRole("status").filter({ hasText: text }).first()).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("dialog", (dlg) => dlg.dismiss());
});

test.afterAll(async () => {
  await page.close();
});

test("theme switcher toggles Light, Dark and System and persists across reload", async () => {
  await page.goto("/");
  await page.getByTestId("theme-dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.getByTestId("theme-light").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByTestId("theme-system").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
});

test("Quick Log slide-over drawer logs Expense, Fund, and Labour without page navigation", async () => {
  await page.goto("/vendors");
  await page.getByTestId("quick-log-trigger").click();
  const drawer = page.getByTestId("quick-log-drawer");
  await expect(drawer).toBeVisible();

  await page.getByTestId("quick-exp-amount").fill("1500");
  await page.getByTestId("quick-exp-description").fill("Quick Log Site Hardware");
  await page.getByTestId("quick-exp-toggle-qty").click();
  await expect(page.getByTestId("quick-exp-vendor")).toBeVisible();
  await page.getByTestId("quick-exp-toggle-receipt").click();
  await expect(page.getByTestId("quick-exp-note")).toBeVisible();
  await page.getByTestId("quick-exp-save").click();
  await toast(page, "Saved: Quick Log Site Hardware, Rs 1,500.");
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/vendors$/);

  // Alt+F keyboard shortcut opens drawer on Give cash tab.
  await page.keyboard.press("Alt+f");
  await expect(drawer).toBeVisible();
  await expect(page.getByTestId("quick-fund-amount")).toBeVisible();
  await page.getByTestId("quick-fund-amount").fill("25000");
  await page.getByTestId("quick-fund-save").click();
  await toast(page, "Saved: Rs 25,000 given");
  await expect(drawer).toBeHidden();

  // Labour tab inside Quick Log.
  await page.getByTestId("quick-log-trigger").click();
  await page.getByTestId("quick-tab-labour").click();
  await page.getByTestId("quick-lab-count-0").fill("1");
  await expect(page.getByTestId("quick-lab-total")).toContainText("Rs ");
  await page.getByTestId("quick-lab-save").click();
  await toast(page, /Labour log saved:/);
  await expect(drawer).toBeHidden();
});

test("ExpenseForm quick-amount chips and smart progressive disclosure", async () => {
  await page.goto("/expenses/new");
  // Materials auto-expands Section 2 (Vendor, Quantity & Stock).
  await expect(page.getByTestId("exp-quantity")).toBeVisible();

  // Non-material category collapses Section 2 cleanly until expanded.
  await page.getByTestId("exp-category").selectOption({ label: "Transport (Karaya)" });
  await expect(page.getByTestId("exp-quantity")).toHaveCount(0);
  await page.getByRole("button", { name: /\+ Add vendor, quantity, stock tracking/ }).click();
  await expect(page.getByTestId("exp-vendor")).toBeVisible();

  // Quick amount additive chips.
  await page.getByRole("button", { name: "+5k", exact: true }).click();
  await expect(page.getByTestId("exp-amount")).toHaveValue("5000");
  await page.getByRole("button", { name: "+10k", exact: true }).click();
  await expect(page.getByTestId("exp-amount")).toHaveValue("15000");
});

test("Expenses quick-filter chips and collapsible More filters", async () => {
  await page.goto("/expenses");
  await expect(page.getByTestId("expense-table")).toContainText("Quick Log Site Hardware");

  await page.getByRole("link", { name: "Paid by Me" }).click();
  await expect(page).toHaveURL(/paidBy=owner/);
  await expect(page.locator("details[open]")).toHaveCount(1);

  await page.getByRole("link", { name: "All", exact: true }).click();
  await expect(page).toHaveURL(/\/expenses$/);
});

test("Guided 3-step Reconcile live gap preview responds as cash is typed", async () => {
  await page.goto("/reconcile");
  let expected = Number((await page.getByTestId("recon-expected-value").innerText()).replace(/[^0-9-]/g, ""));
  if (expected <= 1000) {
    const topUp = 50000 - expected;
    await page.keyboard.press("Alt+f");
    await page.getByTestId("quick-fund-amount").fill(String(topUp));
    await page.getByTestId("quick-fund-save").click();
    await toast(page, /Saved:/);
    await expect(page.getByTestId("recon-expected-value")).toHaveText("Rs 50,000");
    expected = 50000;
  }

  await page.getByTestId("recon-reported").fill(String(expected));
  await expect(page.getByTestId("recon-form")).toContainText("Matches exactly!");

  await page.getByTestId("recon-reported").fill(String(expected - 500));
  await expect(page.getByTestId("recon-form")).toContainText("Short by Rs 500");
  await expect(page.getByTestId("recon-form").getByRole("link", { name: "Log a missed expense" })).toBeVisible();

  await page.getByTestId("recon-reported").fill(String(expected + 500));
  await expect(page.getByTestId("recon-form")).toContainText("Extra Rs 500");
});

test("Parchi Split Workbench zooms, rotates, logs & links directly from Receipts", async () => {
  await page.goto("/receipts");
  await page.getByTestId("inbox-file").setInputFiles({ name: "parchi-workbench.png", mimeType: "image/png", buffer: PNG });
  await page.getByTestId("inbox-upload").click();
  await toast(page, "1 receipt added to the inbox.");

  const wb = page.getByTestId("parchi-workbench");
  await expect(wb).toBeVisible();
  await wb.getByRole("button", { name: "Zoom in" }).click();
  await expect(wb).toContainText("125%");
  await wb.getByRole("button", { name: "Rotate 90°" }).click();
  await wb.getByRole("button", { name: "Reset" }).click();
  await expect(wb).toContainText("100%");

  await wb.locator('input[name="description"]').fill("Workbench Nails & Wire");
  await wb.locator('input[name="amount"]').fill("2500");
  await wb.getByRole("button", { name: "Save & Open" }).click();
  await page.waitForURL(/\/expenses\/\d+$/);
  await expect(page.getByTestId("receipts-card")).toContainText("Receipts (1)");

  // Upload a second receipt and link it to the expense via Link to Existing Expense search.
  await page.goto("/receipts");
  await page.getByTestId("inbox-file").setInputFiles({ name: "parchi-link-existing.png", mimeType: "image/png", buffer: PNG });
  await page.getByTestId("inbox-upload").click();
  await toast(page, "1 receipt added to the inbox.");

  const wb2 = page.getByTestId("parchi-workbench");
  await wb2.getByRole("tab", { name: "Link to Existing Expense" }).click();
  await wb2.getByLabel("Filter recent expenses").fill("Workbench Nails");
  await wb2.getByRole("button", { name: /Workbench Nails & Wire/ }).first().click();
  await wb2.getByRole("button", { name: "Link receipt" }).click();
  await toast(page, "Receipt linked to expense.");
  await expect(page.getByText("Inbox is empty")).toBeVisible();
});

test("Mobile bottom nav and Quick Log drawer work cleanly at 390px and 320px without overflow", async ({ browser }, testInfo) => {
  for (const width of [390, 320]) {
    const mobile = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
    await mobile.goto("/");
    const fab = mobile.getByTestId("mobile-quick-log");
    await expect(fab).toBeVisible();

    const overflowHome = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflowHome).toBeLessThanOrEqual(1);

    await fab.tap();
    await expect(mobile.getByTestId("quick-log-drawer")).toBeVisible();
    const overflowDrawer = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflowDrawer).toBeLessThanOrEqual(1);
    await mobile.getByTestId("quick-log-close").tap();
    await expect(mobile.getByTestId("quick-log-drawer")).toBeHidden();

    await mobile.getByRole("button", { name: "More", exact: true }).tap();
    await expect(mobile.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();

    await mobile.goto("/expenses");
    const overflowExp = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflowExp).toBeLessThanOrEqual(1);

    if (width === 390) {
      await testInfo.attach("hisabflow-mobile-expenses", { body: await mobile.screenshot({ fullPage: true }), contentType: "image/png" });
    }
    await mobile.close();
  }

  // Attach desktop light & dark dashboard + receipts workbench screenshots for visual inspection.
  await page.goto("/");
  await testInfo.attach("hisabflow-desktop-dashboard", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  await page.getByTestId("theme-dark").click();
  await testInfo.attach("hisabflow-desktop-dark", { body: await page.screenshot({ fullPage: false }), contentType: "image/png" });
  await page.getByTestId("theme-system").click();
});
