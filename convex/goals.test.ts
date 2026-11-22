/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import {
  createGoal,
  contributeToGoal,
  updateGoal,
  deleteGoal,
  withdrawFromGoal,
  getGoalHistory,
} from "./goals";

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
    goals: [],
    transactions: [],
    activityLogs: [],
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
      const record = { _id, _creationTime: idCounter, ...doc };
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
            const qObj = {
              eq: (field: string, val: any) => {
                filters.push([field, val]);
                return qObj;
              },
            };
            fn(qObj);
            rows = rows.filter((r) => filters.every(([k, v]) => r[k] === v));
          }
          return chain;
        },
        order: (dir: "asc" | "desc") => {
          if (dir === "desc") {
            rows = [...rows].reverse();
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

describe("convex/goals", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("sets goalId on transactions created via createGoal and contributeToGoal", async () => {
    const goalId = await getHandler(createGoal)(ctx as any, {
      name: "Emergency Fund",
      icon: "shield",
      targetAmount: 10000,
      initialDeposit: 2000,
      deadline: "2027-06-01",
      date: "2026-11-22",
    });

    expect(ctx.db.tables.transactions).toHaveLength(1);
    expect(ctx.db.tables.transactions[0].goalId).toBe(goalId);
    expect(ctx.db.tables.transactions[0].type).toBe("expense");

    await getHandler(contributeToGoal)(ctx as any, {
      goalId,
      amount: 1500,
      date: "2026-11-23",
    });

    expect(ctx.db.tables.transactions).toHaveLength(2);
    expect(ctx.db.tables.transactions[1].goalId).toBe(goalId);
    expect(ctx.db.tables.goals[0].savedAmount).toBe(3500);
  });

  it("updateGoal updates fields and recalculates completion state when target is lowered or raised", async () => {
    const goalId = await getHandler(createGoal)(ctx as any, {
      name: "Laptop",
      icon: "laptop",
      targetAmount: 50000,
      initialDeposit: 20000,
      deadline: "2027-05-01",
      date: "2026-11-22",
    });

    expect(ctx.db.tables.goals[0].isCompleted).toBe(false);

    // Lower target to 15000 (<= savedAmount 20000) -> marks completed
    await getHandler(updateGoal)(ctx as any, {
      goalId,
      name: "Used ThinkPad",
      icon: "laptop",
      targetAmount: 15000,
      deadline: "2027-03-01",
      date: "2026-11-22",
    });

    expect(ctx.db.tables.goals[0].name).toBe("Used ThinkPad");
    expect(ctx.db.tables.goals[0].isCompleted).toBe(true);
    expect(ctx.db.tables.goals[0].completedAt).toBe("2026-11-22");

    // Raise target to 30000 (> savedAmount 20000) -> becomes active again
    await getHandler(updateGoal)(ctx as any, {
      goalId,
      name: "MacBook Air",
      icon: "laptop",
      targetAmount: 30000,
      deadline: "2027-08-01",
      date: "2026-11-22",
    });

    expect(ctx.db.tables.goals[0].name).toBe("MacBook Air");
    expect(ctx.db.tables.goals[0].isCompleted).toBe(false);
    expect(ctx.db.tables.goals[0].completedAt).toBeUndefined();
  });

  it("withdrawFromGoal decreases savedAmount, logs an income transaction in Savings, and rejects over-withdrawal", async () => {
    const goalId = await getHandler(createGoal)(ctx as any, {
      name: "Vacation",
      icon: "plane",
      targetAmount: 10000,
      initialDeposit: 10000,
      deadline: "2027-04-01",
      date: "2026-11-20",
    });

    expect(ctx.db.tables.goals[0].isCompleted).toBe(true);

    // Over-withdrawal rejected
    await expect(
      getHandler(withdrawFromGoal)(ctx as any, {
        goalId,
        amount: 12000,
        date: "2026-11-22",
      })
    ).rejects.toThrow(/exceed|saved amount/i);

    // Valid withdrawal of 3000 -> saved becomes 7000, goal becomes active again
    await getHandler(withdrawFromGoal)(ctx as any, {
      goalId,
      amount: 3000,
      date: "2026-11-22",
      note: "Flight booking deposit",
    });

    const updatedGoal = ctx.db.tables.goals[0];
    expect(updatedGoal.savedAmount).toBe(7000);
    expect(updatedGoal.isCompleted).toBe(false);

    const withdrawalTx = ctx.db.tables.transactions[1];
    expect(withdrawalTx.type).toBe("income");
    expect(withdrawalTx.category).toBe("Savings");
    expect(withdrawalTx.amount).toBe(3000);
    expect(withdrawalTx.goalId).toBe(goalId);
  });

  it("deleteGoal keeps transactions by default and removes linked transactions when removeTransactions is true", async () => {
    const goal1 = await getHandler(createGoal)(ctx as any, {
      name: "Keep Tx Goal",
      icon: "star",
      targetAmount: 5000,
      initialDeposit: 1000,
      deadline: "2027-05-01",
      date: "2026-11-22",
    });

    await getHandler(deleteGoal)(ctx as any, {
      goalId: goal1,
      removeTransactions: false,
    });

    expect(ctx.db.tables.goals).toHaveLength(0);
    // Transaction remains in history with goalId cleared
    expect(ctx.db.tables.transactions).toHaveLength(1);
    expect(ctx.db.tables.transactions[0].goalId).toBeUndefined();

    // Create second goal and delete with removeTransactions: true
    const goal2 = await getHandler(createGoal)(ctx as any, {
      name: "Remove Tx Goal",
      icon: "star",
      targetAmount: 5000,
      initialDeposit: 2000,
      deadline: "2027-05-01",
      date: "2026-11-22",
    });
    await getHandler(contributeToGoal)(ctx as any, {
      goalId: goal2,
      amount: 500,
      date: "2026-11-23",
    });

    expect(ctx.db.tables.transactions).toHaveLength(3);

    await getHandler(deleteGoal)(ctx as any, {
      goalId: goal2,
      removeTransactions: true,
    });

    expect(ctx.db.tables.goals).toHaveLength(0);
    // Only the first goal's transaction remains
    expect(ctx.db.tables.transactions).toHaveLength(1);
  });

  it("getGoalHistory returns contributions and withdrawals ordered newest first", async () => {
    const goalId = await getHandler(createGoal)(ctx as any, {
      name: "Camera",
      icon: "camera",
      targetAmount: 20000,
      initialDeposit: 5000,
      deadline: "2027-05-01",
      date: "2026-11-01",
    });

    await getHandler(contributeToGoal)(ctx as any, {
      goalId,
      amount: 3000,
      date: "2026-11-10",
    });

    await getHandler(withdrawFromGoal)(ctx as any, {
      goalId,
      amount: 1000,
      date: "2026-11-20",
    });

    const history = await getHandler(getGoalHistory)(ctx as any, { goalId });
    expect(history).toHaveLength(3);
    expect(history[0].date).toBe("2026-11-20");
    expect(history[0].kind).toBe("withdrawal");
    expect(history[1].date).toBe("2026-11-10");
    expect(history[1].kind).toBe("contribution");
    expect(history[2].date).toBe("2026-11-01");
    expect(history[2].kind).toBe("contribution");
  });

  it("queries transactions using the by_goal index in getGoalHistory", async () => {
    const goalId = await getHandler(createGoal)(ctx as any, {
      name: "Indexed Goal",
      icon: "star",
      targetAmount: 5000,
      initialDeposit: 1000,
      deadline: "2027-05-01",
      date: "2026-11-01",
    });

    const usedIndexes: string[] = [];
    const origQuery = ctx.db.query;
    ctx.db.query = ((table: string) => {
      const chain = origQuery(table);
      const origWithIndex = chain.withIndex;
      chain.withIndex = (indexName: string, fn?: (q: any) => any) => {
        usedIndexes.push(`${table}:${indexName}`);
        return origWithIndex(indexName, fn);
      };
      return chain;
    }) as any;

    await getHandler(getGoalHistory)(ctx as any, { goalId });
    expect(usedIndexes).toContain("transactions:by_goal");
  });
});
