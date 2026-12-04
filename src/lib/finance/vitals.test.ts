import { describe, expect, it } from "vitest";
import {
  computeFinancialHealthScore,
  computeLifestyleCreep,
  computeMonthEndForecast,
  computePlanVsActual,
  computeSahodCycleSplit,
  computeVitalSigns,
} from "./vitals";

describe("computePlanVsActual", () => {
  it("falls back to Balanced 50/30/20 when no activePreset is provided", () => {
    const result = computePlanVsActual({
      transactions: [
        { type: "expense", amount: 15000, category: "Food & Groceries", entryKind: "standard" },
        { type: "expense", amount: 9000, category: "Entertainment", entryKind: "standard" },
        { type: "expense", amount: 6000, category: "Savings", entryKind: "standard" },
      ],
      totalSaved: 6000,
      totalIncome: 30000,
      plannedNetIncome: 0,
      categoryBucketMap: {
        "Food & Groceries": "need",
        Entertainment: "want",
        Savings: "save",
      },
      activePreset: null,
    });

    expect(result.isBaselineFallback).toBe(true);
    expect(result.presetName).toBe("Balanced 50/30/20");
    expect(result.basisAmount).toBe(30000);

    const needRow = result.buckets.find((b) => b.kind === "need");
    const wantRow = result.buckets.find((b) => b.kind === "want");
    const saveRow = result.buckets.find((b) => b.kind === "save");

    expect(needRow).toMatchObject({
      targetPct: 50,
      actualPct: 50,
      actualAmount: 15000,
      targetAmount: 15000,
      variancePct: 0,
    });
    expect(wantRow).toMatchObject({
      targetPct: 30,
      actualPct: 30,
      actualAmount: 9000,
    });
    expect(saveRow).toMatchObject({
      targetPct: 20,
      actualPct: 20,
      actualAmount: 6000,
    });
    expect(result.verdict).toBeTruthy();
  });

  it("uses plannedNetIncome over totalIncome when configured and supports custom preset buckets", () => {
    const result = computePlanVsActual({
      transactions: [
        { type: "expense", amount: 20000, category: "Housing", entryKind: "standard" },
        { type: "expense", amount: 8000, category: "Debt Payment", entryKind: "standard" },
        { type: "expense", amount: 4000, category: "Coffee", entryKind: "standard" },
      ],
      totalSaved: 8000,
      totalIncome: 35000,
      plannedNetIncome: 40000,
      categoryBucketMap: {
        Housing: "need",
        "Debt Payment": "debt",
        Coffee: "want",
      },
      activePreset: {
        name: "Debt Crusher",
        buckets: [
          { key: "needs", kind: "need", label: "Needs", pct: 45 },
          { key: "wants", kind: "want", label: "Wants", pct: 15 },
          { key: "debt", kind: "debt", label: "Debt Payoff", pct: 25 },
          { key: "save", kind: "save", label: "Savings", pct: 15 },
        ],
      },
    });

    expect(result.isBaselineFallback).toBe(false);
    expect(result.presetName).toBe("Debt Crusher");
    expect(result.basisAmount).toBe(40000);
    expect(result.buckets.find((b) => b.kind === "need")?.actualPct).toBe(50);
    expect(result.buckets.find((b) => b.kind === "need")?.variancePct).toBe(5);
    expect(result.buckets.find((b) => b.kind === "debt")?.actualPct).toBe(20);
    expect(result.buckets.find((b) => b.kind === "save")?.actualPct).toBe(20);
  });

  it("handles zero basis income without NaN", () => {
    const result = computePlanVsActual({
      transactions: [],
      totalSaved: 0,
      totalIncome: 0,
      plannedNetIncome: 0,
      categoryBucketMap: {},
      activePreset: null,
    });

    expect(result.basisAmount).toBe(0);
    for (const row of result.buckets) {
      expect(row.actualPct).toBe(0);
      expect(Number.isFinite(row.variancePct)).toBe(true);
    }
  });
});

describe("computeVitalSigns & computeFinancialHealthScore", () => {
  it("computes vitals with 6-month runway target for freelance and redistributes weights when DTI is unconfigured", () => {
    const vitals = computeVitalSigns({
      savingsRate: 22,
      liquidSavings: 90000,
      monthlyEssentialSpend: 20000,
      incomeType: "freelance",
      budgetComparison: [
        { category: "Food", spent: 4000, limit: 5000, pct: 80, status: "normal" },
        { category: "Bills", spent: 6000, limit: 6000, pct: 100, status: "warning" },
        { category: "Wants", spent: 4000, limit: 3000, pct: 133, status: "exceeded" },
      ],
      grossMonthlyIncome: undefined,
      plannedNetIncome: 45000,
      monthlyDebtPayments: undefined,
    });

    expect(vitals.savingsRatePct).toBe(22);
    expect(vitals.emergencyRunwayMonths).toBe(4.5);
    expect(vitals.emergencyRunwayTargetMonths).toBe(6);
    expect(vitals.budgetAdherencePct).toBe(67);
    expect(vitals.dtiPct).toBeNull();

    const score = computeFinancialHealthScore(vitals);
    expect(score.score).toBeGreaterThanOrEqual(65);
    expect(score.score).toBeLessThanOrEqual(100);
    expect(score.scoreOutOf10).toBe(Math.round((score.score / 10) * 10) / 10);
    expect(score.dtiIncluded).toBe(false);
    expect(["Needs Attention", "Building", "Steady", "Strong"]).toContain(score.band);
  });

  it("includes DTI in Health Score when debt payments and income are configured and penalizes high debt (>43%)", () => {
    const baseInput = {
      savingsRate: 20,
      liquidSavings: 60000,
      monthlyEssentialSpend: 20000,
      incomeType: "salaried" as const,
      budgetComparison: [
        { category: "Food", spent: 4000, limit: 5000, pct: 80, status: "normal" as const },
      ],
      grossMonthlyIncome: 50000,
      plannedNetIncome: 42000,
    };

    const lowDebt = computeFinancialHealthScore(
      computeVitalSigns({ ...baseInput, monthlyDebtPayments: 5000 })
    );
    const highDebt = computeFinancialHealthScore(
      computeVitalSigns({ ...baseInput, monthlyDebtPayments: 25000 })
    );

    expect(lowDebt.dtiIncluded).toBe(true);
    expect(highDebt.dtiIncluded).toBe(true);
    expect(lowDebt.score).toBeGreaterThan(highDebt.score);
  });

  it("returns null emergencyRunwayMonths when monthlyEssentialSpend is 0", () => {
    const vitals = computeVitalSigns({
      savingsRate: 15,
      liquidSavings: 30000,
      monthlyEssentialSpend: 0,
      incomeType: "salaried",
      budgetComparison: [],
    });

    expect(vitals.emergencyRunwayMonths).toBeNull();
    expect(vitals.budgetAdherencePct).toBeNull();
    expect(vitals.dtiPct).toBeNull();

    const score = computeFinancialHealthScore(vitals);
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(score.score).toBeLessThanOrEqual(100);
  });
});

describe("computeMonthEndForecast & computeSahodCycleSplit & computeLifestyleCreep", () => {
  it("projects month-end spending and flags categories on pace to exceed limit", () => {
    const forecast = computeMonthEndForecast({
      isCurrentCycle: true,
      totalExpenses: 15000,
      budgetComparison: [
        { category: "Food", spent: 4500, limit: 6000, pct: 75, status: "normal" },
        { category: "Bills", spent: 3000, limit: 8000, pct: 38, status: "normal" },
      ],
      referenceDate: "2026-11-15",
    });

    expect(forecast).not.toBeNull();
    expect(forecast!.daysElapsed).toBe(15);
    expect(forecast!.daysInMonth).toBe(30);
    expect(forecast!.projectedTotalExpenses).toBe(30000);
    expect(forecast!.projectedOverages).toHaveLength(1);
    expect(forecast!.projectedOverages[0].category).toBe("Food");
    expect(forecast!.projectedOverages[0].projectedSpent).toBe(9000);
  });

  it("returns null forecast when not current cycle", () => {
    expect(
      computeMonthEndForecast({
        isCurrentCycle: false,
        totalExpenses: 15000,
        budgetComparison: [],
        referenceDate: "2026-10-31",
      })
    ).toBeNull();
  });

  it("splits standard expenses into 1st-15th and 16th-end sahod cutoffs", () => {
    const split = computeSahodCycleSplit([
      { type: "expense", amount: 2500, category: "Food", date: "2026-11-05", entryKind: "standard" },
      { type: "expense", amount: 1500, category: "Transport", date: "2026-11-15", entryKind: "standard" },
      { type: "expense", amount: 5000, category: "Rent", date: "2026-11-16", entryKind: "standard" },
      { type: "expense", amount: 3000, category: "Savings", date: "2026-11-20", entryKind: "standard" },
      { type: "expense", amount: 9000, category: "Transfer", date: "2026-11-18", entryKind: "transfer" },
    ]);

    expect(split.firstHalfSpent).toBe(4000);
    expect(split.secondHalfSpent).toBe(5000);
    expect(split.firstHalfSharePct).toBe(44);
    expect(split.secondHalfSharePct).toBe(56);
  });

  it("detects lifestyle creep when expense growth exceeds income growth", () => {
    const creep = computeLifestyleCreep({
      currentIncome: 44000,
      previousIncome: 40000, // +10%
      currentExpenses: 32500,
      previousExpenses: 25000, // +30%
    });

    expect(creep).not.toBeNull();
    expect(creep!.incomeGrowthPct).toBe(10);
    expect(creep!.expenseGrowthPct).toBe(30);
    expect(creep!.creepGapPct).toBe(20);
    expect(creep!.hasCreep).toBe(true);

    expect(
      computeLifestyleCreep({
        currentIncome: 40000,
        previousIncome: 0,
        currentExpenses: 20000,
        previousExpenses: 15000,
      })
    ).toBeNull();
  });
});
