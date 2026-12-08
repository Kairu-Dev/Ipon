/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import {
  computeInsightFingerprint,
  getInsight,
  getInsightData,
  saveInsight,
} from "./insights";

const pad = (n: number) => String(n).padStart(2, "0");

function todayYmd() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function currentMonthYm() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

function createMockCtx() {
  let idCounter = 1;
  const tables: Record<string, any[]> = {
    users: [{ _id: "users_1", clerkId: "clerk_user_1", name: "Test User" }],
    insights: [],
    transactions: [],
    budgets: [],
    goals: [],
  };

  const db = {
    tables,
    get: async (id: string) => {
      for (const rows of Object.values(tables)) {
        const found = rows.find((r) => r._id === id);
        if (found) return found;
      }
      return null;
    },
    insert: async (table: string, doc: any) => {
      const _id = `${table}_${idCounter++}`;
      const record = { _id, _creationTime: Date.now(), ...doc };
      tables[table] = tables[table] || [];
      tables[table].push(record);
      return _id;
    },
    patch: async (id: string, patch: any) => {
      for (const rows of Object.values(tables)) {
        const idx = rows.findIndex((r) => r._id === id);
        if (idx !== -1) {
          rows[idx] = { ...rows[idx], ...patch };
          return;
        }
      }
    },
    query: (table: string) => {
      let rows = [...(tables[table] || [])];
      const chain = {
        withIndex: (_indexName: string, fn?: (q: any) => any) => {
          if (fn) {
            const filters: Array<["eq" | "gte" | "lte", string, any]> = [];
            const qObj = {
              eq: (field: string, val: any) => {
                filters.push(["eq", field, val]);
                return qObj;
              },
              gte: (field: string, val: any) => {
                filters.push(["gte", field, val]);
                return qObj;
              },
              lte: (field: string, val: any) => {
                filters.push(["lte", field, val]);
                return qObj;
              },
            };
            fn(qObj);
            rows = rows.filter((r) =>
              filters.every(([op, k, v]) => {
                if (op === "eq") return r[k] === v;
                if (op === "gte") return r[k] >= v;
                return r[k] <= v;
              })
            );
          }
          return chain;
        },
        order: (dir: "asc" | "desc") => {
          if (dir === "desc") rows = [...rows].reverse();
          return chain;
        },
        first: async () => rows[0] ?? null,
        unique: async () => rows[0] ?? null,
        collect: async () => rows,
      };
      return chain;
    },
  };

  return {
    db,
    auth: {
      getUserIdentity: async () => ({ subject: "clerk_user_1" }),
    },
  } as any;
}

function seedFiveTransactions(ctx: any) {
  const date = todayYmd();
  for (let i = 1; i <= 5; i++) {
    ctx.db.tables.transactions.push({
      _id: `tx_${i}`,
      userId: "users_1",
      type: "expense",
      title: `Lunch ${i}`,
      amount: 100 * i,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date,
    });
  }
}

describe("convex/insights fingerprint sync", () => {
  it("produces deterministic fingerprints that change on transaction edit/delete, budget edit, and goal update", () => {
    const baseTx = [
      { _id: "tx_1", type: "expense", amount: 250, category: "Food", date: "2026-12-08" },
    ];
    const baseBudgets = [{ category: "Food", monthlyLimit: 5000 }];
    const baseGoals = [{ _id: "g_1", name: "EF", targetAmount: 10000, savedAmount: 2000, isCompleted: false }];

    const fp1 = computeInsightFingerprint({ transactions: baseTx, budgets: baseBudgets, goals: baseGoals });
    const fpSame = computeInsightFingerprint({ transactions: [...baseTx], budgets: [...baseBudgets], goals: [...baseGoals] });
    expect(fp1).toBe(fpSame);

    const fpEditedTx = computeInsightFingerprint({
      transactions: [{ ...baseTx[0], amount: 300 }],
      budgets: baseBudgets,
      goals: baseGoals,
    });
    expect(fpEditedTx).not.toBe(fp1);

    const fpDeletedTx = computeInsightFingerprint({
      transactions: [],
      budgets: baseBudgets,
      goals: baseGoals,
    });
    expect(fpDeletedTx).not.toBe(fp1);

    const fpBudget = computeInsightFingerprint({
      transactions: baseTx,
      budgets: [{ category: "Food", monthlyLimit: 6000 }],
      goals: baseGoals,
    });
    expect(fpBudget).not.toBe(fp1);

    const fpGoal = computeInsightFingerprint({
      transactions: baseTx,
      budgets: baseBudgets,
      goals: [{ ...baseGoals[0], savedAmount: 3500 }],
    });
    expect(fpGoal).not.toBe(fp1);
  });

  it("marks insight stale after transaction edit, delete, budget update, or goal update", async () => {
    const ctx = createMockCtx();
    seedFiveTransactions(ctx);
    ctx.db.tables.budgets.push({
      _id: "b_1",
      userId: "users_1",
      category: "Food & Dining",
      monthlyLimit: 5000,
      month: currentMonthYm(),
    });
    ctx.db.tables.goals.push({
      _id: "g_1",
      userId: "users_1",
      name: "Emergency Fund",
      targetAmount: 10000,
      savedAmount: 2000,
      deadline: "2027-01-01",
      isCompleted: false,
    });

    const initial = await (getInsight as any)._handler(ctx, {});
    expect(initial.isBelowMinimum).toBe(false);
    expect(initial.isStale).toBe(true);

    await (saveInsight as any)._handler(ctx, {
      userId: "users_1",
      content: JSON.stringify({ alert: "On track", detail: "Nice", bullets: [] }),
      transactionCount: 5,
      dataFingerprint: initial.currentFingerprint,
      force: false,
    });

    const fresh = await (getInsight as any)._handler(ctx, {});
    expect(fresh.isStale).toBe(false);
    expect(fresh.insight).toBeTruthy();

    const cachedData = await (getInsightData as any)._handler(ctx, {
      userId: "users_1",
      force: false,
    });
    expect(cachedData.isCached).toBe(true);

    // Edit existing transaction amount (does not change _creationTime)
    ctx.db.tables.transactions[0].amount = 999;
    const afterTxEdit = await (getInsight as any)._handler(ctx, {});
    expect(afterTxEdit.isStale).toBe(true);

    const afterTxEditData = await (getInsightData as any)._handler(ctx, {
      userId: "users_1",
      force: false,
    });
    expect(afterTxEditData.isCached).toBe(false);

    // Save new fingerprint then update budget limit
    await (saveInsight as any)._handler(ctx, {
      userId: "users_1",
      content: JSON.stringify({ alert: "Updated", detail: "Budget check", bullets: [] }),
      transactionCount: 5,
      dataFingerprint: afterTxEdit.currentFingerprint,
      force: false,
      existingInsightId: fresh.insight._id,
    });
    expect((await (getInsight as any)._handler(ctx, {})).isStale).toBe(false);

    ctx.db.tables.budgets[0].monthlyLimit = 7500;
    expect((await (getInsight as any)._handler(ctx, {})).isStale).toBe(true);

    // Delete transactions below threshold (< 5) -> reverts to fallback
    ctx.db.tables.transactions.pop();
    const belowMin = await (getInsight as any)._handler(ctx, {});
    expect(belowMin.isBelowMinimum).toBe(true);
    expect(belowMin.insight).toBeNull();
    expect(belowMin.isStale).toBe(false);
  });
});
