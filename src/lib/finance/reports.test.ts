import { describe, it, expect } from "vitest";
import {
  calculateSafeToSpendPerDay,
  calculateSavingsMetrics,
  deriveReportInsights,
  formatReportTransactionsCsv,
  MIN_TRANSACTIONS_FOR_INSIGHTS,
  SURGE_DELTA_PCT_THRESHOLD,
  SURGE_MIN_SPENT_PHP,
  STRONG_SAVINGS_RATE_PCT,
} from "./reports";

describe("src/lib/finance/reports", () => {
  it("calculates safe-to-spend per day using remaining month days when no payday cycle is set", () => {
    // 2026-11-20 in a 30-day month -> 11 days left (inclusive of today: 30 - 20 + 1 = 11)
    const res = calculateSafeToSpendPerDay({
      totalIncome: 30000,
      totalExpenses: 12000,
      totalSaved: 5000,
      referenceDate: "2026-11-20",
    });

    // Net available = 30000 - 12000 - 5000 = 13000; 13000 / 11 = 1181.82
    expect(res.daysLeft).toBe(11);
    expect(res.safeToSpendPerDay).toBeCloseTo(1181.82, 2);
  });

  it("calculates safe-to-spend per day using next payday cycle milestone (15th / 30th)", () => {
    // On 2026-11-10 with "15th & 30th" cycle -> next cutoff is 15th -> 6 days left (10..15 inclusive)
    const res = calculateSafeToSpendPerDay({
      totalIncome: 15000,
      totalExpenses: 6000,
      totalSaved: 3000,
      paydayCycle: "15th & 30th",
      referenceDate: "2026-11-10",
    });

    expect(res.daysLeft).toBe(6);
    expect(res.safeToSpendPerDay).toBe(1000);
  });

  it("returns 0 safe-to-spend when net balance is negative or zero", () => {
    const res = calculateSafeToSpendPerDay({
      totalIncome: 5000,
      totalExpenses: 7000,
      totalSaved: 0,
      referenceDate: "2026-11-15",
    });

    expect(res.safeToSpendPerDay).toBe(0);
  });

  it("computes cycle progress for 1st & 15th semi-monthly cycle (first and second half)", () => {
    const firstHalf = calculateSafeToSpendPerDay({
      totalIncome: 15000,
      totalExpenses: 4000,
      totalSaved: 0,
      paydayCycle: "1st & 15th",
      referenceDate: "2026-11-05",
    });
    expect(firstHalf.dayOfCycle).toBe(5);
    expect(firstHalf.totalDaysInCycle).toBe(15);
    expect(firstHalf.daysLeft).toBe(11);
    expect(firstHalf.cycleProgressPct).toBe(33);
    expect(firstHalf.safeToSpendPerDay).toBe(1000);

    const secondHalf = calculateSafeToSpendPerDay({
      totalIncome: 15000,
      totalExpenses: 3000,
      totalSaved: 0,
      paydayCycle: "1st & 15th",
      referenceDate: "2026-11-20",
    });
    expect(secondHalf.dayOfCycle).toBe(5);
    expect(secondHalf.totalDaysInCycle).toBe(15);
    expect(secondHalf.daysLeft).toBe(11);
    expect(secondHalf.cycleProgressPct).toBe(33);
  });

  it("computes cycle progress for weekly and monthly/allowance cycles", () => {
    // 2026-11-18 is Wednesday (dow = 3) -> dayOfCycle = 4 of 7, daysLeft = 4
    const weekly = calculateSafeToSpendPerDay({
      totalIncome: 4000,
      totalExpenses: 0,
      totalSaved: 0,
      paydayCycle: "Weekly",
      referenceDate: "2026-11-18",
    });
    expect(weekly.dayOfCycle).toBe(4);
    expect(weekly.totalDaysInCycle).toBe(7);
    expect(weekly.daysLeft).toBe(4);
    expect(weekly.cycleProgressPct).toBe(57);

    const monthly = calculateSafeToSpendPerDay({
      totalIncome: 30000,
      totalExpenses: 0,
      totalSaved: 0,
      paydayCycle: "Monthly",
      referenceDate: "2026-11-15",
    });
    expect(monthly.dayOfCycle).toBe(15);
    expect(monthly.totalDaysInCycle).toBe(30);
    expect(monthly.daysLeft).toBe(16);
    expect(monthly.cycleProgressPct).toBe(50);
  });

  it("derives up to 3 rule-based insights and returns empty array when data is sparse", () => {
    const sparse = deriveReportInsights({
      transactionCount: 1,
      totalIncome: 1000,
      totalExpenses: 200,
      totalSaved: 0,
      savingsRate: 80,
      categories: [],
      budgetComparison: [],
    });
    expect(sparse).toEqual([]);

    const insights = deriveReportInsights({
      transactionCount: 12,
      totalIncome: 30000,
      totalExpenses: 18000,
      totalSaved: 6000,
      savingsRate: 20,
      categories: [
        {
          category: "Food & Dining",
          spent: 8500,
          previousSpent: 5000,
          sharePct: 47,
          deltaPct: 70,
        },
      ],
      budgetComparison: [
        {
          category: "Food & Dining",
          spent: 8500,
          limit: 6000,
          pct: 142,
          status: "exceeded",
        },
      ],
    });

    expect(insights.length).toBeGreaterThan(0);
    expect(insights.length).toBeLessThanOrEqual(3);
    expect(insights.join(" ")).toMatch(/Food & Dining/);
  });

  it("formats transactions into RFC-4180 CSV with proper quote escaping", () => {
    const csv = formatReportTransactionsCsv([
      {
        date: "2026-11-20",
        type: "expense",
        title: 'Jollibee, "Katipunan"',
        category: "Food & Dining",
        paymentMethod: "GCash",
        amount: 245.5,
        note: "Lunch, spicy",
      },
    ]);

    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("Date,Type,Title,Category,Payment Method,Amount (PHP),Note");
    expect(lines[1]).toBe(
      '2026-11-20,expense,"Jollibee, ""Katipunan""",Food & Dining,GCash,245.50,"Lunch, spicy"'
    );
  });

  it("computes true savingsRate from net goal savings and exposes netSurplusRate separately", () => {
    expect(MIN_TRANSACTIONS_FOR_INSIGHTS).toBe(3);
    expect(SURGE_DELTA_PCT_THRESHOLD).toBe(15);
    expect(SURGE_MIN_SPENT_PHP).toBe(300);
    expect(STRONG_SAVINGS_RATE_PCT).toBe(20);

    // Unspent cash with zero goal deposits -> 0% savingsRate, 38% netSurplusRate
    expect(calculateSavingsMetrics(40000, 25000, 0)).toEqual({
      savingsRate: 0,
      netSurplusRate: 38,
    });

    // Goal deposits of 8,000 on 40,000 earned income -> 20% savingsRate, 50% netSurplusRate
    expect(calculateSavingsMetrics(40000, 20000, 8000)).toEqual({
      savingsRate: 20,
      netSurplusRate: 50,
    });

    // Zero income -> 0% for both
    expect(calculateSavingsMetrics(0, 500, 0)).toEqual({
      savingsRate: 0,
      netSurplusRate: 0,
    });
  });
});
