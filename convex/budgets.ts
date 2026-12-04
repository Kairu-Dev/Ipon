// convex/budgets.ts
// Queries and mutations for monthly budget management.
// Uses the `budgets` table defined in schema.ts.
import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";
import { calculateMonthlyTotals } from "../src/lib/finance/transactions";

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

    const rows = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();

    return rows.sort((a, b) => {
      const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a._creationTime - b._creationTime;
    });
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
    color: v.optional(v.string()),
    description: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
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
        ...(args.color !== undefined ? { color: args.color } : {}),
        ...(args.description !== undefined
          ? { description: args.description }
          : {}),
        ...(args.sortOrder !== undefined ? { sortOrder: args.sortOrder } : {}),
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
      color: args.color,
      description: args.description,
      sortOrder: args.sortOrder ?? existingMonthBudgets.length,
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
      color: target.color,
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
        color: prev.color,
        description: prev.description,
        monthlyLimit: prev.monthlyLimit,
        month: args.month,
        sortOrder: prev.sortOrder,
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
 * Persists a user-arranged drag-and-drop sort order for the given month's budget rows.
 */
export const reorderBudgets = mutation({
  args: {
    month: v.string(),
    orderedCategories: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    if (!MONTH_REGEX.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }
    const userId = await requireUserId(ctx);
    const monthBudgets = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();

    const byLower = new Map(
      monthBudgets.map((b) => [b.category.toLowerCase(), b])
    );

    for (let i = 0; i < args.orderedCategories.length; i++) {
      const cat = args.orderedCategories[i].toLowerCase();
      const target = byLower.get(cat);
      if (target) {
        await ctx.db.patch(target._id, { sortOrder: i });
      }
    }
    return { reordered: args.orderedCategories.length };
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

    return calculateMonthlyTotals(transactions).spentByCategory;
  },
});

export const patchBudget = internalMutation({
  args: {
    id: v.id("budgets"),
    monthlyLimit: v.number(),
    icon: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    await ctx.db.patch(args.id, {
      monthlyLimit: args.monthlyLimit,
      ...(args.icon !== undefined ? { icon: args.icon } : {}),
      ...(args.description !== undefined ? { description: args.description } : {}),
    });
    if (existing) {
      await logActivity(ctx, {
        userId: existing.userId,
        entityType: "budget",
        action: "update",
        summary: `Updated "${existing.category}" budget to ₱${args.monthlyLimit.toLocaleString()} for ${existing.month}`,
      });
    }
  },
});

export const insertBudget = internalMutation({
  args: {
    userId: v.id("users"),
    category: v.string(),
    monthlyLimit: v.number(),
    month: v.string(),
    icon: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("budgets", {
      userId: args.userId,
      category: args.category,
      monthlyLimit: args.monthlyLimit,
      month: args.month,
      icon: args.icon,
      description: args.description,
    });
    await logActivity(ctx, {
      userId: args.userId,
      entityType: "budget",
      action: "create",
      summary: `Set "${args.category}" budget to ₱${args.monthlyLimit.toLocaleString()} for ${args.month}`,
    });
    return id;
  },
});
