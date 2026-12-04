import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";

export const getGoals = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    
    return await ctx.db
      .query("goals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

export const createGoal = mutation({
  args: {
    name: v.string(),
    icon: v.string(),
    targetAmount: v.number(),
    initialDeposit: v.optional(v.number()),
    deadline: v.string(),
    date: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    const trimmedName = args.name.trim();
    if (trimmedName.length === 0) {
      throw new ConvexError("Goal name cannot be empty");
    }

    if (args.targetAmount <= 0 || args.targetAmount > 9999999) {
      throw new ConvexError("Target amount must be between ₱1 and ₱9,999,999");
    }

    const initialDeposit = args.initialDeposit ?? 0;
    if (initialDeposit > args.targetAmount) {
      throw new ConvexError("Initial deposit cannot exceed target amount");
    }

    if (initialDeposit < 0) {
      throw new ConvexError("Initial deposit cannot be negative");
    }

    if (args.deadline < args.date) {
      throw new ConvexError("Deadline must be in the future");
    }

    const isCompleted = initialDeposit >= args.targetAmount;
    const completedAt = isCompleted ? args.date : undefined;

    const goalId = await ctx.db.insert("goals", {
      userId,
      name: trimmedName,
      icon: args.icon,
      targetAmount: args.targetAmount,
      savedAmount: initialDeposit,
      deadline: args.deadline,
      isCompleted,
      ...(completedAt && { completedAt }),
    });

    if (initialDeposit > 0) {
      await ctx.db.insert("transactions", {
        userId,
        type: "expense",
        title: `Goal Deposit: ${args.name.trim()}`,
        amount: initialDeposit,
        category: "Savings",
        paymentMethod: "Main Savings",
        date: args.date,
        goalId,
      });
    }

    await logActivity(ctx, {
      userId,
      entityType: "goal",
      action: "create",
      summary: `Created savings goal "${trimmedName}" (target ₱${args.targetAmount.toLocaleString("en-PH")})`,
    });

    return goalId;
  },
});

export const getGoal = query({
  args: { id: v.id("goals") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    
    const goal = await ctx.db.get(args.id);
    if (!goal || goal.userId !== userId) return null;
    
    return goal;
  },
});

export const contributeToGoal = mutation({
  args: {
    goalId: v.id("goals"),
    amount: v.number(),
    date: v.string(), // ISO date string "YYYY-MM-DD"
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!isoDateRegex.test(args.date)) {
      throw new ConvexError("Invalid date format. Expected YYYY-MM-DD");
    }

    if (args.amount <= 0) {
      throw new ConvexError("Amount must be greater than 0");
    }

    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) {
      throw new ConvexError("Goal not found");
    }

    const newSavedAmount = goal.savedAmount + args.amount;
    const isNowCompleted = newSavedAmount >= goal.targetAmount;
    
    // Only update completion state if it wasn't already completed
    const completionUpdate = (!goal.isCompleted && isNowCompleted) 
      ? { isCompleted: true, completedAt: args.date }
      : {};

    await ctx.db.patch(args.goalId, {
      savedAmount: newSavedAmount,
      ...completionUpdate,
    });

    const txId = await ctx.db.insert("transactions", {
      userId,
      type: "expense",
      title: `${goal.name} contribution`,
      amount: args.amount,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: args.date,
      goalId: args.goalId,
    });

    await logActivity(ctx, {
      userId,
      entityType: "goal",
      action: "contribute",
      summary: `Contributed ₱${args.amount.toLocaleString("en-PH")} to goal "${goal.name}"`,
    });

    return {
      transactionId: txId,
      previousSavedAmount: goal.savedAmount,
      previousIsCompleted: goal.isCompleted,
      previousCompletedAt: goal.completedAt,
      newSavedAmount,
    };
  },
});

export const updateGoal = mutation({
  args: {
    goalId: v.id("goals"),
    name: v.string(),
    icon: v.string(),
    targetAmount: v.number(),
    deadline: v.string(),
    date: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) {
      throw new ConvexError("Goal not found");
    }

    const trimmedName = args.name.trim();
    if (trimmedName.length === 0) {
      throw new ConvexError("Goal name cannot be empty");
    }

    if (args.targetAmount <= 0 || args.targetAmount > 9999999) {
      throw new ConvexError("Target amount must be between ₱1 and ₱9,999,999");
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.deadline)) {
      throw new ConvexError("Invalid deadline format. Expected YYYY-MM-DD");
    }

    const todayStr = args.date || new Date().toISOString().slice(0, 10);
    const isNowCompleted = goal.savedAmount >= args.targetAmount;
    const completedAt = isNowCompleted
      ? goal.completedAt || todayStr
      : undefined;

    await ctx.db.patch(args.goalId, {
      name: trimmedName,
      icon: args.icon,
      targetAmount: args.targetAmount,
      deadline: args.deadline,
      isCompleted: isNowCompleted,
      completedAt,
    });

    await logActivity(ctx, {
      userId,
      entityType: "goal",
      action: "update",
      summary: `Updated savings goal "${trimmedName}" (target ₱${args.targetAmount.toLocaleString("en-PH")})`,
    });

    return args.goalId;
  },
});

export const withdrawFromGoal = mutation({
  args: {
    goalId: v.id("goals"),
    amount: v.number(),
    date: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date)) {
      throw new ConvexError("Invalid date format. Expected YYYY-MM-DD");
    }

    if (args.amount <= 0) {
      throw new ConvexError("Withdrawal amount must be greater than ₱0");
    }

    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) {
      throw new ConvexError("Goal not found");
    }

    if (args.amount > goal.savedAmount) {
      throw new ConvexError(
        `Withdrawal cannot exceed the saved amount of ₱${goal.savedAmount.toLocaleString("en-PH")}`
      );
    }

    const newSavedAmount = Math.max(0, goal.savedAmount - args.amount);
    const isNowCompleted = newSavedAmount >= goal.targetAmount;
    const completedAt = isNowCompleted ? goal.completedAt : undefined;

    await ctx.db.patch(args.goalId, {
      savedAmount: newSavedAmount,
      isCompleted: isNowCompleted,
      completedAt,
    });

    await ctx.db.insert("transactions", {
      userId,
      type: "income",
      title: `Goal Withdrawal: ${goal.name}`,
      amount: args.amount,
      category: "Savings",
      paymentMethod: "Main Savings",
      date: args.date,
      note: args.note?.trim() || undefined,
      goalId: args.goalId,
    });

    await logActivity(ctx, {
      userId,
      entityType: "goal",
      action: "withdraw",
      summary: `Withdrew ₱${args.amount.toLocaleString("en-PH")} from goal "${goal.name}"`,
    });
  },
});

export const deleteGoal = mutation({
  args: {
    goalId: v.id("goals"),
    removeTransactions: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) {
      throw new ConvexError("Goal not found");
    }

    // Query directly linked transactions via the by_goal index
    const directLinked = await ctx.db
      .query("transactions")
      .withIndex("by_goal", (q) => q.eq("goalId", args.goalId))
      .collect();

    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const legacyTitles = new Set([
      `Goal Deposit: ${goal.name}`.toLowerCase(),
      `${goal.name} contribution`.toLowerCase(),
      `Goal Withdrawal: ${goal.name}`.toLowerCase(),
    ]);

    const directIds = new Set(directLinked.map((tx) => tx._id));
    const legacyTxs = txs.filter(
      (tx) =>
        !directIds.has(tx._id) &&
        !tx.goalId &&
        tx.category === "Savings" &&
        legacyTitles.has(tx.title.toLowerCase())
    );
    const linkedTxs = [...directLinked, ...legacyTxs];

    if (args.removeTransactions) {
      for (const tx of linkedTxs) {
        await ctx.db.delete(tx._id);
      }
    } else {
      for (const tx of linkedTxs) {
        if (tx.goalId === args.goalId) {
          await ctx.db.patch(tx._id, { goalId: undefined });
        }
      }
    }

    await ctx.db.delete(args.goalId);

    await logActivity(ctx, {
      userId,
      entityType: "goal",
      action: "delete",
      summary: args.removeTransactions
        ? `Deleted goal "${goal.name}" and removed ${linkedTxs.length} linked transaction(s)`
        : `Deleted goal "${goal.name}" (kept savings transaction history)`,
    });
  },
});

export const getGoalHistory = query({
  args: { goalId: v.id("goals") },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) return [];

    const directLinked = await ctx.db
      .query("transactions")
      .withIndex("by_goal", (q) => q.eq("goalId", args.goalId))
      .collect();

    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const legacyTitles = new Set([
      `Goal Deposit: ${goal.name}`.toLowerCase(),
      `${goal.name} contribution`.toLowerCase(),
      `Goal Withdrawal: ${goal.name}`.toLowerCase(),
    ]);

    const directIds = new Set(directLinked.map((tx) => tx._id));
    const legacyTxs = txs.filter(
      (tx) =>
        !directIds.has(tx._id) &&
        !tx.goalId &&
        tx.category === "Savings" &&
        legacyTitles.has(tx.title.toLowerCase())
    );
    const matching = [...directLinked, ...legacyTxs];

    return matching
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      })
      .map((tx) => ({
        _id: tx._id,
        title: tx.title,
        amount: tx.amount,
        date: tx.date,
        note: tx.note,
        kind: tx.type === "income" ? ("withdrawal" as const) : ("contribution" as const),
      }));
  },
});
