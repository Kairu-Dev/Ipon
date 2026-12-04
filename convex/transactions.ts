import { mutation, action, query } from "./_generated/server";
import { paginationOptsValidator } from "convex/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId, getUserIdFromAction } from "./lib/auth";
import { parseGeminiCategorySuggestion } from "@/lib/gemini-parser";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/transactions";
import { askGemini } from "./lib/gemini/client";
import { logActivity } from "./activityLogs";
import { calculateMonthlyTotals } from "../src/lib/finance/transactions";

function validateTransactionFields(args: {
  title: string;
  amount: number;
  category: string;
  paymentMethod: string;
  date: string;
  note?: string;
}) {
  if (args.amount <= 0 || args.amount > 999999.99) {
    throw new ConvexError("Amount must be greater than 0 and up to 999,999.99");
  }

  const trimmedTitle = args.title.trim();
  const trimmedCategory = args.category.trim();
  const trimmedPaymentMethod = args.paymentMethod.trim();

  if (!trimmedTitle || !trimmedCategory || !trimmedPaymentMethod) {
    throw new ConvexError(
      "Title, category, and payment method cannot be empty or just whitespace"
    );
  }

  if (trimmedTitle.length > 50) {
    throw new ConvexError("Title cannot exceed 50 characters");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date)) {
    throw new ConvexError("Invalid date format. Expected YYYY-MM-DD");
  }

  const trimmedNote = args.note?.trim() || undefined;
  if (trimmedNote && trimmedNote.length > 150) {
    throw new ConvexError("Note cannot exceed 150 characters");
  }

  return {
    trimmedTitle,
    trimmedCategory,
    trimmedPaymentMethod,
    trimmedNote,
  };
}

export const addTransaction = mutation({
  args: {
    type: v.union(v.literal("income"), v.literal("expense")),
    title: v.string(),
    amount: v.number(),
    category: v.string(),
    paymentMethod: v.string(),
    date: v.string(),
    note: v.optional(v.string()),
    entryKind: v.optional(
      v.union(v.literal("standard"), v.literal("opening_balance"))
    ),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const {
      trimmedTitle,
      trimmedCategory,
      trimmedPaymentMethod,
      trimmedNote,
    } = validateTransactionFields(args);

    const txId = await ctx.db.insert("transactions", {
      userId,
      type: args.type,
      title: trimmedTitle,
      amount: args.amount,
      category: trimmedCategory,
      paymentMethod: trimmedPaymentMethod,
      date: args.date,
      note: trimmedNote,
      ...(args.entryKind ? { entryKind: args.entryKind } : {}),
    });

    await logActivity(ctx, {
      userId,
      entityType: "transaction",
      action: "create",
      summary: `Logged ${args.type} "${trimmedTitle}" (₱${args.amount.toLocaleString("en-PH")}) in ${trimmedCategory}`,
    });

    return txId;
  },
});

export const createTransfer = mutation({
  args: {
    fromPaymentMethod: v.string(),
    toPaymentMethod: v.string(),
    amount: v.number(),
    date: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const fromPm = args.fromPaymentMethod.trim();
    const toPm = args.toPaymentMethod.trim();
    if (!fromPm || !toPm) {
      throw new ConvexError("Source and destination wallets are required.");
    }
    if (fromPm.toLowerCase() === toPm.toLowerCase()) {
      throw new ConvexError("Source and destination wallets must be different.");
    }
    if (args.amount <= 0 || args.amount > 999999.99) {
      throw new ConvexError("Amount must be greater than 0 and up to 999,999.99");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date)) {
      throw new ConvexError("Invalid date format. Expected YYYY-MM-DD");
    }
    const trimmedNote = args.note?.trim() || undefined;
    if (trimmedNote && trimmedNote.length > 150) {
      throw new ConvexError("Note cannot exceed 150 characters");
    }

    const transferGroupId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const outflowId = await ctx.db.insert("transactions", {
      userId,
      type: "expense",
      title: `Transfer to ${toPm}`,
      amount: args.amount,
      category: "Transfer",
      paymentMethod: fromPm,
      date: args.date,
      note: trimmedNote,
      entryKind: "transfer",
      transferGroupId,
      counterpartyPaymentMethod: toPm,
    });

    const inflowId = await ctx.db.insert("transactions", {
      userId,
      type: "income",
      title: `Transfer from ${fromPm}`,
      amount: args.amount,
      category: "Transfer",
      paymentMethod: toPm,
      date: args.date,
      note: trimmedNote,
      entryKind: "transfer",
      transferGroupId,
      counterpartyPaymentMethod: fromPm,
    });

    await logActivity(ctx, {
      userId,
      entityType: "transaction",
      action: "transfer",
      summary: `Transferred ₱${args.amount.toLocaleString("en-PH")} from ${fromPm} to ${toPm}`,
    });

    return { transferGroupId, outflowId, inflowId };
  },
});

export const updateTransaction = mutation({
  args: {
    id: v.id("transactions"),
    type: v.union(v.literal("income"), v.literal("expense")),
    title: v.string(),
    amount: v.number(),
    category: v.string(),
    paymentMethod: v.string(),
    date: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Transaction not found");
    }

    if (existing.goalId) {
      throw new ConvexError(
        "Goal-linked savings transactions are managed through Savings Goals."
      );
    }

    if (existing.entryKind === "transfer" || existing.entryKind === "reconciliation") {
      throw new ConvexError(
        "Transfer and reconciliation entries cannot be edited directly. Delete and re-create if needed."
      );
    }

    const {
      trimmedTitle,
      trimmedCategory,
      trimmedPaymentMethod,
      trimmedNote,
    } = validateTransactionFields(args);

    await ctx.db.patch(args.id, {
      type: args.type,
      title: trimmedTitle,
      amount: args.amount,
      category: trimmedCategory,
      paymentMethod: trimmedPaymentMethod,
      date: args.date,
      note: trimmedNote,
    });

    await logActivity(ctx, {
      userId,
      entityType: "transaction",
      action: "update",
      summary: `Updated ${args.type} "${trimmedTitle}" (₱${args.amount.toLocaleString("en-PH")})`,
    });

    return args.id;
  },
});

export const deleteTransaction = mutation({
  args: {
    id: v.id("transactions"),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userId !== userId) {
      throw new ConvexError("Transaction not found");
    }

    if (existing.goalId) {
      throw new ConvexError(
        "Goal-linked savings transactions are managed through Savings Goals."
      );
    }

    if (existing.transferGroupId) {
      const pairedLegs = await ctx.db
        .query("transactions")
        .withIndex("by_user_and_transfer_group", (q) =>
          q.eq("userId", userId).eq("transferGroupId", existing.transferGroupId)
        )
        .collect();
      for (const leg of pairedLegs) {
        await ctx.db.delete(leg._id);
      }
    } else {
      await ctx.db.delete(args.id);
    }

    await logActivity(ctx, {
      userId,
      entityType: "transaction",
      action: "delete",
      summary: `Deleted ${existing.type} "${existing.title}" (₱${existing.amount.toLocaleString("en-PH")})`,
    });

    return {
      type: existing.type,
      title: existing.title,
      amount: existing.amount,
      category: existing.category,
      paymentMethod: existing.paymentMethod,
      date: existing.date,
      note: existing.note,
    };
  },
});

export const bulkDeleteTransactions = mutation({
  args: {
    ids: v.array(v.id("transactions")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (args.ids.length === 0) {
      return { deletedCount: 0, deletedSnapshots: [] };
    }

    const deletedSnapshots: Array<{
      type: "income" | "expense";
      title: string;
      amount: number;
      category: string;
      paymentMethod: string;
      date: string;
      note?: string;
    }> = [];

    const deletedIds = new Set<string>();
    for (const id of args.ids) {
      if (deletedIds.has(String(id))) continue;
      const existing = await ctx.db.get(id);
      if (!existing || existing.userId !== userId || existing.goalId) {
        continue;
      }
      if (existing.transferGroupId) {
        const pairedLegs = await ctx.db
          .query("transactions")
          .withIndex("by_user_and_transfer_group", (q) =>
            q.eq("userId", userId).eq("transferGroupId", existing.transferGroupId)
          )
          .collect();
        for (const leg of pairedLegs) {
          if (deletedIds.has(String(leg._id))) continue;
          await ctx.db.delete(leg._id);
          deletedIds.add(String(leg._id));
          deletedSnapshots.push({
            type: leg.type,
            title: leg.title,
            amount: leg.amount,
            category: leg.category,
            paymentMethod: leg.paymentMethod,
            date: leg.date,
            note: leg.note,
          });
        }
      } else {
        await ctx.db.delete(id);
        deletedIds.add(String(id));
        deletedSnapshots.push({
          type: existing.type,
          title: existing.title,
          amount: existing.amount,
          category: existing.category,
          paymentMethod: existing.paymentMethod,
          date: existing.date,
          note: existing.note,
        });
      }
    }

    if (deletedSnapshots.length > 0) {
      await logActivity(ctx, {
        userId,
        entityType: "transaction",
        action: "delete",
        summary: `Bulk deleted ${deletedSnapshots.length} transaction(s)`,
      });
    }

    return {
      deletedCount: deletedSnapshots.length,
      deletedSnapshots,
    };
  },
});

export const suggestCategory = action({
  args: {
    note: v.string(),
    type: v.union(v.literal("income"), v.literal("expense")),
    availableCategories: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) {
      throw new ConvexError("Not authenticated");
    }
    if (!args.note.trim()) return null;

    const customList =
      args.availableCategories && args.availableCategories.length > 0
        ? args.availableCategories.map((name) => ({ value: name, label: name }))
        : undefined;

    const categories = customList
      ? customList.map((c) => c.value).join(", ")
      : args.type === "expense"
        ? EXPENSE_CATEGORIES.map((c) => c.value).join(", ")
        : INCOME_CATEGORIES.map((c) => c.value).join(", ");

    const prompt = `You are a finance categorization assistant. Based on this transaction note: "${args.note}", suggest the most appropriate category from this exact list: [${categories}]. Respond with ONLY the exact category name from the list, nothing else. If none fit perfectly, return "Others".`;

    const text = await askGemini(prompt);
    if (!text) return null;

    const cleanText = text.replace(/["']/g, "").trim();
    return parseGeminiCategorySuggestion(cleanText, args.type, customList);
  },
});

export const getTotals = query({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const userId = await getCurrentUserId(ctx);
    if (!userId) {
      return {
        totalIncome: 0,
        totalExpenses: 0,
        totalSaved: 0,
        remainingBalance: 0,
      };
    }

    const currentMonthTx = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q
          .eq("userId", userId)
          .gte("date", `${args.month}-01`)
          .lte("date", `${args.month}-31`)
      )
      .collect();

    const { totalIncome, totalExpenses, totalSaved, remainingBalance } =
      calculateMonthlyTotals(currentMonthTx);

    return {
      totalIncome,
      totalExpenses,
      totalSaved,
      remainingBalance,
    };
  },
});

export const getTransactions = query({
  args: {
    type: v.optional(v.union(v.literal("income"), v.literal("expense"))),
    category: v.optional(v.string()),
    paymentMethod: v.optional(v.string()),
    search: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    sortBy: v.optional(
      v.union(
        v.literal("date_desc"),
        v.literal("date_asc"),
        v.literal("amount_desc"),
        v.literal("amount_asc")
      )
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    const hasAdvancedFilterOrSort =
      Boolean(args.search?.trim()) ||
      Boolean(args.paymentMethod) ||
      (args.sortBy !== undefined && args.sortBy !== "date_desc");

    if (!hasAdvancedFilterOrSort) {
      let q = ctx.db
        .query("transactions")
        .withIndex("by_user_and_date", (q) => {
          const base = q.eq("userId", userId);
          if (args.startDate && args.endDate) {
            return base.gte("date", args.startDate).lte("date", args.endDate);
          }
          if (args.startDate) {
            return base.gte("date", args.startDate);
          }
          if (args.endDate) {
            return base.lte("date", args.endDate);
          }
          return base;
        })
        .order("desc");

      if (args.type) {
        q = q.filter((q) => q.eq(q.field("type"), args.type));
      }
      if (args.category) {
        q = q.filter((q) => q.eq(q.field("category"), args.category));
      }

      return await q.paginate(args.paginationOpts);
    }

    // Bounded window scan when text search, paymentMethod, or custom sort is active
    let rows = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) => {
        const base = q.eq("userId", userId);
        if (args.startDate && args.endDate) {
          return base.gte("date", args.startDate).lte("date", args.endDate);
        }
        if (args.startDate) {
          return base.gte("date", args.startDate);
        }
        if (args.endDate) {
          return base.lte("date", args.endDate);
        }
        return base;
      })
      .order("desc")
      .collect();

    if (args.type) {
      rows = rows.filter((r) => r.type === args.type);
    }
    if (args.category) {
      rows = rows.filter((r) => r.category === args.category);
    }
    if (args.paymentMethod) {
      rows = rows.filter((r) => r.paymentMethod === args.paymentMethod);
    }
    if (args.search?.trim()) {
      const needle = args.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(needle) ||
          (r.note && r.note.toLowerCase().includes(needle)) ||
          r.category.toLowerCase().includes(needle)
      );
    }

    const sortBy = args.sortBy ?? "date_desc";
    rows.sort((a, b) => {
      if (sortBy === "date_asc") return a.date.localeCompare(b.date);
      if (sortBy === "amount_desc") return b.amount - a.amount;
      if (sortBy === "amount_asc") return a.amount - b.amount;
      return b.date.localeCompare(a.date);
    });

    const offset = args.paginationOpts.cursor
      ? parseInt(args.paginationOpts.cursor, 10) || 0
      : 0;
    const limit = args.paginationOpts.numItems;
    const page = rows.slice(offset, offset + limit);
    const nextOffset = offset + page.length;
    const isDone = nextOffset >= rows.length;

    return {
      page,
      isDone,
      continueCursor: isDone ? "" : String(nextOffset),
    };
  },
});

export const getMonthOverMonthTrend = query({
  args: {
    currentMonth: v.string(),
    previousMonth: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;

    const sumForMonth = async (month: string) => {
      const txs = await ctx.db
        .query("transactions")
        .withIndex("by_user_and_date", (q) =>
          q
            .eq("userId", userId)
            .gte("date", `${month}-01`)
            .lte("date", `${month}-31`)
        )
        .collect();

      const totals = calculateMonthlyTotals(txs);
      return { income: totals.totalIncome, expenses: totals.totalExpenses };
    };

    const current = await sumForMonth(args.currentMonth);
    const previous = await sumForMonth(args.previousMonth);

    const calcTrend = (curr: number, prev: number): number | null => {
      if (prev === 0) return null;
      return Math.round(((curr - prev) / prev) * 100);
    };

    return {
      incomeTrend: calcTrend(current.income, previous.income),
      expenseTrend: calcTrend(current.expenses, previous.expenses),
    };
  },
});
