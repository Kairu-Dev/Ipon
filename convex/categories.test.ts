/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import {
  list,
  ensureDefaults,
  create,
  update,
  archive,
  restore,
  remove,
  migrateUserCategories,
} from "./categories";

/**
 * Simple in-memory mock DB for testing category mutations, cascades, and migrations.
 */
function createMockCtx(clerkId = "clerk_user_1") {
  let idCounter = 1;
  const tables: Record<string, any[]> = {
    users: [
      {
        _id: "users_1",
        clerkId,
        name: "Test User",
        categoriesSeeded: false,
      },
    ],
    categories: [],
    paymentMethods: [],
    transactions: [],
    budgets: [],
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

describe("convex/categories", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("seeds defaults once and does not re-seed deleted defaults", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const allAfterSeed = await getHandler(list)(ctx as any, { type: "expense" });
    expect(allAfterSeed.some((c: any) => c.name === "Rent")).toBe(true);
    expect(allAfterSeed.some((c: any) => c.name === "Savings")).toBe(true);

    // Delete "Rent" (unused)
    const rent = allAfterSeed.find((c: any) => c.name === "Rent");
    await getHandler(remove)(ctx as any, { id: rent._id });

    // Run ensureDefaults again — Rent must NOT come back
    await getHandler(ensureDefaults)(ctx as any, {});
    const afterReEnsure = await getHandler(list)(ctx as any, { type: "expense" });
    expect(afterReEnsure.some((c: any) => c.name === "Rent")).toBe(false);
  });

  it("creates a custom category and rejects case-insensitive duplicates of same type", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});

    const id = await getHandler(create)(ctx as any, {
      name: "  Pet Care  ",
      type: "expense",
      icon: "heart",
      description: "Vet and food",
    });
    expect(id).toBeDefined();

    await expect(
      getHandler(create)(ctx as any, {
        name: "pet care",
        type: "expense",
        icon: "star",
      })
    ).rejects.toThrow(/already exists/i);
  });

  it("protects Savings and Uncategorized from rename, archive, and delete", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const cats = ctx.db.tables.categories;
    const savings = cats.find((c) => c.name === "Savings");
    const uncategorized = cats.find((c) => c.name === "Uncategorized" && c.type === "expense");

    await expect(
      getHandler(update)(ctx as any, { id: savings._id, name: "My Savings", icon: "star" })
    ).rejects.toThrow(/protected|system/i);

    await expect(
      getHandler(archive)(ctx as any, { id: savings._id })
    ).rejects.toThrow(/protected|system/i);

    await expect(
      getHandler(remove)(ctx as any, { id: uncategorized._id })
    ).rejects.toThrow(/protected|system/i);
  });

  it("cascades category rename to existing transactions and budgets", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const food = ctx.db.tables.categories.find((c) => c.name === "Food & Dining");

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Jollibee",
      amount: 150,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-10",
    });
    await ctx.db.insert("budgets", {
      userId: "users_1",
      category: "Food & Dining",
      monthlyLimit: 5000,
      month: "2026-11",
    });

    await getHandler(update)(ctx as any, {
      id: food._id,
      name: "Meals & Groceries",
      icon: "utensils",
      description: "All food",
    });

    expect(ctx.db.tables.transactions[0].category).toBe("Meals & Groceries");
    expect(ctx.db.tables.budgets[0].category).toBe("Meals & Groceries");
  });

  it("archives and restores a used category while keeping transaction history intact", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const shopping = ctx.db.tables.categories.find((c) => c.name === "Shopping");

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Shoes",
      amount: 1200,
      category: "Shopping",
      paymentMethod: "GCash",
      date: "2026-11-12",
    });

    await getHandler(archive)(ctx as any, { id: shopping._id });

    // Hidden from active list
    const active = await getHandler(list)(ctx as any, { type: "expense" });
    expect(active.some((c: any) => c.name === "Shopping")).toBe(false);

    // Visible when includeArchived is true
    const withArchived = await getHandler(list)(ctx as any, {
      type: "expense",
      includeArchived: true,
    });
    expect(withArchived.some((c: any) => c.name === "Shopping" && c.archivedAt)).toBe(true);

    // Transaction still says Shopping
    expect(ctx.db.tables.transactions[0].category).toBe("Shopping");

    // Restore
    await getHandler(restore)(ctx as any, { id: shopping._id });
    const afterRestore = await getHandler(list)(ctx as any, { type: "expense" });
    expect(afterRestore.some((c: any) => c.name === "Shopping")).toBe(true);
  });

  it("moves transactions to Uncategorized by default on permanent delete of a used category", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const shopping = ctx.db.tables.categories.find((c) => c.name === "Shopping");

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Gadget",
      amount: 900,
      category: "Shopping",
      paymentMethod: "Cash",
      date: "2026-11-15",
    });

    await getHandler(remove)(ctx as any, { id: shopping._id });

    expect(ctx.db.tables.transactions[0].category).toBe("Uncategorized");
    // Now Uncategorized has transactions, so it should appear in list
    const active = await getHandler(list)(ctx as any, { type: "expense" });
    expect(active.some((c: any) => c.name === "Uncategorized")).toBe(true);
  });

  it("migrates custom categories from budgets and transactions idempotently", async () => {
    await ctx.db.insert("budgets", {
      userId: "users_1",
      category: "Gym & Fitness",
      icon: "heart",
      description: "Monthly membership",
      monthlyLimit: 2000,
      month: "2026-11",
    });
    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Whey Protein",
      amount: 1500,
      category: "Supplements",
      paymentMethod: "SeaBank",
      date: "2026-11-01",
    });

    await getHandler(migrateUserCategories)(ctx as any, {});
    const countAfterFirst = ctx.db.tables.categories.length;

    // Run a second time — must not duplicate
    await getHandler(migrateUserCategories)(ctx as any, {});
    expect(ctx.db.tables.categories.length).toBe(countAfterFirst);

    const names = ctx.db.tables.categories.map((c) => c.name);
    expect(names).toContain("Gym & Fitness");
    expect(names).toContain("Supplements");
  });

  it("does not query the transactions table when forPicker is true and enforces 50-char limit on update", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const food = ctx.db.tables.categories.find((c) => c.name === "Food & Dining");

    let queriedTransactions = false;
    const origQuery = ctx.db.query;
    ctx.db.query = ((table: string) => {
      if (table === "transactions") queriedTransactions = true;
      return origQuery(table);
    }) as any;

    await getHandler(list)(ctx as any, { type: "expense", forPicker: true });
    expect(queriedTransactions).toBe(false);

    await expect(
      getHandler(update)(ctx as any, {
        id: food._id,
        name: "X".repeat(51),
        icon: "utensils",
      })
    ).rejects.toThrow(/50 characters/i);
  });

  it("seeds default bucket tags on built-in expense categories and allows updating bucket", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const expenseCats = await getHandler(list)(ctx as any, { type: "expense" });

    const rent = expenseCats.find((c: any) => c.name === "Rent");
    const bills = expenseCats.find((c: any) => c.name === "Load & Bills");
    const transpo = expenseCats.find((c: any) => c.name === "Transportation");
    const food = expenseCats.find((c: any) => c.name === "Food & Dining");
    const shopping = expenseCats.find((c: any) => c.name === "Shopping");
    const savings = expenseCats.find((c: any) => c.name === "Savings");

    expect(rent.bucket).toBe("need");
    expect(bills.bucket).toBe("need");
    expect(transpo.bucket).toBe("need");
    expect(food.bucket).toBe("want");
    expect(shopping.bucket).toBe("want");
    expect(savings.bucket).toBe("save");

    await getHandler(update)(ctx as any, {
      id: food._id,
      name: "Food & Dining",
      icon: "utensils",
      bucket: "need",
    });

    const updatedList = await getHandler(list)(ctx as any, { type: "expense" });
    const updatedFood = updatedList.find((c: any) => c.name === "Food & Dining");
    expect(updatedFood.bucket).toBe("need");
  });
});
