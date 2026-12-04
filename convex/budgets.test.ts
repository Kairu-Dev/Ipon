/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import {
  getBudgets,
  setBudgetLimit,
  removeBudget,
  copyBudgetsFromPreviousMonth,
} from "./budgets";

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
    budgets: [],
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

describe("convex/budgets", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("validates month format and positive monthlyLimit in setBudgetLimit", async () => {
    await expect(
      getHandler(setBudgetLimit)(ctx as any, {
        month: "2026-13",
        category: "Food & Dining",
        monthlyLimit: 5000,
      })
    ).rejects.toThrow(/Invalid month format/i);

    await expect(
      getHandler(setBudgetLimit)(ctx as any, {
        month: "2026-11",
        category: "Food & Dining",
        monthlyLimit: 0,
      })
    ).rejects.toThrow(/greater than ₱0/i);

    await expect(
      getHandler(setBudgetLimit)(ctx as any, {
        month: "2026-11",
        category: "Food & Dining",
        monthlyLimit: -100,
      })
    ).rejects.toThrow(/greater than ₱0/i);
  });

  it("upserts a budget limit and logs activity", async () => {
    const id1 = await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-11",
      category: "Food & Dining",
      monthlyLimit: 5000,
      icon: "utensils",
      description: "Meals",
    });

    expect(id1).toBeDefined();
    expect(ctx.db.tables.budgets).toHaveLength(1);
    expect(ctx.db.tables.budgets[0].monthlyLimit).toBe(5000);
    expect(ctx.db.tables.activityLogs).toHaveLength(1);

    // Updating the same category & month updates in place without duplicating
    const id2 = await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-11",
      category: "Food & Dining",
      monthlyLimit: 6500,
    });

    expect(id2).toBe(id1);
    expect(ctx.db.tables.budgets).toHaveLength(1);
    expect(ctx.db.tables.budgets[0].monthlyLimit).toBe(6500);
    expect(ctx.db.tables.budgets[0].icon).toBe("utensils");
  });

  it("removes a budget row permanently for that month and keeps empty month empty", async () => {
    // Seed previous month
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-10",
      category: "Food & Dining",
      monthlyLimit: 4000,
    });

    // Seed current month
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-11",
      category: "Food & Dining",
      monthlyLimit: 5000,
    });

    await getHandler(removeBudget)(ctx as any, {
      month: "2026-11",
      category: "Food & Dining",
    });

    // Current month is now empty and must NOT fall back to 2026-10
    const currentBudgets = await getHandler(getBudgets)(ctx as any, {
      month: "2026-11",
    });
    expect(currentBudgets).toEqual([]);

    // Previous month remains untouched
    const prevBudgets = await getHandler(getBudgets)(ctx as any, {
      month: "2026-10",
    });
    expect(prevBudgets).toHaveLength(1);
  });

  it("returns empty array for a brand-new empty month even when previous month has budgets", async () => {
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-10",
      category: "Rent",
      monthlyLimit: 10000,
    });

    const novBudgets = await getHandler(getBudgets)(ctx as any, {
      month: "2026-11",
    });
    expect(novBudgets).toEqual([]);
  });

  it("copies budgets from previous month idempotently without overwriting existing limits", async () => {
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-12",
      category: "Food & Dining",
      monthlyLimit: 4500,
      icon: "utensils",
    });
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2026-12",
      category: "Rent",
      monthlyLimit: 8000,
      icon: "home",
    });

    // Pre-populate Rent in 2027-01 with a different limit (also tests year rollover)
    await getHandler(setBudgetLimit)(ctx as any, {
      month: "2027-01",
      category: "Rent",
      monthlyLimit: 9000,
      icon: "home",
    });

    const firstCopy = await getHandler(copyBudgetsFromPreviousMonth)(
      ctx as any,
      { month: "2027-01" }
    );
    expect(firstCopy.copiedCount).toBe(1);

    const janBudgets = await getHandler(getBudgets)(ctx as any, {
      month: "2027-01",
    });
    expect(janBudgets).toHaveLength(2);
    expect(
      janBudgets.find((b: any) => b.category === "Rent").monthlyLimit
    ).toBe(9000);
    expect(
      janBudgets.find((b: any) => b.category === "Food & Dining").monthlyLimit
    ).toBe(4500);

    // Calling copy again is a no-op
    const secondCopy = await getHandler(copyBudgetsFromPreviousMonth)(
      ctx as any,
      { month: "2027-01" }
    );
    expect(secondCopy.copiedCount).toBe(0);
    expect(
      await getHandler(getBudgets)(ctx as any, { month: "2027-01" })
    ).toHaveLength(2);
  });
});
