// convex/paymentMethods.ts
import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";
import {
  calculateWalletBalances,
  computeReconciliationDelta,
} from "../src/lib/finance/wallets";

export const PROTECTED_PAYMENT_METHODS = new Set(["main savings"]);

export const DEFAULT_PAYMENT_METHODS = [
  { name: "Cash", icon: "wallet", isProtected: false, sortOrder: 1 },
  { name: "GCash", icon: "smartphone", isProtected: false, sortOrder: 2 },
  { name: "Maya", icon: "smartphone", isProtected: false, sortOrder: 3 },
  { name: "Debit Card", icon: "credit-card", isProtected: false, sortOrder: 4 },
  { name: "Bank Transfer", icon: "landmark", isProtected: false, sortOrder: 5 },
  { name: "Main Savings", icon: "piggy-bank", isProtected: true, sortOrder: 6 },
  { name: "Others", icon: "more-horizontal", isProtected: false, sortOrder: 7 },
] as const;

const normalizeName = (s: string) => s.trim().toLowerCase();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedAndMigratePaymentMethodsForUser(ctx: any, userId: any) {
  const user = await ctx.db.get(userId);
  const existing = await ctx.db
    .query("paymentMethods")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .withIndex("by_user", (q: any) => q.eq("userId", userId))
    .collect();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const existingNames = new Set(existing.map((m: any) => normalizeName(m.name)));

  if (!user?.paymentMethodsSeeded) {
    for (const def of DEFAULT_PAYMENT_METHODS) {
      if (!existingNames.has(normalizeName(def.name))) {
        await ctx.db.insert("paymentMethods", {
          userId,
          name: def.name,
          icon: def.icon,
          isDefault: true,
          isProtected: def.isProtected,
          sortOrder: def.sortOrder,
        });
        existingNames.add(normalizeName(def.name));
      }
    }

    const txs = await ctx.db
      .query("transactions")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    for (const tx of txs) {
      const trimmed = (tx.paymentMethod || "").trim();
      if (!trimmed) continue;
      if (!existingNames.has(normalizeName(trimmed))) {
        await ctx.db.insert("paymentMethods", {
          userId,
          name: trimmed,
          icon: "wallet",
          isDefault: false,
          isProtected: false,
          sortOrder: 50,
        });
        existingNames.add(normalizeName(trimmed));
      }
    }

    if (user) {
      await ctx.db.patch(userId, { paymentMethodsSeeded: true });
    }
  }
}

export const ensureDefaults = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    await seedAndMigratePaymentMethodsForUser(ctx, userId);
  },
});

export const list = query({
  args: {
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const user = await ctx.db.get(userId);
    let rows = await ctx.db
      .query("paymentMethods")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    if (!user?.paymentMethodsSeeded && rows.length === 0) {
      rows = DEFAULT_PAYMENT_METHODS.map((d, idx) => ({
        _id: `default_pm_${idx}` as never,
        _creationTime: 0,
        userId,
        name: d.name,
        icon: d.icon,
        isDefault: true,
        isProtected: d.isProtected,
        sortOrder: d.sortOrder,
        archivedAt: undefined,
      }));
    }

    if (!args.includeArchived) {
      rows = rows.filter((r) => !r.archivedAt);
    }

    return rows.sort((a, b) => (a.sortOrder ?? 50) - (b.sortOrder ?? 50));
  },
});

export const listWithBalances = query({
  args: {
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) {
      return { wallets: [], totalWalletBalance: 0 };
    }

    const user = await ctx.db.get(userId);
    let rows = await ctx.db
      .query("paymentMethods")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    if (!user?.paymentMethodsSeeded && rows.length === 0) {
      rows = DEFAULT_PAYMENT_METHODS.map((d, idx) => ({
        _id: `default_pm_${idx}` as never,
        _creationTime: 0,
        userId,
        name: d.name,
        icon: d.icon,
        isDefault: true,
        isProtected: d.isProtected,
        sortOrder: d.sortOrder,
        archivedAt: undefined,
        openingBalance: 0,
        openingBalanceDate: undefined,
      }));
    }

    if (!args.includeArchived) {
      rows = rows.filter((r) => !r.archivedAt);
    }

    rows.sort((a, b) => (a.sortOrder ?? 50) - (b.sortOrder ?? 50));

    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const balances = calculateWalletBalances(
      rows.map((r) => ({
        name: r.name,
        openingBalance: r.openingBalance,
        openingBalanceDate: r.openingBalanceDate,
      })),
      txs.map((t) => ({
        type: t.type,
        amount: t.amount,
        paymentMethod: t.paymentMethod,
        date: t.date,
        category: t.category,
        entryKind: t.entryKind,
      }))
    );

    const wallets = rows.map((r) => {
      const summary = balances.byWallet[r.name];
      return {
        ...r,
        openingBalance: summary?.openingBalance ?? 0,
        openingBalanceDate: r.openingBalanceDate,
        inflows: summary?.inflows ?? 0,
        outflows: summary?.outflows ?? 0,
        runningBalance: summary?.runningBalance ?? 0,
        transactionCount: summary?.transactionCount ?? 0,
      };
    });

    return {
      wallets,
      totalWalletBalance: balances.totalWalletBalance,
    };
  },
});

export const setOpeningBalance = mutation({
  args: {
    id: v.id("paymentMethods"),
    openingBalance: v.number(),
    openingBalanceDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }
    if (typeof args.openingBalance !== "number" || !Number.isFinite(args.openingBalance)) {
      throw new ConvexError("Opening balance must be a valid number.");
    }
    if (
      args.openingBalanceDate !== undefined &&
      args.openingBalanceDate !== "" &&
      !/^\d{4}-\d{2}-\d{2}$/.test(args.openingBalanceDate)
    ) {
      throw new ConvexError("Invalid opening balance date. Expected YYYY-MM-DD.");
    }

    const cleanedDate = args.openingBalanceDate?.trim() || undefined;
    await ctx.db.patch(pm._id, {
      openingBalance: Math.round(args.openingBalance * 100) / 100,
      openingBalanceDate: cleanedDate,
    });

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "update",
      summary: `Set opening balance for "${pm.name}" to ₱${args.openingBalance.toLocaleString("en-PH")}`,
    });

    return pm._id;
  },
});

export const reconcileBalance = mutation({
  args: {
    id: v.id("paymentMethods"),
    actualBalance: v.number(),
    date: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }
    if (typeof args.actualBalance !== "number" || !Number.isFinite(args.actualBalance)) {
      throw new ConvexError("Actual balance must be a valid number.");
    }

    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const balances = calculateWalletBalances(
      [
        {
          name: pm.name,
          openingBalance: pm.openingBalance,
          openingBalanceDate: pm.openingBalanceDate,
        },
      ],
      txs.map((t) => ({
        type: t.type,
        amount: t.amount,
        paymentMethod: t.paymentMethod,
        date: t.date,
        category: t.category,
        entryKind: t.entryKind,
      }))
    );

    const currentBalance = balances.byWallet[pm.name]?.runningBalance ?? 0;
    const adjustment = computeReconciliationDelta(currentBalance, args.actualBalance);
    if (!adjustment) {
      return { reconciled: false, delta: 0, runningBalance: currentBalance };
    }

    const phtToday =
      args.date && /^\d{4}-\d{2}-\d{2}$/.test(args.date)
        ? args.date
        : new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const txId = await ctx.db.insert("transactions", {
      userId,
      type: adjustment.type,
      title: "Balance Reconciliation",
      amount: adjustment.amount,
      category: "Balance Reconciliation",
      paymentMethod: pm.name,
      date: phtToday,
      note: `Reconciled from ₱${currentBalance.toLocaleString("en-PH")} to ₱${args.actualBalance.toLocaleString("en-PH")}`,
      entryKind: "reconciliation",
    });

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "reconcile",
      summary: `Reconciled "${pm.name}" (${adjustment.delta > 0 ? "+" : "-"}₱${adjustment.amount.toLocaleString("en-PH")})`,
    });

    return {
      reconciled: true,
      delta: adjustment.delta,
      transactionId: txId,
      runningBalance: Math.round(args.actualBalance * 100) / 100,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await seedAndMigratePaymentMethodsForUser(ctx, userId);

    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new ConvexError("Payment method name cannot be empty.");
    }
    if (trimmedName.length > 50) {
      throw new ConvexError("Payment method name cannot exceed 50 characters.");
    }

    const existing = await ctx.db
      .query("paymentMethods")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const duplicate = existing.find(
      (m) => normalizeName(m.name) === normalizeName(trimmedName)
    );
    if (duplicate) {
      throw new ConvexError(`Payment method "${trimmedName}" already exists.`);
    }

    const id = await ctx.db.insert("paymentMethods", {
      userId,
      name: trimmedName,
      icon: args.icon || "wallet",
      isDefault: false,
      isProtected: false,
      sortOrder: 50,
    });

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "create",
      summary: `Added payment method "${trimmedName}"`,
    });

    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("paymentMethods"),
    name: v.string(),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }

    if (pm.isProtected || PROTECTED_PAYMENT_METHODS.has(normalizeName(pm.name))) {
      throw new ConvexError(`System payment method "${pm.name}" cannot be modified.`);
    }

    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new ConvexError("Payment method name cannot be empty.");
    }
    if (trimmedName.length > 50) {
      throw new ConvexError("Payment method name cannot exceed 50 characters.");
    }

    const existing = await ctx.db
      .query("paymentMethods")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const duplicate = existing.find(
      (m) =>
        m._id !== pm._id && normalizeName(m.name) === normalizeName(trimmedName)
    );
    if (duplicate) {
      throw new ConvexError(`Payment method "${trimmedName}" already exists.`);
    }

    const oldName = pm.name;
    await ctx.db.patch(pm._id, {
      name: trimmedName,
      icon: args.icon || pm.icon,
    });

    if (oldName !== trimmedName) {
      const txs = await ctx.db
        .query("transactions")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const tx of txs) {
        if (tx.paymentMethod === oldName) {
          await ctx.db.patch(tx._id, { paymentMethod: trimmedName });
        }
      }

      const user = await ctx.db.get(userId);
      if (user?.defaultPaymentMethod === oldName) {
        await ctx.db.patch(userId, { defaultPaymentMethod: trimmedName });
      }
    }

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "update",
      summary:
        oldName !== trimmedName
          ? `Renamed payment method "${oldName}" to "${trimmedName}"`
          : `Updated payment method "${trimmedName}"`,
    });
  },
});

export const archive = mutation({
  args: { id: v.id("paymentMethods") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }

    if (pm.isProtected || PROTECTED_PAYMENT_METHODS.has(normalizeName(pm.name))) {
      throw new ConvexError(`System payment method "${pm.name}" cannot be archived.`);
    }

    await ctx.db.patch(pm._id, { archivedAt: new Date().toISOString() });

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "archive",
      summary: `Archived payment method "${pm.name}"`,
    });
  },
});

export const restore = mutation({
  args: { id: v.id("paymentMethods") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }

    await ctx.db.patch(pm._id, { archivedAt: undefined });

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "restore",
      summary: `Restored payment method "${pm.name}"`,
    });
  },
});

export const remove = mutation({
  args: {
    id: v.id("paymentMethods"),
    reassignTo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const pm = await ctx.db.get(args.id);
    if (!pm || pm.userId !== userId) {
      throw new ConvexError("Payment method not found.");
    }

    if (pm.isProtected || PROTECTED_PAYMENT_METHODS.has(normalizeName(pm.name))) {
      throw new ConvexError(`System payment method "${pm.name}" cannot be deleted.`);
    }

    const destination = args.reassignTo?.trim() || "Others";
    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const matchingTxs = txs.filter((tx) => tx.paymentMethod === pm.name);
    for (const tx of matchingTxs) {
      await ctx.db.patch(tx._id, { paymentMethod: destination });
    }

    const user = await ctx.db.get(userId);
    if (user?.defaultPaymentMethod === pm.name) {
      await ctx.db.patch(userId, { defaultPaymentMethod: destination });
    }

    await ctx.db.delete(pm._id);

    await logActivity(ctx, {
      userId,
      entityType: "payment_method",
      action: "delete",
      summary:
        matchingTxs.length > 0
          ? `Deleted payment method "${pm.name}" and reassigned ${matchingTxs.length} transaction(s) to "${destination}"`
          : `Deleted payment method "${pm.name}"`,
    });
  },
});
