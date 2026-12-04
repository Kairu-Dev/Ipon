import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { getCurrentUserId, requireUserId } from "./lib/auth";
import { logActivity } from "./activityLogs";
import { DEFAULT_EXPENSE_CATEGORIES } from "./categories";
import {
  STARTER_PRESETS,
  applyPreset,
  computeWilsonScore,
  validatePreset,
} from "../src/lib/budget-presets";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PUBLIC_PUBLISHES_PER_24H = 3;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const AUTO_HIDE_MIN_VOTES = 5;
const AUTO_HIDE_MAX_SCORE = -5;

const bucketKindValidator = v.union(
  v.literal("need"),
  v.literal("want"),
  v.literal("save"),
  v.literal("debt"),
  v.literal("sinking"),
  v.literal("give")
);

const presetMethodValidator = v.union(
  v.literal("percent"),
  v.literal("zero_based"),
  v.literal("envelope"),
  v.literal("kakeibo"),
  v.literal("custom")
);

const presetBucketValidator = v.object({
  key: v.string(),
  label: v.string(),
  kind: bucketKindValidator,
  pct: v.number(),
  categories: v.array(v.string()),
  color: v.string(),
  icon: v.string(),
});

const presetRulesValidator = v.object({
  emergencyFundMonths: v.optional(v.number()),
  reservePct: v.optional(v.number()),
  alertAtPct: v.optional(v.number()),
  basis: v.literal("net_income"),
});

function generateShareCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz123456789"; // 32 chars -> zero modulo bias
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < bytes.length; i++) {
    code += alphabet[bytes[i] & 31];
  }
  return code;
}

function slugify(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "custom-preset";
}

function sanitizePreset(
  doc: Doc<"budgetPresets">,
  currentUserId: Id<"users"> | null,
  myVote: 1 | -1 | null
) {
  return {
    _id: doc._id,
    _creationTime: doc._creationTime,
    slug: doc.slug,
    name: doc.name,
    description: doc.description,
    authorHandle: doc.authorHandle,
    method: doc.method,
    tier: doc.tier,
    provenance: doc.provenance,
    buckets: doc.buckets,
    rules: doc.rules,
    visibility: doc.visibility,
    shareCode: doc.shareCode,
    forkedFromId: doc.forkedFromId,
    version: doc.version,
    usageCount: doc.usageCount,
    upvotes: doc.upvotes,
    downvotes: doc.downvotes,
    score: doc.score,
    wilsonScore: doc.wilsonScore ?? computeWilsonScore(doc.upvotes, doc.downvotes),
    isAutoHidden: Boolean(doc.isAutoHidden),
    publishedAt: doc.publishedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    isOwner: Boolean(currentUserId && doc.ownerId && doc.ownerId === currentUserId),
    myVote,
  };
}

/**
 * Idempotently seeds or refreshes the 14 starter system presets.
 */
export const ensureStarterPresets = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx);
    const existingSystem = await ctx.db
      .query("budgetPresets")
      .withIndex("by_visibility", (q) => q.eq("visibility", "system"))
      .collect();

    const bySlug = new Map(existingSystem.map((p) => [p.slug, p]));
    const now = new Date().toISOString();
    let inserted = 0;

    for (const starter of STARTER_PRESETS) {
      if (bySlug.has(starter.slug)) continue;
      await ctx.db.insert("budgetPresets", {
        slug: starter.slug,
        name: starter.name,
        description: starter.description,
        method: starter.method,
        tier: starter.tier,
        provenance: starter.provenance,
        buckets: starter.buckets.map((b) => ({
          ...b,
          categories: [...b.categories],
        })),
        rules: starter.rules,
        visibility: "system",
        version: 1,
        usageCount: 0,
        upvotes: 0,
        downvotes: 0,
        score: 0,
        wilsonScore: 0,
        isAutoHidden: false,
        createdAt: now,
        updatedAt: now,
      });
      inserted++;
    }

    return { inserted, total: STARTER_PRESETS.length };
  },
});

/**
 * Lists presets for the requested gallery tab plus the authenticated user's personal presets.
 */
export const listGallery = query({
  args: {
    tab: v.union(
      v.literal("featured"),
      v.literal("top_rated"),
      v.literal("most_used"),
      v.literal("new")
    ),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);

    const voteMap = new Map<string, 1 | -1>();
    if (userId) {
      const userVotes = await ctx.db
        .query("presetVotes")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const vote of userVotes) {
        voteMap.set(String(vote.presetId), vote.value);
      }
    }

    let rawItems: Doc<"budgetPresets">[];
    if (args.tab === "featured") {
      rawItems = await ctx.db
        .query("budgetPresets")
        .withIndex("by_visibility", (q) => q.eq("visibility", "system"))
        .collect();
      // Preserve canonical STARTER_PRESETS order
      const orderMap = new Map(STARTER_PRESETS.map((p, idx) => [p.slug, idx]));
      rawItems.sort(
        (a, b) =>
          (orderMap.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
          (orderMap.get(b.slug) ?? Number.MAX_SAFE_INTEGER)
      );
    } else {
      const publicDocs = await ctx.db
        .query("budgetPresets")
        .withIndex("by_visibility", (q) => q.eq("visibility", "public"))
        .order("desc")
        .take(200);
      rawItems = publicDocs.filter((p) => !p.isAutoHidden);

      if (args.tab === "top_rated") {
        rawItems.sort((a, b) => {
          const wA = a.wilsonScore ?? computeWilsonScore(a.upvotes, a.downvotes);
          const wB = b.wilsonScore ?? computeWilsonScore(b.upvotes, b.downvotes);
          if (wB !== wA) return wB - wA;
          if (b.score !== a.score) return b.score - a.score;
          return b.createdAt.localeCompare(a.createdAt);
        });
      } else if (args.tab === "most_used") {
        rawItems.sort((a, b) => {
          if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
          return b.score - a.score;
        });
      } else {
        rawItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      }
    }

    const myPresetsDocs = userId
      ? await ctx.db
          .query("budgetPresets")
          .withIndex("by_owner", (q) => q.eq("ownerId", userId))
          .collect()
      : [];

    myPresetsDocs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return {
      items: rawItems.map((doc) =>
        sanitizePreset(doc, userId, voteMap.get(String(doc._id)) ?? null)
      ),
      myPresets: myPresetsDocs.map((doc) =>
        sanitizePreset(doc, userId, voteMap.get(String(doc._id)) ?? null)
      ),
    };
  },
});

/**
 * Fetches an unlisted or public preset by its unguessable shareCode (zero-PII).
 */
export const getByShareCode = query({
  args: { shareCode: v.string() },
  handler: async (ctx, args) => {
    const code = args.shareCode.trim();
    if (!code) return null;

    const doc = await ctx.db
      .query("budgetPresets")
      .withIndex("by_share_code", (q) => q.eq("shareCode", code))
      .unique();

    if (!doc) return null;
    if (doc.visibility !== "unlisted" && doc.visibility !== "public") {
      return null;
    }
    if (doc.visibility === "public" && doc.isAutoHidden) {
      return null;
    }

    const userId = await getCurrentUserId(ctx);
    let myVote: 1 | -1 | null = null;
    if (userId) {
      const existingVote = await ctx.db
        .query("presetVotes")
        .withIndex("by_preset_and_user", (q) =>
          q.eq("presetId", doc._id).eq("userId", userId)
        )
        .unique();
      myVote = existingVote?.value ?? null;
    }

    return sanitizePreset(doc, userId, myVote);
  },
});

/**
 * Returns the authenticated user's currently active preset, if set.
 */
export const getActivePreset = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user?.activePresetId) return null;
    const preset = await ctx.db.get(user.activePresetId);
    if (!preset) return null;
    return sanitizePreset(preset, userId, null);
  },
});

export const createCustomPreset = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    authorHandle: v.optional(v.string()),
    method: presetMethodValidator,
    buckets: v.array(presetBucketValidator),
    rules: v.optional(presetRulesValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const validation = validatePreset({
      name: args.name,
      description: args.description,
      authorHandle: args.authorHandle,
      method: args.method,
      buckets: args.buckets,
    });
    if (!validation.valid) {
      throw new ConvexError(validation.errors[0]);
    }

    const now = new Date().toISOString();
    const id = await ctx.db.insert("budgetPresets", {
      ownerId: userId,
      authorHandle: args.authorHandle?.trim() || undefined,
      slug: `${slugify(args.name)}-${generateShareCode().slice(0, 6)}`,
      name: args.name.trim(),
      description: args.description.trim(),
      method: args.method,
      tier: "community",
      buckets: args.buckets,
      rules: args.rules ?? { basis: "net_income" },
      visibility: "private",
      version: 1,
      usageCount: 0,
      upvotes: 0,
      downvotes: 0,
      score: 0,
      wilsonScore: 0,
      isAutoHidden: false,
      createdAt: now,
      updatedAt: now,
    });

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "create",
      summary: `Created custom preset "${args.name.trim()}"`,
    });

    return id;
  },
});

export const updateCustomPreset = mutation({
  args: {
    id: v.id("budgetPresets"),
    name: v.string(),
    description: v.string(),
    authorHandle: v.optional(v.string()),
    method: presetMethodValidator,
    buckets: v.array(presetBucketValidator),
    rules: v.optional(presetRulesValidator),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(args.id);
    if (!existing || existing.ownerId !== userId) {
      throw new ConvexError("Preset not found or you do not have permission to edit it.");
    }

    const validation = validatePreset({
      name: args.name,
      description: args.description,
      authorHandle: args.authorHandle,
      method: args.method,
      buckets: args.buckets,
    });
    if (!validation.valid) {
      throw new ConvexError(validation.errors[0]);
    }

    const nextAuthorHandle =
      args.authorHandle !== undefined
        ? args.authorHandle.trim() || undefined
        : existing.authorHandle;

    await ctx.db.patch(existing._id, {
      name: args.name.trim(),
      description: args.description.trim(),
      authorHandle: nextAuthorHandle,
      method: args.method,
      buckets: args.buckets,
      rules: args.rules ?? existing.rules,
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    });

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "update",
      summary: `Updated custom preset "${args.name.trim()}"`,
    });

    return existing._id;
  },
});

export const deleteCustomPreset = mutation({
  args: { id: v.id("budgetPresets") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db.get(args.id);
    if (!existing || existing.ownerId !== userId) {
      throw new ConvexError("Preset not found or you do not have permission to delete it.");
    }

    const votes = await ctx.db
      .query("presetVotes")
      .withIndex("by_preset_and_user", (q) => q.eq("presetId", existing._id))
      .collect();
    for (const vote of votes) {
      await ctx.db.delete(vote._id);
    }

    await ctx.db.delete(existing._id);

    const user = await ctx.db.get(userId);
    if (user?.activePresetId === existing._id) {
      await ctx.db.patch(userId, { activePresetId: undefined });
    }

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "delete",
      summary: `Deleted custom preset "${existing.name}"`,
    });

    return { deleted: true };
  },
});

export const publishPreset = mutation({
  args: {
    id: v.id("budgetPresets"),
    visibility: v.union(
      v.literal("private"),
      v.literal("unlisted"),
      v.literal("public")
    ),
    authorHandle: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const preset = await ctx.db.get(args.id);
    if (!preset || preset.ownerId !== userId) {
      throw new ConvexError("Preset not found or you do not have permission to share it.");
    }

    const handle = args.authorHandle?.trim() || preset.authorHandle;
    if (args.visibility === "public" || args.visibility === "unlisted") {
      const validation = validatePreset({
        name: preset.name,
        description: preset.description,
        authorHandle: handle,
        method: preset.method,
        buckets: preset.buckets,
      });
      if (!validation.valid) {
        throw new ConvexError(validation.errors[0]);
      }
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (args.visibility === "public" && preset.visibility !== "public") {
      const owned = await ctx.db
        .query("budgetPresets")
        .withIndex("by_owner", (q) => q.eq("ownerId", userId))
        .collect();

      const recentPublicCount = owned.filter((p) => {
        if (p._id === preset._id) return false;
        if (!p.publishedAt) return false;
        const publishedMs = Date.parse(p.publishedAt);
        return Number.isFinite(publishedMs) && nowMs - publishedMs < ONE_DAY_MS;
      }).length;

      if (recentPublicCount >= MAX_PUBLIC_PUBLISHES_PER_24H) {
        throw new ConvexError(
          `Rate limit reached: you can publish at most ${MAX_PUBLIC_PUBLISHES_PER_24H} public presets within 24 hours.`
        );
      }
    }

    const shareCode =
      args.visibility === "private"
        ? preset.shareCode
        : preset.shareCode ?? generateShareCode();

    await ctx.db.patch(preset._id, {
      visibility: args.visibility,
      authorHandle: handle,
      shareCode,
      ...(args.visibility === "public" && !preset.publishedAt
        ? { publishedAt: nowIso }
        : {}),
      updatedAt: nowIso,
    });

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "publish",
      summary: `Set preset "${preset.name}" visibility to ${args.visibility}`,
    });

    return {
      visibility: args.visibility,
      shareCode,
    };
  },
});

export const votePreset = mutation({
  args: {
    presetId: v.id("budgetPresets"),
    value: v.union(v.literal(1), v.literal(-1)),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const preset = await ctx.db.get(args.presetId);
    if (!preset || preset.visibility !== "public") {
      throw new ConvexError("Only public gallery presets can be voted on.");
    }

    const existing = await ctx.db
      .query("presetVotes")
      .withIndex("by_preset_and_user", (q) =>
        q.eq("presetId", preset._id).eq("userId", userId)
      )
      .unique();

    const now = new Date().toISOString();
    let upvotes = preset.upvotes;
    let downvotes = preset.downvotes;
    let myVote: 1 | -1 | null;

    if (existing) {
      if (existing.value === args.value) {
        await ctx.db.delete(existing._id);
        if (existing.value === 1) upvotes = Math.max(0, upvotes - 1);
        else downvotes = Math.max(0, downvotes - 1);
        myVote = null;
      } else {
        // Switch vote
        await ctx.db.patch(existing._id, { value: args.value, updatedAt: now });
        if (args.value === 1) {
          upvotes += 1;
          downvotes = Math.max(0, downvotes - 1);
        } else {
          downvotes += 1;
          upvotes = Math.max(0, upvotes - 1);
        }
        myVote = args.value;
      }
    } else {
      await ctx.db.insert("presetVotes", {
        presetId: preset._id,
        userId,
        value: args.value,
        createdAt: now,
        updatedAt: now,
      });
      if (args.value === 1) upvotes += 1;
      else downvotes += 1;
      myVote = args.value;
    }

    const score = upvotes - downvotes;
    const totalVotes = upvotes + downvotes;
    const wilsonScore = computeWilsonScore(upvotes, downvotes);
    const isAutoHidden =
      totalVotes >= AUTO_HIDE_MIN_VOTES && score <= AUTO_HIDE_MAX_SCORE;

    await ctx.db.patch(preset._id, {
      upvotes,
      downvotes,
      score,
      wilsonScore,
      isAutoHidden,
      updatedAt: now,
    });

    return {
      myVote,
      upvotes,
      downvotes,
      score,
      wilsonScore,
      isAutoHidden,
    };
  },
});

export const forkPreset = mutation({
  args: { presetId: v.id("budgetPresets") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const source = await ctx.db.get(args.presetId);
    if (!source) {
      throw new ConvexError("Preset not found.");
    }
    const canFork =
      source.visibility === "system" ||
      (source.visibility === "public" && !source.isAutoHidden) ||
      source.visibility === "unlisted" ||
      source.ownerId === userId;
    if (!canFork) {
      throw new ConvexError("You do not have access to fork this preset.");
    }

    const now = new Date().toISOString();
    const copyName = `${source.name} (Copy)`.slice(0, 50);
    const forkedId = await ctx.db.insert("budgetPresets", {
      ownerId: userId,
      slug: `${slugify(source.name)}-${generateShareCode().slice(0, 6)}`,
      name: copyName,
      description: source.description,
      method: source.method,
      tier: "community",
      provenance: source.provenance,
      buckets: source.buckets.map((b) => ({
        ...b,
        categories: [...b.categories],
      })),
      rules: source.rules,
      visibility: "private",
      forkedFromId: source._id,
      version: 1,
      usageCount: 0,
      upvotes: 0,
      downvotes: 0,
      score: 0,
      wilsonScore: 0,
      isAutoHidden: false,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(source._id, {
      usageCount: source.usageCount + 1,
    });

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "fork",
      summary: `Forked preset "${source.name}" into personal presets`,
    });

    return forkedId;
  },
});

export const applyPresetToMonth = mutation({
  args: {
    presetId: v.id("budgetPresets"),
    month: v.string(),
    netIncomeOverride: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    if (!MONTH_REGEX.test(args.month)) {
      throw new ConvexError("Invalid month format. Expected YYYY-MM.");
    }

    const userId = await requireUserId(ctx);
    const [preset, user] = await Promise.all([
      ctx.db.get(args.presetId),
      ctx.db.get(userId),
    ]);

    if (!preset) {
      throw new ConvexError("Preset not found.");
    }
    const canAccess =
      preset.visibility === "system" ||
      (preset.visibility === "public" && !preset.isAutoHidden) ||
      preset.visibility === "unlisted" ||
      preset.ownerId === userId;
    if (!canAccess) {
      throw new ConvexError("You do not have permission to apply this preset.");
    }

    const netIncome = args.netIncomeOverride ?? user?.plannedNetIncome ?? 0;
    if (!Number.isFinite(netIncome) || netIncome <= 0) {
      throw new ConvexError(
        "Please enter a positive Planned Monthly Net Income before applying a preset."
      );
    }

    const userCategories = await ctx.db
      .query("categories")
      .withIndex("by_user_and_type", (q) =>
        q.eq("userId", userId).eq("type", "expense")
      )
      .collect();

    const effectiveCategories =
      userCategories.length > 0
        ? userCategories
        : DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
            name: c.name,
            type: "expense" as const,
            bucket: c.bucket,
            icon: c.icon,
          }));

    const applied = applyPreset(preset, netIncome, effectiveCategories);

    const existingMonthBudgets = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", args.month)
      )
      .collect();

    const existingByLower = new Map(
      existingMonthBudgets.map((b) => [b.category.toLowerCase(), b])
    );

    let appliedCount = 0;
    let savingsTarget = 0;

    for (let i = 0; i < applied.categoryLimits.length; i++) {
      const limit = applied.categoryLimits[i];
      if (limit.category.trim().toLowerCase() === "savings") {
        savingsTarget += limit.monthlyLimit;
        continue;
      }

      const existing = existingByLower.get(limit.category.trim().toLowerCase());
      if (existing) {
        await ctx.db.patch(existing._id, {
          monthlyLimit: limit.monthlyLimit,
          color: limit.color,
          ...(limit.icon ? { icon: limit.icon } : {}),
        });
      } else {
        await ctx.db.insert("budgets", {
          userId,
          category: limit.category,
          monthlyLimit: limit.monthlyLimit,
          month: args.month,
          color: limit.color,
          icon: limit.icon,
          sortOrder: existingMonthBudgets.length + appliedCount,
        });
      }
      appliedCount++;
    }

    await ctx.db.patch(userId, {
      activePresetId: preset._id,
      ...(args.netIncomeOverride !== undefined && !user?.plannedNetIncome
        ? { plannedNetIncome: args.netIncomeOverride }
        : {}),
    });

    if (preset.ownerId !== userId) {
      await ctx.db.patch(preset._id, {
        usageCount: preset.usageCount + 1,
      });
    }

    await logActivity(ctx, {
      userId,
      entityType: "preset",
      action: "apply",
      summary: `Applied preset "${preset.name}" to ${args.month} (₱${Math.round(netIncome).toLocaleString()} net income)`,
    });

    return {
      activePresetId: preset._id,
      appliedCount,
      totalAllocated: applied.totalAllocated,
      savingsTarget,
    };
  },
});
