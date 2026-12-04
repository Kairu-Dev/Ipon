/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import {
  list,
  listWithBalances,
  setOpeningBalance,
  reconcileBalance,
  ensureDefaults,
  create,
  update,
  archive,
  restore,
  remove,
} from "./paymentMethods";

function createMockCtx(clerkId = "clerk_user_1") {
  let idCounter = 1;
  const tables: Record<string, any[]> = {
    users: [
      {
        _id: "users_1",
        clerkId,
        name: "Test User",
        defaultPaymentMethod: "GCash",
        paymentMethodsSeeded: false,
      },
    ],
    paymentMethods: [],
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

describe("convex/paymentMethods", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("seeds default payment methods once and does not re-seed deleted ones", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const methods = await getHandler(list)(ctx as any, {});
    expect(methods.some((m: any) => m.name === "GCash")).toBe(true);

    const debit = methods.find((m: any) => m.name === "Debit Card");
    await getHandler(remove)(ctx as any, { id: debit._id });

    await getHandler(ensureDefaults)(ctx as any, {});
    const after = await getHandler(list)(ctx as any, {});
    expect(after.some((m: any) => m.name === "Debit Card")).toBe(false);
  });

  it("creates custom e-wallet and blocks case-insensitive duplicate", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    await getHandler(create)(ctx as any, { name: "SeaBank", icon: "landmark" });

    await expect(
      getHandler(create)(ctx as any, { name: "seabank", icon: "landmark" })
    ).rejects.toThrow(/already exists/i);
  });

  it("cascades rename to transactions and user defaultPaymentMethod", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const gcash = ctx.db.tables.paymentMethods.find((m) => m.name === "GCash");

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Load",
      amount: 100,
      category: "Load & Bills",
      paymentMethod: "GCash",
      date: "2026-11-10",
    });

    await getHandler(update)(ctx as any, {
      id: gcash._id,
      name: "GCash Wallet",
      icon: "smartphone",
    });

    expect(ctx.db.tables.transactions[0].paymentMethod).toBe("GCash Wallet");
    expect(ctx.db.tables.users[0].defaultPaymentMethod).toBe("GCash Wallet");
  });

  it("archives, restores, and deletes with reassignment", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const gcash = ctx.db.tables.paymentMethods.find((m) => m.name === "GCash");

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Snack",
      amount: 80,
      category: "Food & Dining",
      paymentMethod: "GCash",
      date: "2026-11-10",
    });

    await getHandler(archive)(ctx as any, { id: gcash._id });
    const active = await getHandler(list)(ctx as any, {});
    expect(active.some((m: any) => m.name === "GCash")).toBe(false);

    await getHandler(restore)(ctx as any, { id: gcash._id });
    const restored = await getHandler(list)(ctx as any, {});
    expect(restored.some((m: any) => m.name === "GCash")).toBe(true);

    await getHandler(remove)(ctx as any, { id: gcash._id, reassignTo: "Cash" });
    expect(ctx.db.tables.transactions[0].paymentMethod).toBe("Cash");
  });

  it("enforces 50-character limit on paymentMethods.update", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const gcash = ctx.db.tables.paymentMethods.find((m) => m.name === "GCash");

    await expect(
      getHandler(update)(ctx as any, {
        id: gcash._id,
        name: "W".repeat(51),
      })
    ).rejects.toThrow(/50 characters/i);
  });

  it("sets opening balance, computes live running balance in listWithBalances, and reconciles delta", async () => {
    await getHandler(ensureDefaults)(ctx as any, {});
    const gcash = ctx.db.tables.paymentMethods.find((m) => m.name === "GCash");

    await getHandler(setOpeningBalance)(ctx as any, {
      id: gcash._id,
      openingBalance: 3000,
      openingBalanceDate: "2026-11-01",
    });

    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "income",
      title: "Freelance",
      amount: 1000,
      category: "Freelance",
      paymentMethod: "GCash",
      date: "2026-11-05",
    });
    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Lunch",
      amount: 800,
      category: "Food & Dining",
      paymentMethod: "GCash",
      date: "2026-11-06",
    });

    const summary = await getHandler(listWithBalances)(ctx as any, {});
    const gcashRow = summary.wallets.find((w: any) => w.name === "GCash");
    expect(gcashRow.runningBalance).toBe(3200);

    // Reconcile upward to 3500 -> +300 reconciliation entry
    const recUp = await getHandler(reconcileBalance)(ctx as any, {
      id: gcash._id,
      actualBalance: 3500,
    });
    expect(recUp).toMatchObject({ reconciled: true, delta: 300 });

    const afterRec = await getHandler(listWithBalances)(ctx as any, {});
    expect(afterRec.wallets.find((w: any) => w.name === "GCash").runningBalance).toBe(3500);
    expect(ctx.db.tables.transactions.some((t) => t.entryKind === "reconciliation")).toBe(true);

    // Zero delta -> no-op
    const recSame = await getHandler(reconcileBalance)(ctx as any, {
      id: gcash._id,
      actualBalance: 3500,
    });
    expect(recSame).toMatchObject({ reconciled: false, delta: 0 });
  });
});
