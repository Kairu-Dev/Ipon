import { describe, expect, it } from "vitest";
import {
  evaluateTips,
  MAX_VISIBLE_TIPS,
  MIN_TXS_FOR_DATA_TIPS,
  TIP_RULES,
  type TipEngineContext,
} from "./tips";

function makeBaseContext(overrides?: Partial<TipEngineContext>): TipEngineContext {
  return {
    referenceDate: "2026-11-15",
    transactionCount: 12,
    totalIncome: 40000,
    totalExpenses: 26000,
    totalSaved: 8000,
    categories: [
      {
        category: "Food & Dining",
        spent: 8000,
        previousSpent: 6000,
        sharePct: 31,
        deltaPct: 33,
      },
    ],
    budgetComparison: [
      { category: "Food & Dining", spent: 8000, limit: 6000, pct: 133, status: "exceeded" },
      { category: "Transport", spent: 2800, limit: 3000, pct: 93, status: "warning" },
    ],
    vitals: {
      savingsRatePct: 20,
      savingsRateTargetPct: 20,
      liquidSavings: 60000,
      monthlyEssentialSpend: 20000,
      emergencyRunwayMonths: 3,
      emergencyRunwayTargetMonths: 3,
      budgetAdherencePct: 50,
      budgetsWithinLimit: 1,
      totalBudgets: 2,
      dtiPct: null,
      dtiBasisAmount: 40000,
      monthlyDebtPayments: null,
    },
    healthScore: {
      score: 72,
      scoreOutOf10: 7.2,
      band: "Steady",
      dtiIncluded: false,
      pillars: [],
    },
    planVsActual: {
      presetName: "Balanced 50/30/20",
      isBaselineFallback: true,
      basisAmount: 40000,
      buckets: [
        {
          key: "needs",
          kind: "need",
          label: "Needs",
          targetPct: 50,
          actualPct: 45,
          variancePct: -5,
          targetAmount: 20000,
          actualAmount: 18000,
          varianceAmount: -2000,
        },
        {
          key: "wants",
          kind: "want",
          label: "Wants",
          targetPct: 30,
          actualPct: 20,
          variancePct: -10,
          targetAmount: 12000,
          actualAmount: 8000,
          varianceAmount: -4000,
        },
        {
          key: "save",
          kind: "save",
          label: "Savings",
          targetPct: 20,
          actualPct: 20,
          variancePct: 0,
          targetAmount: 8000,
          actualAmount: 8000,
          varianceAmount: 0,
        },
      ],
      verdict: "On track",
    },
    forecast: null,
    cycleSplit: {
      firstHalfSpent: 16000,
      secondHalfSpent: 10000,
      firstHalfSharePct: 62,
      secondHalfSharePct: 38,
    },
    lifestyleCreep: null,
    leaks: {
      recurringSubscriptions: [],
      smallPurchaseLeaks: { count: 0, total: 0, averageAmount: 0 },
      feeLeaks: { count: 0, total: 0 },
      totalEstimatedMonthlyLeak: 0,
    },
    hasActivePreset: true,
    hasGoals: true,
    ...overrides,
  };
}

describe("evaluateTips", () => {
  it("contains at least 25 deterministic rules in the catalog", () => {
    expect(TIP_RULES.length).toBeGreaterThanOrEqual(25);
    expect(MAX_VISIBLE_TIPS).toBe(3);
    expect(MIN_TXS_FOR_DATA_TIPS).toBe(3);
  });

  it("caps surfaced tips at 3 and ranks high severity ahead of medium and positive", () => {
    const ctx = makeBaseContext({
      vitals: {
        savingsRatePct: 2,
        savingsRateTargetPct: 20,
        liquidSavings: 5000,
        monthlyEssentialSpend: 20000,
        emergencyRunwayMonths: 0.3,
        emergencyRunwayTargetMonths: 3,
        budgetAdherencePct: 0,
        budgetsWithinLimit: 0,
        totalBudgets: 2,
        dtiPct: 48,
        dtiBasisAmount: 40000,
        monthlyDebtPayments: 19200,
      },
      leaks: {
        recurringSubscriptions: [
          {
            merchant: "Netflix",
            normalizedKey: "netflix",
            category: "Entertainment",
            averageAmount: 549,
            monthsDetected: 3,
            occurrences: 3,
          },
        ],
        smallPurchaseLeaks: { count: 14, total: 2400, averageAmount: 171 },
        feeLeaks: { count: 6, total: 150 },
        totalEstimatedMonthlyLeak: 1400,
      },
    });

    const tips = evaluateTips(ctx, []);
    expect(tips).toHaveLength(3);
    expect(tips[0].severity).toBe("high");
    for (const tip of tips) {
      expect(tip.whyTriggered.length).toBeGreaterThan(5);
      expect(tip.cooldownDays).toBeGreaterThan(0);
    }
  });

  it("suppresses data-dependent surge/leak tips when transactionCount < 3", () => {
    const ctx = makeBaseContext({
      transactionCount: 1,
      totalIncome: 0,
      totalExpenses: 500,
      totalSaved: 0,
      hasActivePreset: false,
      hasGoals: false,
    });

    const tips = evaluateTips(ctx, []);
    expect(tips.length).toBeLessThanOrEqual(3);
    expect(tips.some((t) => t.id === "category-surge")).toBe(false);
    expect(tips.some((t) => t.id === "fee-leaks")).toBe(false);
  });

  it("filters active dismissed rules and promotes the next eligible tip, then re-enables after cooldown expires", () => {
    const ctx = makeBaseContext({
      vitals: {
        savingsRatePct: 2,
        savingsRateTargetPct: 20,
        liquidSavings: 5000,
        monthlyEssentialSpend: 20000,
        emergencyRunwayMonths: 0.3,
        emergencyRunwayTargetMonths: 3,
        budgetAdherencePct: 0,
        budgetsWithinLimit: 0,
        totalBudgets: 2,
        dtiPct: 48,
        dtiBasisAmount: 40000,
        monthlyDebtPayments: 19200,
      },
    });

    const initial = evaluateTips(ctx, []);
    const firstId = initial[0].id;

    const afterDismiss = evaluateTips(ctx, [
      { ruleId: firstId, expiresAt: "2026-11-30" },
    ]);
    expect(afterDismiss.some((t) => t.id === firstId)).toBe(false);
    expect(afterDismiss).toHaveLength(3);

    const afterExpiry = evaluateTips(ctx, [
      { ruleId: firstId, expiresAt: "2026-11-15" },
    ]);
    expect(afterExpiry[0].id).toBe(firstId);
  });
});
