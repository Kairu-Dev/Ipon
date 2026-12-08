import {
  query,
  action,
  internalQuery,
  internalMutation,
  QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { v, ConvexError } from "convex/values";
import { Id } from "./_generated/dataModel";
import { getCurrentUserId, getUserIdFromAction } from "./lib/auth";
import { askGroqInsights } from "./lib/gemini/client";
import { buildInsightPrompt } from "./lib/gemini/prompts";

export type InsightResult =
  | { status: "cached" | "success"; content: string }
  | { status: "fallback" | "error" | "rate_limit"; content: null };

interface InsightData {
  isCached: boolean;
  insight: {
    _id: Id<"insights">;
    content: string;
    generatedAt: string;
    manualRegenCount: number;
    manualRegenResetAt: string;
    dataFingerprint?: string;
  } | null;
  transactions: { type: string; amount: number; category: string }[];
  prevTransactions: { type: string; amount: number; category: string }[];
  budgets: { category: string; monthlyLimit: number }[];
  goals: { name: string; targetAmount: number; savedAmount: number; deadline: string }[];
  transactionCount: number;
  currentFingerprint: string;
  regenLimitReached?: boolean;
}

const MAX_DAILY_REGENS = 3;
export const MIN_TRANSACTIONS_FOR_INSIGHT = 5;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, "0");

function formatDateYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function computeInsightFingerprint(params: {
  transactions: Array<{
    _id?: string;
    type: string;
    amount: number;
    category: string;
    date: string;
  }>;
  budgets: Array<{ category: string; monthlyLimit: number }>;
  goals: Array<{
    _id?: string;
    name: string;
    targetAmount: number;
    savedAmount: number;
    isCompleted?: boolean;
  }>;
}): string {
  const txPart = [...params.transactions]
    .map((t) => `${t._id ?? ""}|${t.date}|${t.type}|${t.category}|${t.amount}`)
    .sort()
    .join(";");
  const budgetPart = [...params.budgets]
    .map((b) => `${b.category}|${b.monthlyLimit}`)
    .sort()
    .join(";");
  const goalPart = [...params.goals]
    .map(
      (g) =>
        `${g._id ?? ""}|${g.name}|${g.targetAmount}|${g.savedAmount}|${g.isCompleted ? 1 : 0}`
    )
    .sort()
    .join(";");

  return fnv1aHash(`tx:${txPart}#b:${budgetPart}#g:${goalPart}`);
}

async function loadInsightSnapshot(ctx: QueryCtx, userId: Id<"users">) {
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const startDate = formatDateYmd(thirtyDaysAgo);
  const endDate = formatDateYmd(tomorrow);
  const currentMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  const [transactions, budgets, goals] = await Promise.all([
    ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q.eq("userId", userId).gte("date", startDate).lte("date", endDate)
      )
      .collect(),
    ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", userId).eq("month", currentMonth)
      )
      .collect(),
    ctx.db
      .query("goals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect(),
  ]);

  const currentFingerprint = computeInsightFingerprint({
    transactions,
    budgets,
    goals,
  });

  return {
    now,
    transactions,
    budgets,
    goals,
    transactionCount: transactions.length,
    isBelowMinimum: transactions.length < MIN_TRANSACTIONS_FOR_INSIGHT,
    currentFingerprint,
  };
}

export const getInsight = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;

    const [insight, snapshot] = await Promise.all([
      ctx.db
        .query("insights")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .first(),
      loadInsightSnapshot(ctx, userId),
    ]);

    const nowMs = Date.now();
    const generatedMs = insight ? new Date(insight.generatedAt).getTime() : 0;
    const isExpired = !insight || nowMs - generatedMs >= CACHE_TTL_MS;
    const isFingerprintMismatch =
      !insight ||
      !insight.dataFingerprint ||
      insight.dataFingerprint !== snapshot.currentFingerprint;

    const isStale =
      !snapshot.isBelowMinimum && (isExpired || isFingerprintMismatch);

    return {
      insight: snapshot.isBelowMinimum ? null : insight,
      isStale,
      isBelowMinimum: snapshot.isBelowMinimum,
      currentFingerprint: snapshot.currentFingerprint,
    };
  },
});

export const getInsightData = internalQuery({
  args: {
    userId: v.id("users"),
    force: v.boolean(),
  },
  handler: async (ctx, args) => {
    const [insight, snapshot] = await Promise.all([
      ctx.db
        .query("insights")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .order("desc")
        .first(),
      loadInsightSnapshot(ctx, args.userId),
    ]);

    if (snapshot.isBelowMinimum) {
      return {
        isCached: false,
        insight,
        transactions: [],
        prevTransactions: [],
        budgets: [],
        goals: [],
        transactionCount: snapshot.transactionCount,
        currentFingerprint: snapshot.currentFingerprint,
      };
    }

    if (insight && !args.force) {
      const generatedTime = new Date(insight.generatedAt).getTime();
      const nowMs = Date.now();
      const isFresh =
        nowMs - generatedTime < CACHE_TTL_MS &&
        insight.dataFingerprint === snapshot.currentFingerprint;

      if (isFresh) {
        return {
          isCached: true,
          insight,
          transactions: [],
          prevTransactions: [],
          budgets: [],
          goals: [],
          transactionCount: snapshot.transactionCount,
          currentFingerprint: snapshot.currentFingerprint,
        };
      }
    }

    if (args.force && insight) {
      const today = formatDateYmd(snapshot.now);
      const resetDate = insight.manualRegenResetAt;
      const count = resetDate === today ? insight.manualRegenCount : 0;

      if (count >= MAX_DAILY_REGENS) {
        return {
          isCached: false,
          insight,
          transactions: [],
          prevTransactions: [],
          budgets: [],
          goals: [],
          transactionCount: snapshot.transactionCount,
          currentFingerprint: snapshot.currentFingerprint,
          regenLimitReached: true,
        };
      }
    }

    const previousMonth = new Date(
      snapshot.now.getFullYear(),
      snapshot.now.getMonth() - 1,
      1
    );
    const prevMonthStr = `${previousMonth.getFullYear()}-${pad(previousMonth.getMonth() + 1)}`;

    const prevTransactions = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q
          .eq("userId", args.userId)
          .gte("date", `${prevMonthStr}-01`)
          .lte("date", `${prevMonthStr}-31`)
      )
      .collect();

    return {
      isCached: false,
      insight,
      transactions: snapshot.transactions.map((t) => ({
        type: t.type,
        amount: t.amount,
        category: t.category,
      })),
      prevTransactions: prevTransactions.map((t) => ({
        type: t.type,
        amount: t.amount,
        category: t.category,
      })),
      budgets: snapshot.budgets.map((b) => ({
        category: b.category,
        monthlyLimit: b.monthlyLimit,
      })),
      goals: snapshot.goals.map((g) => ({
        name: g.name,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        deadline: g.deadline,
      })),
      transactionCount: snapshot.transactionCount,
      currentFingerprint: snapshot.currentFingerprint,
    };
  },
});

export const consumeManualRegen = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const today = formatDateYmd(new Date());
    const insight = await ctx.db
      .query("insights")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();

    if (!insight) return true;

    const count = insight.manualRegenResetAt === today ? insight.manualRegenCount : 0;
    if (count >= MAX_DAILY_REGENS) return false;

    await ctx.db.patch(insight._id, {
      manualRegenCount: count + 1,
      manualRegenResetAt: today,
    });
    return true;
  },
});

export const saveInsight = internalMutation({
  args: {
    userId: v.id("users"),
    content: v.string(),
    transactionCount: v.number(),
    dataFingerprint: v.string(),
    force: v.boolean(),
    existingInsightId: v.optional(v.id("insights")),
  },
  handler: async (ctx, args) => {
    const now = new Date();
    const today = formatDateYmd(now);
    const generatedAt = now.toISOString();

    if (args.existingInsightId) {
      const existing = await ctx.db.get(args.existingInsightId);

      let manualRegenCount = 0;
      let manualRegenResetAt = today;

      if (existing) {
        manualRegenCount = existing.manualRegenCount;
        manualRegenResetAt = existing.manualRegenResetAt;
      }

      await ctx.db.patch(args.existingInsightId, {
        content: args.content,
        generatedAt,
        transactionCount: args.transactionCount,
        dataFingerprint: args.dataFingerprint,
        manualRegenCount,
        manualRegenResetAt,
      });
    } else {
      await ctx.db.insert("insights", {
        userId: args.userId,
        content: args.content,
        generatedAt,
        manualRegenCount: args.force ? 1 : 0,
        manualRegenResetAt: today,
        transactionCount: args.transactionCount,
        dataFingerprint: args.dataFingerprint,
      });
    }
  },
});

export const generateInsight = action({
  args: {
    force: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<InsightResult> => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) throw new ConvexError("Not authenticated");

    const force = args.force ?? false;

    const data: InsightData = await ctx.runQuery(internal.insights.getInsightData, {
      userId,
      force,
    });

    if (data.isCached && data.insight) {
      return { status: "cached" as const, content: data.insight.content };
    }

    if ("regenLimitReached" in data && data.regenLimitReached) {
      throw new ConvexError("Daily refresh limit reached. Try again tomorrow.");
    }

    if (data.transactionCount < MIN_TRANSACTIONS_FOR_INSIGHT) {
      return { status: "fallback" as const, content: null };
    }

    const prompt = buildInsightPrompt({
      transactions: data.transactions,
      prevTransactions: data.prevTransactions,
      budgets: data.budgets,
      goals: data.goals,
    });

    if (force) {
      const canRegen = await ctx.runMutation(internal.insights.consumeManualRegen, { userId });
      if (!canRegen) {
        throw new ConvexError("Daily refresh limit reached. Try again tomorrow.");
      }
    }
    let rawResponse: string | null = null;
    try {
      rawResponse = await askGroqInsights(prompt);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "RATE_LIMIT") {
        return { status: "rate_limit" as const, content: null };
      }
      return { status: "error" as const, content: null };
    }

    if (!rawResponse) {
      return { status: "error" as const, content: null };
    }

    const cleanText = rawResponse
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    let parsed: { alert: string; detail: string; bullets?: string[] };
    try {
      parsed = JSON.parse(cleanText);

      if (typeof parsed.alert !== "string" || typeof parsed.detail !== "string") {
        return { status: "error" as const, content: null };
      }

      if (!Array.isArray(parsed.bullets)) {
        parsed.bullets = [];
      } else {
        parsed.bullets = parsed.bullets.filter((b): b is string => typeof b === "string");
      }
    } catch {
      return { status: "error" as const, content: null };
    }

    const sanitize = (text: string): string =>
      text.replace(/[a-z0-9]{20,}/g, "");

    const sanitizedContent = JSON.stringify({
      alert: sanitize(parsed.alert),
      detail: sanitize(parsed.detail),
      bullets: parsed.bullets.map(sanitize),
    });

    await ctx.runMutation(internal.insights.saveInsight, {
      userId,
      content: sanitizedContent,
      transactionCount: data.transactionCount,
      dataFingerprint: data.currentFingerprint,
      force,
      existingInsightId: data.insight?._id,
    });

    return { status: "success" as const, content: sanitizedContent };
  },
});
