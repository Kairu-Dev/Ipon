// convex/exchangeRates.ts
// Daily-cached foreign exchange rates to PHP (Philippine Peso).
// Primary source: open.er-api.com (no key), Fallback: api.frankfurter.app (no key).
import { query, action, internalQuery, internalMutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import { getUserIdFromAction } from "./lib/auth";

function getPhtDateString(date = new Date()): string {
  const phtMs = date.getTime() + 8 * 60 * 60 * 1000;
  return new Date(phtMs).toISOString().slice(0, 10);
}

export const SUPPORTED_CURRENCIES = ["PHP", "USD", "EUR", "GBP", "JPY", "AUD", "SGD", "CAD"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

/**
 * Pure helper to parse external exchange rate JSON and normalize to:
 * `rates[CODE] = how many PHP per 1 unit of CODE`.
 */
export function parsePhpRatesPayload(
  source: "open.er-api.com" | "api.frankfurter.app",
  data: Record<string, unknown>
): { ratesToPhp: Record<string, number>; rateDate: string } | null {
  const ratesObj = data.rates as Record<string, number> | undefined;
  if (!ratesObj || typeof ratesObj !== "object") return null;

  const ratesToPhp: Record<string, number> = { PHP: 1 };

  // Both open.er-api.com/v6/latest/PHP and api.frankfurter.app/latest?from=PHP
  // return rates as: 1 PHP = X FOREIGN. Therefore 1 FOREIGN = (1 / X) PHP.
  for (const code of SUPPORTED_CURRENCIES) {
    if (code === "PHP") continue;
    const foreignPerPhp = ratesObj[code];
    if (typeof foreignPerPhp === "number" && foreignPerPhp > 0) {
      ratesToPhp[code] = Math.round((1 / foreignPerPhp) * 10000) / 10000;
    }
  }

  if (Object.keys(ratesToPhp).length <= 1) return null;

  const todayStr = getPhtDateString();
  const rawDate =
    source === "api.frankfurter.app" && typeof data.date === "string"
      ? data.date
      : typeof data.time_last_update_utc === "string"
        ? new Date(data.time_last_update_utc).toISOString().slice(0, 10)
        : todayStr;

  return { ratesToPhp, rateDate: rawDate };
}

export const getLatestRates = query({
  args: {},
  handler: async (ctx) => {
    const record = await ctx.db
      .query("exchangeRates")
      .withIndex("by_base", (q) => q.eq("base", "PHP"))
      .unique();

    if (!record) return null;

    try {
      const parsed = JSON.parse(record.rates) as Record<string, number>;
      return {
        ratesToPhp: parsed,
        source: record.source,
        rateDate: record.rateDate,
        fetchedAt: record.fetchedAt,
      };
    } catch {
      return null;
    }
  },
});

export const getCachedRateRecord = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("exchangeRates")
      .withIndex("by_base", (q) => q.eq("base", "PHP"))
      .unique();
  },
});

export const saveRateRecord = internalMutation({
  args: {
    rates: v.string(),
    source: v.string(),
    rateDate: v.string(),
    fetchedAt: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("exchangeRates")
      .withIndex("by_base", (q) => q.eq("base", "PHP"))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        rates: args.rates,
        source: args.source,
        rateDate: args.rateDate,
        fetchedAt: args.fetchedAt,
      });
      return existing._id;
    }

    return await ctx.db.insert("exchangeRates", {
      base: "PHP",
      rates: args.rates,
      source: args.source,
      rateDate: args.rateDate,
      fetchedAt: args.fetchedAt,
    });
  },
});

export const ensureDailyRates = action({
  args: {
    forceRefresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<{
    ratesToPhp: Record<string, number> | null;
    source: string | null;
    rateDate: string | null;
    cached: boolean;
    offline: boolean;
  }> => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) {
      throw new ConvexError("Not authenticated");
    }
    const cached = await ctx.runQuery(internal.exchangeRates.getCachedRateRecord, {});

    if (cached && !args.forceRefresh && cached.fetchedAt.slice(0, 10) === new Date().toISOString().slice(0, 10)) {
      try {
        return {
          ratesToPhp: JSON.parse(cached.rates) as Record<string, number>,
          source: cached.source,
          rateDate: cached.rateDate,
          cached: true,
          offline: false,
        };
      } catch {
        // Proceed to refresh if JSON corrupted
      }
    }

    const providers: Array<{
      name: "open.er-api.com" | "api.frankfurter.app";
      url: string;
    }> = [
      { name: "open.er-api.com", url: "https://open.er-api.com/v6/latest/PHP" },
      { name: "api.frankfurter.app", url: "https://api.frankfurter.app/latest?from=PHP" },
    ];

    for (const provider of providers) {
      try {
        const res = await fetch(provider.url);
        if (!res.ok) continue;
        const json = (await res.json()) as Record<string, unknown>;
        const parsed = parsePhpRatesPayload(provider.name, json);
        if (!parsed) continue;

        const nowIso = new Date().toISOString();
        await ctx.runMutation(internal.exchangeRates.saveRateRecord, {
          rates: JSON.stringify(parsed.ratesToPhp),
          source: provider.name,
          rateDate: parsed.rateDate,
          fetchedAt: nowIso,
        });

        return {
          ratesToPhp: parsed.ratesToPhp,
          source: provider.name,
          rateDate: parsed.rateDate,
          cached: false,
          offline: false,
        };
      } catch {
        // Try next fallback provider
      }
    }

    // Both providers failed — return last cached rates if available
    if (cached) {
      try {
        return {
          ratesToPhp: JSON.parse(cached.rates) as Record<string, number>,
          source: cached.source,
          rateDate: cached.rateDate,
          cached: true,
          offline: true,
        };
      } catch {
        // Ignore
      }
    }

    return {
      ratesToPhp: null,
      source: null,
      rateDate: null,
      cached: false,
      offline: true,
    };
  },
});
