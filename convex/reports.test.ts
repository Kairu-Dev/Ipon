/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { getReport } from "./reports";
import { getTotals } from "./transactions";

const getHandler = (fn: any) => fn._handler || fn;

function createMockReportCtx({
  transactions = [] as any[],
  budgets = [] as any[],
  goals = [] as any[],
  paydayCycle = "15th & 30th",
  clerkId = "clerk_user_1",
} = {}) {
  const tables: Record<string, any[]> = {
    users: [
      {
        _id: "users_1",
        clerkId,
        name: "Test User",
        paydayCycle,
      },
    ],
    transactions,
    budgets,
    goals,
  };

  return {
    auth: {
      getUserIdentity: async () => ({ subject: clerkId }),
    },
    db: {
      get: async (id: string) => {
        for (const rows of Object.values(tables)) {
          const found = rows.find((r) => r._id === id);
          if (found) return found;
        }
        return null;
      },
      query: (table: string) => {
        let rows = [...(tables[table] || [])];
        const chain = {
          withIndex: (_name: string, fn?: (q: any) => any) => {
            if (fn) {
              const eqs: Array<[string, any]> = [];
              const gtes: Array<[string, any]> = [];
              const ltes: Array<[string, any]> = [];
              const qObj = {
                eq: (k: string, v: any) => {
                  eqs.push([k, v]);
                  return qObj;
                },
                gte: (k: string, v: any) => {
                  gtes.push([k, v]);
                  return qObj;
                },
                lte: (k: string, v: any) => {
                  ltes.push([k, v]);
                  return qObj;
                },
              };
              fn(qObj);
              rows = rows.filter(
                (r) =>
                  eqs.every(([k, v]) => r[k] === v) &&
                  gtes.every(([k, v]) => r[k] >= v) &&
                  ltes.every(([k, v]) => r[k] <= v)
              );
            }
            return chain;
          },
          order: () => chain,
          take: async (limit: number) => rows.slice(0, limit),
          collect: async () => rows,
          unique: async () => rows[0] ?? null,
        };
        return chain;
      },
    },
  };
}

describe("convex/reports", () => {
  it("matches getTotals figures for the same month and computes comparison period, categories, budget vs actual, weekday, payment methods, top merchants, and goal pace", async () => {
    const txs = [
      {
        _id: "tx_1",
        userId: "users_1",
        type: "income",
        title: "Salary Payout",
        amount: 30000,
        category: "Salary",
        paymentMethod: "Bank Transfer",
        date: "2026-11-05",
      },
      {
        _id: "tx_2",
        userId: "users_1",
        type: "expense",
        title: "Jollibee",
        amount: 450,
        category: "Food & Dining",
        paymentMethod: "GCash",
        date: "2026-11-10",
      },
      {
        _id: "tx_3",
        userId: "users_1",
        type: "expense",
        title: "Jollibee",
        amount: 550,
        category: "Food & Dining",
        paymentMethod: "GCash",
        date: "2026-11-12",
      },
      {
        _id: "tx_4",
        userId: "users_1",
        type: "expense",
        title: "Goal Deposit: Emergency Fund",
        amount: 5000,
        category: "Savings",
        paymentMethod: "Main Savings",
        date: "2026-11-15",
        goalId: "goal_1",
      },
      // Previous period (October 2026)
      {
        _id: "tx_prev_1",
        userId: "users_1",
        type: "expense",
        title: "Jollibee",
        amount: 500,
        category: "Food & Dining",
        paymentMethod: "Cash",
        date: "2026-10-10",
      },
    ];

    const budgets = [
      {
        _id: "b_1",
        userId: "users_1",
        category: "Food & Dining",
        monthlyLimit: 800,
        month: "2026-11",
      },
    ];

    const goals = [
      {
        _id: "goal_1",
        userId: "users_1",
        name: "Emergency Fund",
        icon: "shield",
        targetAmount: 20000,
        savedAmount: 5000,
        deadline: "2027-02-28",
        isCompleted: false,
      },
    ];

    const ctx = createMockReportCtx({ transactions: txs, budgets, goals });

    const dashTotals = await getHandler(getTotals)(ctx as any, {
      month: "2026-11",
    });

    const report = await getHandler(getReport)(ctx as any, {
      from: "2026-11-01",
      to: "2026-11-30",
    });

    // Must match dashboard getTotals
    expect(report.summary.totalIncome).toBe(dashTotals.totalIncome);
    expect(report.summary.totalExpenses).toBe(dashTotals.totalExpenses);
    expect(report.summary.totalSaved).toBe(dashTotals.totalSaved);
    expect(report.summary.netBalance).toBe(dashTotals.remainingBalance);

    // Category breakdown with delta vs previous period (1000 vs 500 = +100%)
    expect(report.categories).toHaveLength(1);
    expect(report.categories[0]).toMatchObject({
      category: "Food & Dining",
      spent: 1000,
      previousSpent: 500,
      deltaPct: 100,
    });

    // Budget vs actual (1000 spent vs 800 limit -> 125%, exceeded)
    expect(report.budgetComparison[0]).toMatchObject({
      category: "Food & Dining",
      spent: 1000,
      limit: 800,
      pct: 125,
      status: "exceeded",
    });

    // Top merchants
    expect(report.topMerchants[0]).toMatchObject({
      merchant: "Jollibee",
      spent: 1000,
      count: 2,
    });

    // Payment method split
    expect(report.paymentMethods[0]).toMatchObject({
      paymentMethod: "GCash",
      spent: 1000,
      sharePct: 100,
    });

    // Goal pace
    expect(report.goalPace[0]).toMatchObject({
      name: "Emergency Fund",
      savedAmount: 5000,
      targetAmount: 20000,
      progressPct: 25,
    });
  });

  it("handles empty data cleanly without NaN or division-by-zero", async () => {
    const ctx = createMockReportCtx({ transactions: [], budgets: [], goals: [] });
    const report = await getHandler(getReport)(ctx as any, {
      from: "2026-11-01",
      to: "2026-11-30",
    });

    expect(report.summary.totalIncome).toBe(0);
    expect(report.summary.totalExpenses).toBe(0);
    expect(report.summary.savingsRate).toBe(0);
    expect(report.summary.safeToSpendPerDay).toBe(0);
    expect(report.categories).toEqual([]);
    expect(report.insights).toEqual([]);
  });

  it("sums persisted monthly budgets across multi-month ranges and divides past-period safeToSpendPerDay across the period span", async () => {
    const txs = [
      {
        _id: "tx_oct_in",
        userId: "users_1",
        type: "income",
        title: "Oct Salary",
        amount: 30000,
        category: "Salary",
        paymentMethod: "Bank Transfer",
        date: "2026-10-05",
      },
      {
        _id: "tx_oct_exp",
        userId: "users_1",
        type: "expense",
        title: "Oct Food",
        amount: 6000,
        category: "Food & Dining",
        paymentMethod: "Cash",
        date: "2026-10-12",
      },
    ];
    const budgets = [
      {
        _id: "b_oct",
        userId: "users_1",
        category: "Food & Dining",
        monthlyLimit: 5000,
        month: "2026-10",
      },
      {
        _id: "b_nov",
        userId: "users_1",
        category: "Food & Dining",
        monthlyLimit: 7000,
        month: "2026-11",
      },
    ];

    const ctx = createMockReportCtx({ transactions: txs, budgets, goals: [] });
    // Multi-month query spanning 2026-10-01 to 2026-11-30
    const multiMonth = await getHandler(getReport)(ctx as any, {
      from: "2026-10-01",
      to: "2026-11-30",
    });

    // Food & Dining budget across Oct (5000) + Nov (7000) = 12000
    expect(multiMonth.budgetComparison[0].limit).toBe(12000);

    // Past period (2026-10-01 to 2026-10-31 = 31 days): net 24000 / 31 days = 774.19
    const pastMonth = await getHandler(getReport)(ctx as any, {
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(pastMonth.summary.daysLeft).toBe(31);
    expect(pastMonth.summary.safeToSpendPerDay).toBeCloseTo(774.19, 2);
  });
});
