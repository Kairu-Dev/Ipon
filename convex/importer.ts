import { query } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUserId } from "./lib/auth";

export const UNCERTAIN_FIELD_VALUES = [
  "title",
  "amount",
  "date",
  "category",
  "paymentMethod",
  "type",
] as const;

export type UncertainField = (typeof UNCERTAIN_FIELD_VALUES)[number];

const NOISE_PREFIXES = [
  /^payment\s+to\s+/i,
  /^received\s+gcash\s+from\s+/i,
  /^sent\s+gcash\s+to\s+/i,
  /^transfer\s+from\s+\d+\s+to\s+/i,
  /^buy\s+load\s+transaction\s+for\s+/i,
];

export function normalizeTitleForDedup(title: string): string {
  let cleaned = title.trim();
  cleaned = cleaned.replace(/,\s*merchant\s+transaction\s+number:.*$/i, "");
  cleaned = cleaned.replace(/\s+with\s+account\s+ending\s+in\s+.*$/i, "");
  for (const prefix of NOISE_PREFIXES) {
    cleaned = cleaned.replace(prefix, "");
  }
  return cleaned
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titlesLookSimilar(a: string, b: string): boolean {
  const normA = normalizeTitleForDedup(a);
  const normB = normalizeTitleForDedup(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.includes(normB) || normB.includes(normA)) return true;

  const tokensA = normA.split(" ").filter((t) => t.length >= 3);
  const tokensB = new Set(normB.split(" ").filter((t) => t.length >= 3));
  return tokensA.some((t) => tokensB.has(t));
}

/**
 * Duplicate check query: compares candidate dates, amounts, and normalized titles
 * against the authenticated user's existing transactions.
 * Zero files, images, or AI calls touch the backend.
 */
export const findDuplicates = query({
  args: {
    candidates: v.array(
      v.object({
        date: v.string(),
        amount: v.number(),
        title: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId || args.candidates.length === 0) {
      return [];
    }

    const validDates = args.candidates
      .map((c) => c.date)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();

    if (validDates.length === 0) {
      return [];
    }

    const minDate = validDates[0];
    const maxDate = validDates[validDates.length - 1];

    const existingTxs = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q.eq("userId", userId).gte("date", minDate).lte("date", maxDate)
      )
      .collect();

    const duplicateIndices: number[] = [];

    args.candidates.forEach((candidate, idx) => {
      const isDup = existingTxs.some(
        (tx) =>
          tx.date === candidate.date &&
          Math.abs(tx.amount - candidate.amount) < 0.005 &&
          titlesLookSimilar(tx.title, candidate.title)
      );
      if (isDup) {
        duplicateIndices.push(idx);
      }
    });

    return duplicateIndices;
  },
});
