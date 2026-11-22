// convex/budgets.ts
// Queries and mutations for monthly budget management.
// Uses the `budgets` table defined in schema.ts.
import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Returns all persisted budget records for the given month.
 * Empty months remain empty — no implicit carry-over from previous months.
 */
export const getBudgets = query({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    if (!MONTH_REGEX.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    return await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();
  },
});

/**
 * Upserts a single category budget limit for the given month.
 */
export const setBudgetLimit = mutation({
  args: {
    month: v.string(),
    category: v.string(),
    monthlyLimit: v.number(),
    icon: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!MONTH_REGEX.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const trimmedCategory = args.category.trim();
    if (!trimmedCategory) {
      throw new ConvexError("Category name cannot be empty.");
    }

    if (
      typeof args.monthlyLimit !== "number" ||
      !Number.isFinite(args.monthlyLimit) ||
      args.monthlyLimit <= 0
    ) {
      throw new ConvexError(
        `Budget for "${trimmedCategory}" must be greater than ₱0.`
      );
    }

    const userId = await requireUserId(ctx);

    const existingMonthBudgets = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();

    const existing = existingMonthBudgets.find(
      (b) => b.category.toLowerCase() === trimmedCategory.toLowerCase()
    );

    if (existing) {
      await ctx.db.patch(existing._id, {
        category: trimmedCategory,
        monthlyLimit: args.monthlyLimit,
        ...(args.icon !== undefined ? { icon: args.icon } : {}),
        ...(args.description !== undefined
          ? { description: args.description }
          : {}),
      });

      await logActivity(ctx, {
        userId,
        entityType: "budget",
        action: "update",
        summary: `Updated "${trimmedCategory}" budget to ₱${args.monthlyLimit.toLocaleString()} for ${args.month}`,
      });

      return existing._id;
    }

    const id = await ctx.db.insert("budgets", {
      userId,
      category: trimmedCategory,
      monthlyLimit: args.monthlyLimit,
      month: args.month,
      icon: args.icon,
      description: args.description,
    });

    await logActivity(ctx, {
      userId,
      entityType: "budget",
      action: "create",
      summary: `Set "${trimmedCategory}" budget to ₱${args.monthlyLimit.toLocaleString()} for ${args.month}`,
    });

    return id;
  },
});

/**
 * Permanently removes a category budget row for the given month.
 */
export const removeBudget = mutation({
  args: {
    budgetId: v.optional(v.id("budgets")),
    month: v.optional(v.string()),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    let target = args.budgetId ? await ctx.db.get(args.budgetId) : null;
    if (target && target.userId !== userId) {
      throw new ConvexError("Budget not found.");
    }

    if (!target && args.month && args.category) {
      if (!MONTH_REGEX.test(args.month)) {
        throw new ConvexError("Invalid month format. Expected YYYY-MM.");
      }
      const trimmedCategory = args.category.trim().toLowerCase();
      const monthBudgets = await ctx.db
        .query("budgets")
        .withIndex("by_user_and_month", (q) =>
          q.eq("userId", userId).eq("month", args.month!)
        )
        .collect();
      target =
        monthBudgets.find(
          (b) => b.category.toLowerCase() === trimmedCategory
        ) ?? null;
    }

    if (!target) {
      return { removed: false };
    }

    await ctx.db.delete(target._id);

    await logActivity(ctx, {
      userId,
      entityType: "budget",
      action: "delete",
      summary: `Removed "${target.category}" budget for ${target.month}`,
    });

    return {
      removed: true,
      category: target.category,
      monthlyLimit: target.monthlyLimit,
      month: target.month,
      icon: target.icon,
      description: target.description,
    };
  },
});

/**
 * Explicitly copies previous month's budgets into the target month.
 * Idempotent: skips categories that already have a budget in the target month.
 */
export const copyBudgetsFromPreviousMonth = mutation({
  args: {
    month: v.string(),
  },
  handler: async (ctx, args) => {
    if (!MONTH_REGEX.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const userId = await requireUserId(ctx);

    const [yearStr, monthStr] = args.month.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;

    const [currentBudgets, previousBudgets] = await Promise.all([
      ctx.db
        .query("budgets")
        .withIndex("by_user_and_month", (q) =>
          q.eq("userId", userId).eq("month", args.month)
        )
        .collect(),
      ctx.db
        .query("budgets")
        .withIndex("by_user_and_month", (q) =>
          q.eq("userId", userId).eq("month", prevMonthKey)
        )
        .collect(),
    ]);

    const existingCategories = new Set(
      currentBudgets.map((b) => b.category.toLowerCase())
    );

    let copiedCount = 0;
    for (const prev of previousBudgets) {
      if (existingCategories.has(prev.category.toLowerCase())) continue;
      if (prev.monthlyLimit <= 0) continue;

      await ctx.db.insert("budgets", {
        userId,
        category: prev.category,
        icon: prev.icon,
        description: prev.description,
        monthlyLimit: prev.monthlyLimit,
        month: args.month,
      });
      existingCategories.add(prev.category.toLowerCase());
      copiedCount++;
    }

    if (copiedCount > 0) {
      await logActivity(ctx, {
        userId,
        entityType: "budget",
        action: "copy",
        summary: `Copied ${copiedCount} budget(s) from ${prevMonthKey} to ${args.month}`,
      });
    }

    return { copiedCount, previousMonth: prevMonthKey };
  },
});

/**
 * Returns expense spending grouped by category for the given month.
 * Excludes "Savings" — those are goal contributions, not discretionary spending.
 * Uses the by_user_and_date index to avoid full table scans.
 */
export const getSpentPerCategory = query({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const userId = await getCurrentUserId(ctx);
    if (!userId) return {};

    // Use the compound index for efficient month-scoped retrieval
    const transactions = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q
          .eq("userId", userId)
          .gte("date", `${args.month}-01`)
          .lte("date", `${args.month}-31`)
      )
      .collect();

    // Aggregate: only expenses, exclude Savings
    const spentMap: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === "expense" && tx.category !== "Savings") {
        spentMap[tx.category] = (spentMap[tx.category] || 0) + tx.amount;
      }
    }

    return spentMap;
  },
});

/**
 * Returns custom categories created by the user for the given month.
 */
export const getCustomCategories = query({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const budgets = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", q =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();

    // Return only categories not in the standard EXPENSE_CATEGORIES list
    const standardValues = [
      "Food & Dining", "Transportation", "Load & Bills",
      "Rent", "Shopping", "Savings", "Others"
    ];

    return budgets
      .filter(b => !standardValues.includes(b.category))
      .map(b => ({
        value: b.category,
        label: b.category,
        icon: b.icon || "more-horizontal",
        description: b.description,
      }));
  },
});

export const patchBudget = internalMutation({
  args: {
    id: v.id("budgets"),
    monthlyLimit: v.number(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      monthlyLimit: args.monthlyLimit,
      ...(args.description !== undefined ? { description: args.description } : {}),
    });
  },
});

export const insertBudget = internalMutation({
  args: {
    userId: v.id("users"),
    category: v.string(),
    monthlyLimit: v.number(),
    month: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("budgets", {
      userId: args.userId,
      category: args.category,
      monthlyLimit: args.monthlyLimit,
      month: args.month,
      description: args.description,
    });
  },
});
