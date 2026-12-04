/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach } from "vitest";
import {
  addTransaction,
  createTransfer,
  updateTransaction,
  deleteTransaction,
  bulkDeleteTransactions,
  getTotals,
  getTransactions,
  getMonthOverMonthTrend,
} from "./transactions";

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
            const eqFilters: Array<[string, any]> = [];
            const gteFilters: Array<[string, any]> = [];
            const lteFilters: Array<[string, any]> = [];
            const qObj = {
              eq: (field: string, val: any) => {
                eqFilters.push([field, val]);
                return qObj;
              },
              gte: (field: string, val: any) => {
                gteFilters.push([field, val]);
                return qObj;
              },
              lte: (field: string, val: any) => {
                lteFilters.push([field, val]);
                return qObj;
              },
            };
            fn(qObj);
            rows = rows.filter(
              (r) =>
                eqFilters.every(([k, v]) => r[k] === v) &&
                gteFilters.every(([k, v]) => r[k] >= v) &&
                lteFilters.every(([k, v]) => r[k] <= v)
            );
          }
          return chain;
        },
        order: (dir: "asc" | "desc") => {
          rows.sort((a, b) =>
            dir === "desc"
              ? (b.date || "").localeCompare(a.date || "")
              : (a.date || "").localeCompare(b.date || "")
          );
          return chain;
        },
        filter: (fn: (q: any) => any) => {
          rows = rows.filter((r) => {
            const qObj = {
              field: (f: string) => r[f],
              eq: (a: any, b: any) => a === b,
            };
            return fn(qObj);
          });
          return chain;
        },
        collect: async () => rows,
        unique: async () => rows[0] ?? null,
        paginate: async (opts: { numItems: number; cursor: string | null }) => {
          const slice = rows.slice(0, opts.numItems);
          return {
            page: slice,
            isDone: rows.length <= opts.numItems,
            continueCursor: "",
          };
        },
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

describe("convex/transactions", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("computes consistent totals and trends excluding Savings from discretionary expenses", async () => {
    await getHandler(addTransaction)(ctx as any, {
      type: "income",
      title: "Salary",
      amount: 25000,
      category: "Salary",
      paymentMethod: "Bank Transfer",
      date: "2026-11-05",
    });
    await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Groceries",
      amount: 3500,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-06",
    });
    // Goal deposit in Savings
    await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Goal Deposit: Laptop",
      amount: 5000,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: "2026-11-07",
      goalId: "goals_1",
    });

    const totals = await getHandler(getTotals)(ctx as any, { month: "2026-11" });
    expect(totals.totalIncome).toBe(25000);
    expect(totals.totalExpenses).toBe(3500);
    expect(totals.totalSaved).toBe(5000);
    expect(totals.remainingBalance).toBe(16500);

    // Trend compares consistent figures
    await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Oct Groceries",
      amount: 3500,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-10-06",
    });
    const trend = await getHandler(getMonthOverMonthTrend)(ctx as any, {
      currentMonth: "2026-11",
      previousMonth: "2026-10",
    });
    expect(trend?.expenseTrend).toBe(0);
  });

  it("updates and deletes regular transactions while blocking edits/deletes on goal-linked transactions", async () => {
    const txId = await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Coffee",
      amount: 150,
      category: "Food & Dining",
      paymentMethod: "GCash",
      date: "2026-11-10",
      note: "Iced latte",
    });

    await getHandler(updateTransaction)(ctx as any, {
      id: txId,
      type: "expense",
      title: "Coffee & Pastry",
      amount: 240,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-11",
      note: "Updated order",
    });

    expect(ctx.db.tables.transactions[0].title).toBe("Coffee & Pastry");
    expect(ctx.db.tables.transactions[0].amount).toBe(240);
    expect(ctx.db.tables.transactions[0].paymentMethod).toBe("Cash");

    const deletedSnap = await getHandler(deleteTransaction)(ctx as any, {
      id: txId,
    });
    expect(deletedSnap.title).toBe("Coffee & Pastry");
    expect(ctx.db.tables.transactions).toHaveLength(0);

    // Goal-linked transaction is protected
    const goalTxId = await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Goal Deposit: Trip",
      amount: 2000,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: "2026-11-12",
      goalId: "goals_1",
    });

    await expect(
      getHandler(updateTransaction)(ctx as any, {
        id: goalTxId,
        type: "expense",
        title: "Hacked",
        amount: 100,
        category: "Savings",
        paymentMethod: "Main Savings",
        date: "2026-11-12",
      })
    ).rejects.toThrow(/goal/i);

    await expect(
      getHandler(deleteTransaction)(ctx as any, { id: goalTxId })
    ).rejects.toThrow(/goal/i);
  });

  it("filters and sorts transactions by search query, date range, payment method, and amount/date sort", async () => {
    await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Jollibee Chickenjoy",
      amount: 250,
      category: "Food & Dining",
      paymentMethod: "GCash",
      date: "2026-11-05",
      note: "Dinner with family",
    });
    await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "GrabCar Ride",
      amount: 480,
      category: "Transportation",
      paymentMethod: "Cash",
      date: "2026-11-12",
      note: "Commute to office",
    });
    await getHandler(addTransaction)(ctx as any, {
      type: "income",
      title: "Upwork Client Payout",
      amount: 12000,
      category: "Freelance",
      paymentMethod: "Bank Transfer",
      date: "2026-11-18",
      note: "Web design project",
    });

    // Search by title or note
    const searchRes = await getHandler(getTransactions)(ctx as any, {
      search: "family",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(searchRes.page).toHaveLength(1);
    expect(searchRes.page[0].title).toBe("Jollibee Chickenjoy");

    // Date range filter
    const dateRangeRes = await getHandler(getTransactions)(ctx as any, {
      startDate: "2026-11-10",
      endDate: "2026-11-15",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(dateRangeRes.page).toHaveLength(1);
    expect(dateRangeRes.page[0].title).toBe("GrabCar Ride");

    // Payment method filter
    const pmRes = await getHandler(getTransactions)(ctx as any, {
      paymentMethod: "Bank Transfer",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(pmRes.page).toHaveLength(1);
    expect(pmRes.page[0].title).toBe("Upwork Client Payout");

    // Sort by amount_asc
    const sortAscRes = await getHandler(getTransactions)(ctx as any, {
      sortBy: "amount_asc",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(sortAscRes.page.map((t: any) => t.amount)).toEqual([250, 480, 12000]);
  });

  it("bulk deletes selected regular transactions while skipping goal-linked transactions", async () => {
    const id1 = await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Tx 1",
      amount: 100,
      category: "Food & Dining",
      paymentMethod: "Cash",
      date: "2026-11-01",
    });
    const id2 = await getHandler(addTransaction)(ctx as any, {
      type: "expense",
      title: "Tx 2",
      amount: 200,
      category: "Shopping",
      paymentMethod: "GCash",
      date: "2026-11-02",
    });
    const goalTxId = await ctx.db.insert("transactions", {
      userId: "users_1",
      type: "expense",
      title: "Goal Deposit",
      amount: 500,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: "2026-11-03",
      goalId: "goals_1",
    });

    const res = await getHandler(bulkDeleteTransactions)(ctx as any, {
      ids: [id1, id2, goalTxId],
    });
    expect(res.deletedCount).toBe(2);
    expect(res.deletedSnapshots).toHaveLength(2);
    expect(ctx.db.tables.transactions).toHaveLength(1);
    expect(ctx.db.tables.transactions[0]._id).toBe(goalTxId);
  });

  it("creates paired transfer legs excluded from getTotals and deletes both legs atomically", async () => {
    await getHandler(addTransaction)(ctx as any, {
      type: "income",
      title: "Salary",
      amount: 20000,
      category: "Salary",
      paymentMethod: "Bank Transfer",
      date: "2026-11-01",
    });

    await getHandler(addTransaction)(ctx as any, {
      type: "income",
      title: "Starting Balance (Statement Carry-Over)",
      amount: 5000,
      category: "Other Income",
      paymentMethod: "GCash",
      date: "2026-11-01",
      entryKind: "opening_balance",
    });

    const transfer = await getHandler(createTransfer)(ctx as any, {
      fromPaymentMethod: "Cash",
      toPaymentMethod: "GCash",
      amount: 2000,
      date: "2026-11-15",
      note: "Cash-in",
    });

    expect(transfer.transferGroupId).toBeTruthy();

    const totals = await getHandler(getTotals)(ctx as any, { month: "2026-11" });
    expect(totals.totalIncome).toBe(20000);
    expect(totals.totalExpenses).toBe(0);

    // Same-wallet transfer must be rejected
    await expect(
      getHandler(createTransfer)(ctx as any, {
        fromPaymentMethod: "GCash",
        toPaymentMethod: "GCash",
        amount: 500,
        date: "2026-11-15",
      })
    ).rejects.toThrow(/different/i);

    // Editing a transfer leg directly is blocked
    await expect(
      getHandler(updateTransaction)(ctx as any, {
        id: transfer.outflowId,
        type: "expense",
        title: "Hack",
        amount: 100,
        category: "Transfer",
        paymentMethod: "Cash",
        date: "2026-11-15",
      })
    ).rejects.toThrow(/transfer/i);

    // Deleting one leg deletes both paired legs
    await getHandler(deleteTransaction)(ctx as any, { id: transfer.outflowId });
    const remainingTransfers = ctx.db.tables.transactions.filter(
      (t) => t.entryKind === "transfer"
    );
    expect(remainingTransfers).toHaveLength(0);
  });
});
