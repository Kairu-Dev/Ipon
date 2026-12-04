/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import {
  dismissTip,
  getReport,
  getReportVitals,
  saveAuditSnapshot,
} from "./reports";
import { getTotals } from "./transactions";

const getHandler = (fn: any) => fn._handler || fn;

function createMockReportCtx({
  transactions = [] as any[],
  budgets = [] as any[],
  goals = [] as any[],
  categories = [] as any[],
  paymentMethods = [] as any[],
  tipDismissals = [] as any[],
  auditSnapshots = [] as any[],
  activityLogs = [] as any[],
  userOverrides = {} as Record<string, any>,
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
        ...userOverrides,
      },
    ],
    transactions,
    budgets,
    goals,
    categories,
    paymentMethods,
    tipDismissals,
    auditSnapshots,
    activityLogs,
  };
  let nextId = 1;

  return {
    tables,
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
      insert: async (table: string, doc: Record<string, any>) => {
        const id = `${table}_${nextId++}`;
        const row = { _id: id, ...doc };
        tables[table] = tables[table] || [];
        tables[table].push(row);
        return id;
      },
      patch: async (id: string, patch: Record<string, any>) => {
        for (const rows of Object.values(tables)) {
          const found = rows.find((r) => r._id === id);
          if (found) {
            Object.assign(found, patch);
            return;
          }
        }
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
          order: (dir: "asc" | "desc") => {
            if (dir === "desc") {
              rows = [...rows].reverse();
            }
            return chain;
          },
          take: async (limit: number) => rows.slice(0, limit),
          collect: async () => rows,
          first: async () => rows[0] ?? null,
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
    const phtNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const y = phtNow.getUTCFullYear();
    const m = phtNow.getUTCMonth() + 1;
    const pad = (n: number) => String(n).padStart(2, "0");
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const ctx = createMockReportCtx({ transactions: [], budgets: [], goals: [] });
    const report = await getHandler(getReport)(ctx as any, {
      from: `${y}-${pad(m)}-01`,
      to: `${y}-${pad(m)}-${pad(lastDay)}`,
    });

    expect(report.summary.totalIncome).toBe(0);
    expect(report.summary.totalExpenses).toBe(0);
    expect(report.summary.savingsRate).toBe(0);
    expect(report.summary.netSurplusRate).toBe(0);
    expect(report.summary.safeToSpendPerDay).toBe(0);
    expect(report.summary.isCurrentCycle).toBe(true);
    expect(report.categories).toEqual([]);
    expect(report.insights).toEqual([]);
  });

  it("sums persisted monthly budgets across multi-month ranges and hides safeToSpendPerDay on past/multi-month ranges", async () => {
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
    expect(multiMonth.summary.isCurrentCycle).toBe(false);
    expect(multiMonth.summary.safeToSpendPerDay).toBeNull();

    // Past period (2026-10-01 to 2026-10-31): safeToSpendPerDay is null, savingsRate is 0, netSurplusRate is 80
    const pastMonth = await getHandler(getReport)(ctx as any, {
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(pastMonth.summary.isCurrentCycle).toBe(false);
    expect(pastMonth.summary.safeToSpendPerDay).toBeNull();
    expect(pastMonth.summary.savingsRate).toBe(0);
    expect(pastMonth.summary.netSurplusRate).toBe(80);
  });

  // reports-vitals-audit-and-tips: include >90-day wallet history and scale plannedNetIncome across multi-month ranges
  it("computes full wallet history (>90 days) and scales plannedNetIncome across multi-month ranges in getReportVitals", async () => {
    const ctx = createMockReportCtx({
      userOverrides: { plannedNetIncome: 40000 },
      paymentMethods: [
        {
          _id: "pm_1",
          userId: "users_1",
          name: "GCash",
          openingBalance: 10000,
          openingBalanceDate: "2026-01-01",
        },
      ],
      transactions: [
        {
          _id: "tx_old_in",
          userId: "users_1",
          type: "income",
          title: "Old Bonus",
          amount: 50000,
          category: "Salary",
          paymentMethod: "GCash",
          date: "2026-02-01",
        },
        {
          _id: "tx_oct_need",
          userId: "users_1",
          type: "expense",
          title: "Rent Oct",
          amount: 20000,
          category: "Housing",
          paymentMethod: "GCash",
          date: "2026-10-05",
        },
        {
          _id: "tx_nov_need",
          userId: "users_1",
          type: "expense",
          title: "Rent Nov",
          amount: 20000,
          category: "Housing",
          paymentMethod: "GCash",
          date: "2026-11-05",
        },
        {
          _id: "tx_dec_need",
          userId: "users_1",
          type: "expense",
          title: "Rent Dec",
          amount: 20000,
          category: "Housing",
          paymentMethod: "GCash",
          date: "2026-12-01",
        },
      ],
      categories: [{ _id: "cat_1", userId: "users_1", name: "Housing", bucket: "need" }],
    });

    const result = await getHandler(getReportVitals)(ctx as any, {
      from: "2026-10-01",
      to: "2026-12-31",
    });

    expect(result).not.toBeNull();
    // 10000 opening + 50000 Feb inflow - 60000 Oct-Dec outflows = 0 (would be -50000 if Feb inflow were dropped)
    expect(result.walletSummary.totalWalletBalance).toBe(0);
    // 3 months * 40000 plannedNetIncome = 120000 basis; 60000 needs = 50% (not 150%)
    expect(result.planVsActual.basisAmount).toBe(120000);
    const needBucket = result.planVsActual.buckets.find((b: any) => b.kind === "need");
    expect(needBucket.actualPct).toBe(50);
    expect(needBucket.variancePct).toBe(0);
  });

  // reports-vitals-audit-and-tips: dismissTip inserts and upserts cooldown per user+ruleId
  it("inserts and upserts tip dismissals in dismissTip", async () => {
    const ctx = createMockReportCtx();
    const id1 = await getHandler(dismissTip)(ctx as any, {
      ruleId: "fee-leaks",
      cooldownDays: 14,
    });
    expect(ctx.tables.tipDismissals).toHaveLength(1);
    expect(ctx.tables.tipDismissals[0].ruleId).toBe("fee-leaks");

    const id2 = await getHandler(dismissTip)(ctx as any, {
      ruleId: "fee-leaks",
      cooldownDays: 30,
    });
    expect(id2).toBe(id1);
    expect(ctx.tables.tipDismissals).toHaveLength(1);
  });

  // reports-vitals-audit-and-tips: saveAuditSnapshot validates 1-3 fixes and writes true UTC createdAt via logActivity
  it("validates focusFixes and writes UTC createdAt in saveAuditSnapshot", async () => {
    const ctx = createMockReportCtx();
    await expect(
      getHandler(saveAuditSnapshot)(ctx as any, {
        healthScore: 78,
        focusFixes: [],
      })
    ).rejects.toThrow(/1 to 3/);

    const beforeMs = Date.now();
    await getHandler(saveAuditSnapshot)(ctx as any, {
      healthScore: 82,
      focusFixes: ["Batch bank transfers", "Pause 1 subscription"],
      notes: "Focus on fees",
    });
    const afterMs = Date.now();

    expect(ctx.tables.auditSnapshots).toHaveLength(1);
    expect(ctx.tables.activityLogs).toHaveLength(1);
    expect(ctx.tables.activityLogs[0].entityType).toBe("audit");

    const savedMs = new Date(ctx.tables.auditSnapshots[0].createdAt).getTime();
    expect(savedMs).toBeGreaterThanOrEqual(beforeMs - 1000);
    expect(savedMs).toBeLessThanOrEqual(afterMs + 1000);
  });
});
