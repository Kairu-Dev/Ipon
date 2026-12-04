import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  groupByDate,
  calculateMonthlyTotals,
  isStandardTransaction,
} from "./transactions";

describe("groupByDate", () => {
  beforeEach(() => {
    // Mock system time to 2026-10-24T12:00:00Z for consistent relative dates
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-24T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("groups transactions correctly with relative date labels", () => {
    const txs = [
      { _id: "1", date: "2026-10-24", amount: 100 },
      { _id: "2", date: "2026-10-24", amount: 200 },
      { _id: "3", date: "2026-10-23", amount: 50 },
      { _id: "4", date: "2026-10-22", amount: 10 }
    ];

    const result = groupByDate(txs);
    
    expect(result).toHaveLength(3);
    expect(result[0].dateLabel).toBe("Today, Oct 24");
    expect(result[0].transactions).toHaveLength(2);
    
    expect(result[1].dateLabel).toBe("Yesterday, Oct 23");
    expect(result[1].transactions).toHaveLength(1);
    
    expect(result[2].dateLabel).toBe("Oct 22");
    expect(result[2].transactions).toHaveLength(1);
  });

  it("returns empty array for empty input", () => {
    const result = groupByDate([]);
    expect(result).toHaveLength(0);
  });

  it("handles single transaction", () => {
    const txs = [
      { _id: "1", date: "2026-10-24", amount: 100 }
    ];

    const result = groupByDate(txs);
    expect(result).toHaveLength(1);
    expect(result[0].dateLabel).toBe("Today, Oct 24");
    expect(result[0].transactions).toHaveLength(1);
  });
});

describe("calculateMonthlyTotals", () => {
  it("excludes Savings from totalExpenses and totalIncome while accounting for net saved in remainingBalance", () => {
    const txs = [
      { type: "income" as const, amount: 30000, category: "Salary" },
      { type: "expense" as const, amount: 4000, category: "Food & Dining" },
      { type: "expense" as const, amount: 5000, category: "Savings" }, // goal deposit
      { type: "income" as const, amount: 1000, category: "Savings" }, // goal withdrawal
    ];

    const totals = calculateMonthlyTotals(txs);
    expect(totals.totalIncome).toBe(30000);
    expect(totals.totalExpenses).toBe(4000);
    expect(totals.totalSaved).toBe(4000);
    expect(totals.remainingBalance).toBe(22000);
    expect(totals.spentByCategory).toEqual({ "Food & Dining": 4000 });
  });

  it("excludes opening_balance, transfer, and reconciliation entries from monthly totals", () => {
    const txs = [
      { type: "income" as const, amount: 30000, category: "Salary", entryKind: "standard" as const },
      { type: "income" as const, amount: 15000, category: "Starting Balance", entryKind: "opening_balance" as const },
      { type: "expense" as const, amount: 5000, category: "Transfer", entryKind: "transfer" as const },
      { type: "income" as const, amount: 5000, category: "Transfer", entryKind: "transfer" as const },
      { type: "income" as const, amount: 1200, category: "Balance Reconciliation", entryKind: "reconciliation" as const },
      { type: "expense" as const, amount: 2500, category: "Food & Dining" },
    ];

    expect(isStandardTransaction(txs[0])).toBe(true);
    expect(isStandardTransaction(txs[1])).toBe(false);
    expect(isStandardTransaction(txs[2])).toBe(false);
    expect(isStandardTransaction(txs[4])).toBe(false);
    expect(isStandardTransaction(txs[5])).toBe(true);

    const totals = calculateMonthlyTotals(txs);
    expect(totals.totalIncome).toBe(30000);
    expect(totals.totalExpenses).toBe(2500);
    expect(totals.totalSaved).toBe(0);
    expect(totals.remainingBalance).toBe(27500);
    expect(totals.spentByCategory).toEqual({ "Food & Dining": 2500 });
  });
});
