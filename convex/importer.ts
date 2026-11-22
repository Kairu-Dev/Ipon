import { action, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { z } from "zod";
import { askGeminiVision } from "./lib/gemini/vision";
import { getCurrentUserId, getUserIdFromAction } from "./lib/auth";

export const UNCERTAIN_FIELD_VALUES = [
  "title",
  "amount",
  "date",
  "category",
  "paymentMethod",
  "type",
] as const;

export type UncertainField = (typeof UNCERTAIN_FIELD_VALUES)[number];

export interface ExtractedTransactionItem {
  type: "income" | "expense";
  title: string;
  amount: number;
  date: string;
  category: string;
  paymentMethod: string;
  note?: string;
  uncertainFields: UncertainField[];
}

const rawExtractedItemSchema = z.object({
  type: z.enum(["income", "expense"]).default("expense"),
  title: z.string().default(""),
  amount: z.number().nonnegative().default(0),
  date: z.string().default(""),
  category: z.string().optional().default(""),
  paymentMethod: z.string().optional().default(""),
  note: z.string().optional().default(""),
  uncertainFields: z.array(z.string()).optional().default([]),
});

const rawStatementSchema = z.object({
  rows: z.array(rawExtractedItemSchema),
});

function matchUserOption(raw: string | undefined, available: string[]): string {
  if (!raw || !raw.trim()) return "";
  const needle = raw.trim().toLowerCase();
  const exact = available.find((opt) => opt.toLowerCase() === needle);
  if (exact) return exact;
  const partial = available.find(
    (opt) =>
      opt.toLowerCase().includes(needle) || needle.includes(opt.toLowerCase())
  );
  return partial ?? "";
}

function sanitizeExtractedItem(
  raw: z.infer<typeof rawExtractedItemSchema>,
  availableCategories: string[],
  availablePaymentMethods: string[],
  defaultPaymentMethod?: string
): ExtractedTransactionItem {
  const uncertain = new Set<UncertainField>();
  for (const f of raw.uncertainFields ?? []) {
    if ((UNCERTAIN_FIELD_VALUES as readonly string[]).includes(f)) {
      uncertain.add(f as UncertainField);
    }
  }

  const cleanTitle = raw.title.trim().slice(0, 50);
  if (!cleanTitle) {
    uncertain.add("title");
  }

  const amount =
    typeof raw.amount === "number" && Number.isFinite(raw.amount) && raw.amount > 0
      ? Math.round(raw.amount * 100) / 100
      : 0;
  if (amount <= 0) {
    uncertain.add("amount");
  }

  const isDateValid = /^\d{4}-\d{2}-\d{2}$/.test(raw.date.trim());
  const cleanDate = isDateValid ? raw.date.trim() : "";
  if (!cleanDate) {
    uncertain.add("date");
  }

  const matchedCategory = matchUserOption(raw.category, availableCategories);
  if (!matchedCategory) {
    uncertain.add("category");
  }

  const matchedPaymentMethod =
    matchUserOption(raw.paymentMethod, availablePaymentMethods) ||
    matchUserOption(defaultPaymentMethod, availablePaymentMethods);
  if (!matchedPaymentMethod) {
    uncertain.add("paymentMethod");
  }

  const cleanNote = raw.note?.trim().slice(0, 150) || undefined;

  return {
    type: raw.type,
    title: cleanTitle,
    amount,
    date: cleanDate,
    category: matchedCategory,
    paymentMethod: matchedPaymentMethod,
    note: cleanNote,
    uncertainFields: Array.from(uncertain),
  };
}

export const extractReceipt = action({
  args: {
    mimeType: v.string(),
    base64Data: v.string(),
    availableCategories: v.array(v.string()),
    availablePaymentMethods: v.array(v.string()),
    defaultPaymentMethod: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) {
      throw new ConvexError("Not authenticated");
    }
    const categoriesList = args.availableCategories.join(", ");
    const paymentsList = args.availablePaymentMethods.join(", ");

    const prompt = `You are a receipt and payment screenshot parser for a Philippine personal finance app (currency PHP ₱).
Extract a single transaction from this receipt or payment screenshot.
Available categories: [${categoriesList}]
Available payment methods: [${paymentsList}]

Return ONLY a JSON object with these keys:
- "type": "expense" or "income"
- "title": merchant or counterparty name (concise, max 50 chars, e.g. "Jollibee", "Foodpanda", "Meralco")
- "amount": positive number in PHP (total paid/received)
- "date": "YYYY-MM-DD" if visible, or "" if unreadable
- "category": best match from Available categories, or "" if uncertain
- "paymentMethod": best match from Available payment methods (e.g. "GCash" if GCash screenshot, "Cash" if cash receipt), or "" if uncertain
- "note": short description or reference number if visible (max 150 chars)
- "uncertainFields": array of field names from ["title","amount","date","category","paymentMethod","type"] that were blurry, missing, or guessed.`;

    const visionResult = await askGeminiVision({
      prompt,
      mimeType: args.mimeType,
      base64Data: args.base64Data,
      schema: rawExtractedItemSchema,
    });

    if (!visionResult.ok) {
      return {
        ok: false as const,
        reason: visionResult.reason,
      };
    }

    const item = sanitizeExtractedItem(
      visionResult.data,
      args.availableCategories,
      args.availablePaymentMethods,
      args.defaultPaymentMethod
    );

    if (!item.title && item.amount <= 0) {
      return {
        ok: false as const,
        reason: "unreadable" as const,
      };
    }

    return {
      ok: true as const,
      item,
    };
  },
});

export const extractStatementPage = action({
  args: {
    mimeType: v.string(),
    base64Data: v.string(),
    availableCategories: v.array(v.string()),
    availablePaymentMethods: v.array(v.string()),
    defaultPaymentMethod: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) {
      throw new ConvexError("Not authenticated");
    }
    const categoriesList = args.availableCategories.join(", ");
    const paymentsList = args.availablePaymentMethods.join(", ");

    const prompt = `You are a financial statement parser for a Philippine personal finance app (currency PHP ₱).
Extract all transaction rows from this statement page or transaction history screenshot (such as GCash Transaction History, Maya, or a Philippine bank statement).
Ignore non-transaction summary rows such as "STARTING BALANCE", "ENDING BALANCE", "Total Debit", "Total Credit", or table headers.
For GCash statements:
- "Debit" column means money out ("expense").
- "Credit" column means money in ("income").
- Clean the "Description" into a readable "title" (max 50 chars, e.g. "Payment to Foodpanda, Merchant Transaction Number: ..." -> "Foodpanda"; "Buy Load Transaction for ..." -> "Buy Load"; "Received GCash from LandBank..." -> "Received from LandBank"; "Transfer from ... to ..." -> "GCash Transfer").
- Put Reference No. or extra details in "note".

Available categories: [${categoriesList}]
Available payment methods: [${paymentsList}]

Return ONLY a JSON object:
{
  "rows": [
    {
      "type": "expense" | "income",
      "title": "concise title (max 50 chars)",
      "amount": 123.45,
      "date": "YYYY-MM-DD",
      "category": "exact match from Available categories or empty string",
      "paymentMethod": "exact match from Available payment methods or empty string",
      "note": "Reference No. or brief detail",
      "uncertainFields": ["category"]
    }
  ]
}`;

    const visionResult = await askGeminiVision({
      prompt,
      mimeType: args.mimeType,
      base64Data: args.base64Data,
      schema: rawStatementSchema,
      timeoutMs: 30000,
      maxOutputTokens: 8192,
    });

    if (!visionResult.ok) {
      return {
        ok: false as const,
        reason: visionResult.reason,
      };
    }

    const rows = visionResult.data.rows
      .map((r) =>
        sanitizeExtractedItem(
          r,
          args.availableCategories,
          args.availablePaymentMethods,
          args.defaultPaymentMethod
        )
      )
      .filter((r) => r.title || r.amount > 0);

    return {
      ok: true as const,
      rows,
    };
  },
});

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
