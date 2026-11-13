import { describe, expect, it } from "vitest";
import {
  brotherBalance,
  budgetHealth,
  derivePaymentStatus,
  labourManDays,
  labourTotal,
  materialOnSite,
  projectByBurnRate,
  projectByStages,
  remaining,
  stockFlag,
} from "../../lib/calc";
import { axisPkr, parseAmount, pkr, shortPkr } from "../../lib/format";
import { addDays, daysBetween, fmtDate, isISODate, lastDayOfMonth, monthRange, weekStart } from "../../lib/dates";
import { diffFields } from "../../lib/audit";

describe("money formatting", () => {
  it("uses Pakistani digit grouping", () => {
    expect(pkr(125000)).toBe("Rs 1,25,000");
    expect(pkr(12345678)).toBe("Rs 1,23,45,678");
    expect(pkr(0)).toBe("Rs 0");
    expect(pkr(-5000)).toBe("-Rs 5,000");
  });
  it("shortens to lakh and crore", () => {
    expect(shortPkr(1250000)).toBe("Rs 12.5 Lakh");
    expect(shortPkr(12500000)).toBe("Rs 1.25 Cr");
    expect(shortPkr(99999)).toBe("Rs 99,999");
    expect(axisPkr(250000)).toBe("2.5L");
  });
});

describe("parseAmount", () => {
  it.each([
    ["125000", 125000],
    ["1,25,000", 125000],
    ["12.5 lakh", 1250000],
    ["12.5L", 1250000],
    ["2 lac", 200000],
    ["50k", 50000],
    ["1.2 crore", 12000000],
    ["1.2cr", 12000000],
    ["Rs 5,000", 5000],
    ["  700 ", 700],
  ])("parses %s", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });
  it.each(["", "abc", "-5", "12 lakhs extra", "1..2"])("rejects %s", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe("payments", () => {
  it("derives status from paid amount", () => {
    expect(derivePaymentStatus(1000, 1000)).toBe("paid");
    expect(derivePaymentStatus(1000, 1200)).toBe("paid");
    expect(derivePaymentStatus(1000, 400)).toBe("partial");
    expect(derivePaymentStatus(1000, 0)).toBe("credit");
    expect(remaining(1000, 400)).toBe(600);
    expect(remaining(1000, 1200)).toBe(0);
  });
  it("computes the cash with brother", () => {
    expect(brotherBalance({ given: 500000, brotherPaid: 320000, adjustments: 5000 })).toBe(175000);
  });
});

describe("budget health", () => {
  it("is amber at 80% and red above 100%", () => {
    expect(budgetHealth(100, 79)).toBe("ok");
    expect(budgetHealth(100, 80)).toBe("warn");
    expect(budgetHealth(100, 100)).toBe("warn");
    expect(budgetHealth(100, 101)).toBe("over");
    expect(budgetHealth(0, 0)).toBe("none");
    expect(budgetHealth(0, 10)).toBe("over");
  });
});

describe("projections", () => {
  it("uses actual for complete stages and max(budget, actual) for open ones", () => {
    const v = projectByStages(
      [
        { budget: 100, spent: 90, status: "complete" },
        { budget: 200, spent: 250, status: "in_progress" },
        { budget: 300, spent: 0, status: "not_started" },
      ],
      15,
      0,
    );
    expect(v).toBe(90 + 250 + 300 + 15);
  });
  it("falls back to total budget when stages have no budget", () => {
    expect(projectByStages([{ budget: 0, spent: 50, status: "in_progress" }], 0, 1000)).toBe(1000);
    expect(projectByStages([{ budget: 0, spent: 5000, status: "in_progress" }], 0, 1000)).toBe(5000);
  });
  it("projects by burn rate", () => {
    const r = projectByBurnRate({ spent: 1_000_000, startDate: "2026-01-01", today: "2026-05-01", targetEndDate: "2026-09-01" });
    expect(r).not.toBeNull();
    // About 4 months elapsed and 4 months left: roughly double.
    expect(r!.projected).toBeGreaterThan(1_950_000);
    expect(r!.projected).toBeLessThan(2_050_000);
    expect(projectByBurnRate({ spent: 1, startDate: null, today: "2026-05-01", targetEndDate: "2026-09-01" })).toBeNull();
  });
});

describe("labour", () => {
  it("totals lines and man-days", () => {
    const lines = [
      { role: "Mistri", count: 2, days: 6, rate: 2500 },
      { role: "Mazdoor", count: 4, days: 6, rate: 1500 },
    ];
    expect(labourTotal(lines)).toBe(2 * 6 * 2500 + 4 * 6 * 1500);
    expect(labourManDays(lines)).toBe(36);
  });
});

describe("material stock", () => {
  const purchases = [
    { date: "2026-03-01", quantity: 10000 },
    { date: "2026-04-01", quantity: 5000 },
  ];
  const usages = [{ date: "2026-03-15", quantity: 7000 }];
  it("subtracts usage from purchases", () => {
    expect(materialOnSite({ purchases, usages })).toEqual({ purchased: 15000, used: 7000, onSite: 8000 });
  });
  it("uses the latest physical count as baseline", () => {
    const r = materialOnSite({ purchases, usages, lastCount: { date: "2026-03-20", counted: 2500 } });
    // 2,500 counted on 20 March plus 5,000 bought on 1 April.
    expect(r.onSite).toBe(7500);
  });
  it("respects an as-of date", () => {
    expect(materialOnSite({ purchases, usages, asOf: "2026-03-31" }).onSite).toBe(3000);
  });
  it("flags suspicious stock", () => {
    expect(stockFlag(100, 120, -20)).toBe("negative");
    expect(stockFlag(100, 10, 90)).toBe("high");
    expect(stockFlag(100, 70, 30)).toBe("ok");
    expect(stockFlag(100, 0, 100)).toBe("ok");
  });
});

describe("dates", () => {
  it("handles ISO dates", () => {
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(daysBetween("2026-10-01", "2026-10-21")).toBe(20);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(fmtDate("2026-10-21")).toBe("21 Oct 2026");
    expect(lastDayOfMonth("2026-02")).toBe("2026-02-28");
    expect(monthRange("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(weekStart("2026-10-21")).toBe("2026-10-19");
  });
});

describe("audit diff", () => {
  it("lists changed fields only", () => {
    expect(diffFields({ amount: 100, note: "a", updatedAt: 1 }, { amount: 200, note: "a", updatedAt: 2 })).toEqual([{ field: "amount", from: 100, to: 200 }]);
  });
});
