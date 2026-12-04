// convex/categories.ts
import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";
import { getDefaultBucketForCategory } from "../src/lib/budget-presets/starter-presets";

const bucketValidator = v.union(
  v.literal("need"),
  v.literal("want"),
  v.literal("save"),
  v.literal("debt"),
  v.literal("sinking"),
  v.literal("give")
);

export const PROTECTED_CATEGORY_NAMES = new Set(["savings", "uncategorized"]);

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Food & Dining", label: "Food", icon: "utensils", description: "Groceries, restaurants, snacks", bucket: "want" as const, isProtected: false, sortOrder: 1 },
  { name: "Transportation", label: "Transpo", icon: "bus", description: "Gas, commute, parking", bucket: "need" as const, isProtected: false, sortOrder: 2 },
  { name: "Load & Bills", label: "Load", icon: "wifi", description: "Phone load, electricity, internet", bucket: "need" as const, isProtected: false, sortOrder: 3 },
  { name: "Rent", label: "Rent", icon: "home", description: "Monthly rent and housing costs", bucket: "need" as const, isProtected: false, sortOrder: 4 },
  { name: "Shopping", label: "Shopping", icon: "shopping-bag", description: "Clothes, gadgets, personal items", bucket: "want" as const, isProtected: false, sortOrder: 5 },
  { name: "Savings", label: "Savings", icon: "piggy-bank", description: "Goal contributions", bucket: "save" as const, isProtected: true, sortOrder: 6 },
  { name: "Others", label: "Others", icon: "more-horizontal", description: "Miscellaneous expenses", bucket: "want" as const, isProtected: false, sortOrder: 7 },
  { name: "Uncategorized", label: "Uncategorized", icon: "more-horizontal", description: "Reassigned or uncategorized expenses", bucket: "want" as const, isProtected: true, sortOrder: 99 },
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  { name: "Salary", label: "Salary", icon: "briefcase", description: "Regular employment income", isProtected: false, sortOrder: 1 },
  { name: "Allowance", label: "Allowance", icon: "layout", description: "Student or personal allowance", isProtected: false, sortOrder: 2 },
  { name: "Freelance", label: "Freelance", icon: "monitor", description: "Side gigs and client projects", isProtected: false, sortOrder: 3 },
  { name: "Others", label: "Others", icon: "more-horizontal", description: "Other income sources", isProtected: false, sortOrder: 4 },
  { name: "Uncategorized", label: "Uncategorized", icon: "more-horizontal", description: "Reassigned or uncategorized income", isProtected: true, sortOrder: 99 },
] as const;

const normalizeName = (s: string) => s.trim().toLowerCase();

/**
 * Internal helper to seed defaults for a user once and migrate any custom categories
 * from budgets and transactions.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedAndMigrateCategoriesForUser(ctx: any, userId: any, forceMigrate = false) {
  const user = await ctx.db.get(userId);
  const existing = await ctx.db
    .query("categories")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .withIndex("by_user", (q: any) => q.eq("userId", userId))
    .collect();

  const existingKeySet = new Set(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    existing.map((c: any) => `${c.type}:${normalizeName(c.name)}`)
  );

  // Only seed standard defaults if user has never been seeded
  if (!user?.categoriesSeeded) {
    for (const def of DEFAULT_EXPENSE_CATEGORIES) {
      const key = `expense:${normalizeName(def.name)}`;
      if (!existingKeySet.has(key)) {
        await ctx.db.insert("categories", {
          userId,
          name: def.name,
          label: def.label,
          type: "expense",
          icon: def.icon,
          description: def.description,
          bucket: def.bucket,
          isDefault: true,
          isProtected: def.isProtected,
          sortOrder: def.sortOrder,
        });
        existingKeySet.add(key);
      }
    }

    for (const def of DEFAULT_INCOME_CATEGORIES) {
      const key = `income:${normalizeName(def.name)}`;
      if (!existingKeySet.has(key)) {
        await ctx.db.insert("categories", {
          userId,
          name: def.name,
          label: def.label,
          type: "income",
          icon: def.icon,
          description: def.description,
          isDefault: true,
          isProtected: def.isProtected,
          sortOrder: def.sortOrder,
        });
        existingKeySet.add(key);
      }
    }
  }

  // Migrate any custom categories from budgets or transactions if first seed or explicit migration
  if (!user?.categoriesSeeded || forceMigrate) {
    const budgets = await ctx.db
      .query("budgets")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    for (const b of budgets) {
      const trimmed = (b.category || "").trim();
      if (!trimmed) continue;
      const key = `expense:${normalizeName(trimmed)}`;
      if (!existingKeySet.has(key)) {
        await ctx.db.insert("categories", {
          userId,
          name: trimmed,
          label: trimmed,
          type: "expense",
          icon: b.icon || "more-horizontal",
          description: b.description,
          isDefault: false,
          isProtected: false,
          sortOrder: 50,
        });
        existingKeySet.add(key);
      }
    }

    const txs = await ctx.db
      .query("transactions")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect();

    for (const tx of txs) {
      const trimmed = (tx.category || "").trim();
      if (!trimmed) continue;
      const txType = tx.type === "income" ? "income" : "expense";
      const key = `${txType}:${normalizeName(trimmed)}`;
      if (!existingKeySet.has(key)) {
        await ctx.db.insert("categories", {
          userId,
          name: trimmed,
          label: trimmed,
          type: txType,
          icon: "more-horizontal",
          isDefault: false,
          isProtected: false,
          sortOrder: 50,
        });
        existingKeySet.add(key);
      }
    }
  }

  if (user && !user.categoriesSeeded) {
    await ctx.db.patch(userId, { categoriesSeeded: true });
  }
}

export const ensureDefaults = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    await seedAndMigrateCategoriesForUser(ctx, userId, false);
  },
});

export const migrateUserCategories = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    await seedAndMigrateCategoriesForUser(ctx, userId, true);
  },
});

export const list = query({
  args: {
    type: v.optional(v.union(v.literal("expense"), v.literal("income"))),
    includeArchived: v.optional(v.boolean()),
    forPicker: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const user = await ctx.db.get(userId);
    let rows = args.type
      ? await ctx.db
          .query("categories")
          .withIndex("by_user_and_type", (q) =>
            q.eq("userId", userId).eq("type", args.type!)
          )
          .collect()
      : await ctx.db
          .query("categories")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect();

    // If user hasn't run ensureDefaults yet and table is empty, return transient defaults
    if (!user?.categoriesSeeded && rows.length === 0) {
      const fallback = [
        ...DEFAULT_EXPENSE_CATEGORIES.map((d, idx) => ({
          _id: `default_exp_${idx}` as never,
          _creationTime: 0,
          userId,
          name: d.name,
          label: d.label,
          type: "expense" as const,
          icon: d.icon,
          description: d.description,
          bucket: d.bucket,
          isDefault: true,
          isProtected: d.isProtected,
          sortOrder: d.sortOrder,
          archivedAt: undefined,
        })),
        ...DEFAULT_INCOME_CATEGORIES.map((d, idx) => ({
          _id: `default_inc_${idx}` as never,
          _creationTime: 0,
          userId,
          name: d.name,
          label: d.label,
          type: "income" as const,
          icon: d.icon,
          description: d.description,
          bucket: undefined,
          isDefault: true,
          isProtected: d.isProtected,
          sortOrder: d.sortOrder,
          archivedAt: undefined,
        })),
      ];
      rows = args.type ? fallback.filter((r) => r.type === args.type) : fallback;
    }

    if (!args.includeArchived) {
      rows = rows.filter((r) => !r.archivedAt);
    }

    if (args.forPicker) {
      rows = rows.filter((r) => normalizeName(r.name) !== "uncategorized");
    } else if (rows.some((r) => normalizeName(r.name) === "uncategorized")) {
      const txs = await ctx.db
        .query("transactions")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      const hasUncategorizedTx = (type: "expense" | "income") =>
        txs.some(
          (t) =>
            t.type === type && normalizeName(t.category) === "uncategorized"
        );

      rows = rows.filter((r) => {
        if (normalizeName(r.name) !== "uncategorized") return true;
        return hasUncategorizedTx(r.type);
      });
    }

    return rows
      .sort((a, b) => (a.sortOrder ?? 50) - (b.sortOrder ?? 50))
      .map((r) => ({
        ...r,
        bucket:
          r.type === "expense"
            ? r.bucket ?? getDefaultBucketForCategory(r.name)
            : undefined,
        value: r.name,
        label: r.label || r.name,
      }));
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    type: v.union(v.literal("expense"), v.literal("income")),
    icon: v.string(),
    description: v.optional(v.string()),
    bucket: v.optional(bucketValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await seedAndMigrateCategoriesForUser(ctx, userId, false);

    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new ConvexError("Category name cannot be empty.");
    }
    if (trimmedName.length > 50) {
      throw new ConvexError("Category name cannot exceed 50 characters.");
    }

    const existing = await ctx.db
      .query("categories")
      .withIndex("by_user_and_type", (q) =>
        q.eq("userId", userId).eq("type", args.type)
      )
      .collect();

    const duplicate = existing.find(
      (c) => normalizeName(c.name) === normalizeName(trimmedName)
    );
    if (duplicate) {
      throw new ConvexError(`Category "${trimmedName}" already exists.`);
    }

    const id = await ctx.db.insert("categories", {
      userId,
      name: trimmedName,
      label: trimmedName,
      type: args.type,
      icon: args.icon || "more-horizontal",
      description: args.description?.trim() || undefined,
      ...(args.type === "expense"
        ? { bucket: args.bucket ?? getDefaultBucketForCategory(trimmedName) }
        : {}),
      isDefault: false,
      isProtected: false,
      sortOrder: 50,
    });

    await logActivity(ctx, {
      userId,
      entityType: "category",
      action: "create",
      summary: `Created ${args.type} category "${trimmedName}"`,
    });

    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("categories"),
    name: v.string(),
    icon: v.string(),
    description: v.optional(v.string()),
    bucket: v.optional(bucketValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const cat = await ctx.db.get(args.id);
    if (!cat || cat.userId !== userId) {
      throw new ConvexError("Category not found.");
    }

    if (cat.isProtected || PROTECTED_CATEGORY_NAMES.has(normalizeName(cat.name))) {
      throw new ConvexError(`System category "${cat.name}" is protected and cannot be modified.`);
    }

    const trimmedName = args.name.trim();
    if (!trimmedName) {
      throw new ConvexError("Category name cannot be empty.");
    }
    if (trimmedName.length > 50) {
      throw new ConvexError("Category name cannot exceed 50 characters.");
    }

    const existing = await ctx.db
      .query("categories")
      .withIndex("by_user_and_type", (q) =>
        q.eq("userId", userId).eq("type", cat.type)
      )
      .collect();

    const duplicate = existing.find(
      (c) =>
        c._id !== cat._id &&
        normalizeName(c.name) === normalizeName(trimmedName)
    );
    if (duplicate) {
      throw new ConvexError(`Category "${trimmedName}" already exists.`);
    }

    const oldName = cat.name;
    await ctx.db.patch(cat._id, {
      name: trimmedName,
      label: trimmedName,
      icon: args.icon || cat.icon,
      description: args.description?.trim() || undefined,
      ...(cat.type === "expense" && args.bucket !== undefined
        ? { bucket: args.bucket }
        : {}),
    });

    // Cascade rename to transactions and budgets
    if (oldName !== trimmedName) {
      const txs = await ctx.db
        .query("transactions")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const tx of txs) {
        if (tx.category === oldName && tx.type === cat.type) {
          await ctx.db.patch(tx._id, { category: trimmedName });
        }
      }

      const budgets = await ctx.db
        .query("budgets")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const b of budgets) {
        if (b.category === oldName) {
          await ctx.db.patch(b._id, {
            category: trimmedName,
            icon: args.icon || b.icon,
            description: args.description?.trim() || b.description,
          });
        }
      }
    }

    await logActivity(ctx, {
      userId,
      entityType: "category",
      action: "update",
      summary:
        oldName !== trimmedName
          ? `Renamed category "${oldName}" to "${trimmedName}"`
          : `Updated category "${trimmedName}"`,
    });
  },
});

export const archive = mutation({
  args: { id: v.id("categories") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const cat = await ctx.db.get(args.id);
    if (!cat || cat.userId !== userId) {
      throw new ConvexError("Category not found.");
    }

    if (cat.isProtected || PROTECTED_CATEGORY_NAMES.has(normalizeName(cat.name))) {
      throw new ConvexError(`System category "${cat.name}" is protected and cannot be archived.`);
    }

    await ctx.db.patch(cat._id, { archivedAt: new Date().toISOString() });

    await logActivity(ctx, {
      userId,
      entityType: "category",
      action: "archive",
      summary: `Archived category "${cat.name}"`,
    });
  },
});

export const restore = mutation({
  args: { id: v.id("categories") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const cat = await ctx.db.get(args.id);
    if (!cat || cat.userId !== userId) {
      throw new ConvexError("Category not found.");
    }

    await ctx.db.patch(cat._id, { archivedAt: undefined });

    await logActivity(ctx, {
      userId,
      entityType: "category",
      action: "restore",
      summary: `Restored category "${cat.name}"`,
    });
  },
});

export const remove = mutation({
  args: {
    id: v.id("categories"),
    reassignTo: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const cat = await ctx.db.get(args.id);
    if (!cat || cat.userId !== userId) {
      throw new ConvexError("Category not found.");
    }

    if (cat.isProtected || PROTECTED_CATEGORY_NAMES.has(normalizeName(cat.name))) {
      throw new ConvexError(`System category "${cat.name}" is protected and cannot be deleted.`);
    }

    const destination = args.reassignTo?.trim() || "Uncategorized";
    const txs = await ctx.db
      .query("transactions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const matchingTxs = txs.filter(
      (tx) => tx.category === cat.name && tx.type === cat.type
    );

    for (const tx of matchingTxs) {
      await ctx.db.patch(tx._id, { category: destination });
    }

    // Remove any budget rows for this category
    const budgets = await ctx.db
      .query("budgets")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const b of budgets) {
      if (b.category === cat.name) {
        await ctx.db.delete(b._id);
      }
    }

    await ctx.db.delete(cat._id);

    await logActivity(ctx, {
      userId,
      entityType: "category",
      action: "delete",
      summary:
        matchingTxs.length > 0
          ? `Deleted category "${cat.name}" and moved ${matchingTxs.length} transaction(s) to "${destination}"`
          : `Deleted category "${cat.name}"`,
    });
  },
});
