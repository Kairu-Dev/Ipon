/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import { undoAction, UNDO_WINDOW_MS, getContextForAI } from "./chat";
import { normalizeChatHistory } from "./lib/gemini/chat";

function createMockCtx(clerkId = "clerk_user_1") {
  let idCounter = 1;
  const tables: Record<string, any[]> = {
    users: [
      {
        _id: "users_1",
        clerkId,
        name: "Test User",
      },
    ],
    transactions: [],
    goals: [],
    budgets: [],
    activityLogs: [],
  };

  const db = {
    tables,
    normalizeId: (table: string, id: string) =>
      typeof id === "string" && id.startsWith(`${table}_`) ? id : null,
    get: async (id: string) => {
      for (const rows of Object.values(tables)) {
        const found = rows.find((r) => r._id === id);
        if (found) return found;
      }
      return null;
    },
    insert: async (table: string, doc: any) => {
      const _id = `${table}_${idCounter++}`;
      const record = { _id, ...doc };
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
    delete: async (id: string) => {
      for (const key of Object.keys(tables)) {
        tables[key] = tables[key].filter((r) => r._id !== id);
      }
    },
    query: (table: string) => {
      let rows = [...(tables[table] || [])];
      const chain = {
        withIndex: (_indexName: string, fn?: (q: any) => any) => {
          if (fn) {
            const filters: Array<[string, any]> = [];
            const gtes: Array<[string, any]> = [];
            const ltes: Array<[string, any]> = [];
            const qObj = {
              eq: (field: string, val: any) => {
                filters.push([field, val]);
                return qObj;
              },
              gte: (field: string, val: any) => {
                gtes.push([field, val]);
                return qObj;
              },
              lte: (field: string, val: any) => {
                ltes.push([field, val]);
                return qObj;
              },
            };
            fn(qObj);
            rows = rows.filter(
              (r) =>
                filters.every(([k, v]) => r[k] === v) &&
                gtes.every(([k, v]) => r[k] >= v) &&
                ltes.every(([k, v]) => r[k] <= v)
            );
          }
          return chain;
        },
        collect: async () => rows,
        unique: async () => rows[0] ?? null,
      };
      return chain;
    },
  };

  return {
    auth: {
      getUserIdentity: async () => ({ subject: clerkId }),
    },
    db,
  };
}

const getHandler = (fn: any) => fn._handler || fn;

describe("convex/chat undoAction", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("undoes an unchanged addTransaction within the undo window", async () => {
    const txId = await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Jollibee",
      amount: 180,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-22",
    });

    const res = await getHandler(undoAction)(ctx as any, {
      actionType: "addTransaction",
      recordId: txId,
      expectedAmount: 180,
      expectedTitle: "Jollibee",
      createdAt: Date.now() - 1000,
    });

    expect(res.undone).toBe(true);
    expect(ctx.db.tables.transactions).toHaveLength(0);
  });

  it("rejects undo when the record was edited after creation or when the undo window expired", async () => {
    const txId = await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Jollibee Edited",
      amount: 250,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-22",
    });

    await expect(
      getHandler(undoAction)(ctx as any, {
        actionType: "addTransaction",
        recordId: txId,
        expectedAmount: 180,
        expectedTitle: "Jollibee",
        createdAt: Date.now() - 1000,
      })
    ).rejects.toThrow(/modified/i);

    await expect(
      getHandler(undoAction)(ctx as any, {
        actionType: "addTransaction",
        recordId: txId,
        expectedAmount: 250,
        expectedTitle: "Jollibee Edited",
        createdAt: Date.now() - UNDO_WINDOW_MS - 5000,
      })
    ).rejects.toThrow(/expired/i);
  });

  it("undoes a goal contribution by deleting the contribution transaction and restoring savedAmount", async () => {
    const goalId = await ctx.db.insert("goals", {
      userId: "users_1",
      name: "Trip",
      icon: "plane",
      targetAmount: 10000,
      savedAmount: 5000,
      deadline: "2027-05-01",
      isCompleted: false,
    });
    const txId = await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Trip contribution",
      amount: 2000,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: "2026-11-22",
      goalId,
    });

    const res = await getHandler(undoAction)(ctx as any, {
      actionType: "contributeToGoal",
      recordId: goalId,
      secondaryRecordId: txId,
      expectedAmount: 5000,
      previousSavedAmount: 3000,
      createdAt: Date.now() - 1000,
    });

    expect(res.undone).toBe(true);
    expect(ctx.db.tables.transactions).toHaveLength(0);
    expect(ctx.db.tables.goals[0].savedAmount).toBe(3000);
  });

  it("throws a clean ConvexError instead of crashing when recordId belongs to a different table or is malformed", async () => {
    await expect(
      getHandler(undoAction)(ctx as any, {
        actionType: "addTransaction",
        recordId: "goals_999",
        createdAt: Date.now() - 1000,
      })
    ).rejects.toThrow(/already deleted/i);
  });

  it("normalizes long chat histories by coalescing consecutive same-role turns and stripping internal ||| tags", () => {
    const normalized = normalizeChatHistory([
      { role: "model", parts: [{ text: "Welcome!" }] },
      { role: "user", parts: [{ text: "Log 200 for lunch" }] },
      { role: "model", parts: [{ text: "[SYSTEM: Generated A2UI confirmation surface]" }] },
      { role: "model", parts: [{ text: 'Done! ₱200 logged.\n\n|||GOAL_PROGRESS|||{"goalId":null}|||END|||' }] },
      { role: "user", parts: [{ text: "Wait I meant 250" }] },
    ]);

    expect(normalized).toHaveLength(2);
    expect(normalized[0].role).toBe("user");
    expect(normalized[0].parts[0].text).toBe("Log 200 for lunch");
    expect(normalized[1].role).toBe("model");
    expect(normalized[1].parts[0].text).toContain("Done! ₱200 logged.");
    expect(normalized[1].parts[0].text).not.toContain("|||GOAL_PROGRESS|||");
  });

  it("getContextForAI excludes transfer/opening_balance entries and includes plannedNetIncome and walletBalances", async () => {
    const ctx = createMockCtx();
    ctx.db.tables.users[0].plannedNetIncome = 45000;
    ctx.db.tables.users[0].paydayCycle = "1st & 15th";
    ctx.db.tables.categories = [];
    ctx.db.tables.paymentMethods = [
      { _id: "pm_1", userId: "users_1", name: "GCash", openingBalance: 5000, isDefault: true },
    ];
    ctx.db.tables.transactions = [
      { _id: "tx_1", userId: "users_1", type: "income", title: "Salary", amount: 22500, category: "Salary", paymentMethod: "GCash", date: "2026-11-05" },
      { _id: "tx_2", userId: "users_1", type: "income", title: "Transfer In", amount: 3000, category: "Transfer", paymentMethod: "GCash", date: "2026-11-06", entryKind: "transfer" },
      { _id: "tx_3", userId: "users_1", type: "expense", title: "Lunch", amount: 500, category: "Food & Dining", paymentMethod: "GCash", date: "2026-11-07" },
    ];

    const aiCtx = await getHandler(getContextForAI)(ctx as any, {
      userId: "users_1",
      month: "2026-11",
    });

    expect(aiCtx.totals.totalIncome).toBe(22500);
    expect(aiCtx.totals.totalExpenses).toBe(500);
    expect(aiCtx.plannedNetIncome).toBe(45000);
    expect(aiCtx.walletBalances).toEqual([{ name: "GCash", runningBalance: 30000 }]);
  });
});
