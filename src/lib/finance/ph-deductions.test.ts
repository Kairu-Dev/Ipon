import { describe, it, expect } from "vitest";
import { estimatePhNetIncome } from "./ph-deductions";

describe("estimatePhNetIncome", () => {
  it("returns zeros for zero, negative, or non-finite gross income", () => {
    expect(estimatePhNetIncome(0)).toEqual({
      grossMonthly: 0,
      sssEmployee: 0,
      philHealthEmployee: 0,
      pagIbigEmployee: 0,
      withholdingTax: 0,
      totalDeductions: 0,
      estimatedNetMonthly: 0,
    });
    expect(estimatePhNetIncome(-5000)).toEqual({
      grossMonthly: 0,
      sssEmployee: 0,
      philHealthEmployee: 0,
      pagIbigEmployee: 0,
      withholdingTax: 0,
      totalDeductions: 0,
      estimatedNetMonthly: 0,
    });
    expect(estimatePhNetIncome(Number.NaN)).toEqual({
      grossMonthly: 0,
      sssEmployee: 0,
      philHealthEmployee: 0,
      pagIbigEmployee: 0,
      withholdingTax: 0,
      totalDeductions: 0,
      estimatedNetMonthly: 0,
    });
  });

  it("applies statutory minimum floors on low gross salaries", () => {
    const res = estimatePhNetIncome(4000);
    expect(res.sssEmployee).toBe(250);
    expect(res.philHealthEmployee).toBe(250);
    expect(res.pagIbigEmployee).toBe(80);
    expect(res.totalDeductions).toBe(580);
    expect(res.estimatedNetMonthly).toBe(3420);

    const micro = estimatePhNetIncome(1500);
    expect(micro.pagIbigEmployee).toBe(15);
  });

  it("computes accurate employee deductions for a typical ₱25,000 salary", () => {
    const res = estimatePhNetIncome(25000);
    expect(res.sssEmployee).toBe(1250);
    expect(res.philHealthEmployee).toBe(625);
    expect(res.pagIbigEmployee).toBe(200);
    expect(res.withholdingTax).toBe(0);
    expect(res.totalDeductions).toBe(2075);
    expect(res.estimatedNetMonthly).toBe(22925);
  });

  it("caps SSS, PhilHealth, and Pag-IBIG at statutory ceilings for high salaries", () => {
    const res = estimatePhNetIncome(150000);
    expect(res.sssEmployee).toBe(1750);
    expect(res.philHealthEmployee).toBe(2500);
    expect(res.pagIbigEmployee).toBe(200);
    expect(res.totalDeductions).toBe(4450);
    expect(res.estimatedNetMonthly).toBe(145550);
  });

  it("includes optional withholding tax and clamps net income at 0", () => {
    const res = estimatePhNetIncome(40000, 2500);
    expect(res.sssEmployee).toBe(1750);
    expect(res.philHealthEmployee).toBe(1000);
    expect(res.pagIbigEmployee).toBe(200);
    expect(res.withholdingTax).toBe(2500);
    expect(res.totalDeductions).toBe(5450);
    expect(res.estimatedNetMonthly).toBe(34550);

    const overTaxed = estimatePhNetIncome(5000, 10000);
    expect(overTaxed.estimatedNetMonthly).toBe(0);
  });
});
