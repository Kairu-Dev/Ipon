/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  parsePhpRatesPayload,
  getLatestRates,
  ensureDailyRates,
} from "./exchangeRates";

const getHandler = (fn: any) => fn._handler || fn;

describe("convex/exchangeRates", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("parses open.er-api.com payload into PHP-per-unit conversion map", () => {
    const parsed = parsePhpRatesPayload("open.er-api.com", {
      time_last_update_utc: "Sun, 22 Nov 2026 00:00:01 +0000",
      rates: {
        PHP: 1,
        USD: 0.01724, // ~58.0046 PHP per USD
        EUR: 0.016,   // 62.5 PHP per EUR
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.rateDate).toBe("2026-11-22");
    expect(parsed?.ratesToPhp.USD).toBeCloseTo(58.0046, 3);
    expect(parsed?.ratesToPhp.EUR).toBe(62.5);
  });

  it("returns cached rate without fetching when already fetched today", async () => {
    const todayIso = new Date().toISOString();
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as any;

    const mockCtx = {
      auth: {
        getUserIdentity: async () => ({ subject: "clerk_user_1" }),
      },
      runQuery: vi.fn().mockImplementation(async (_q: any, args: any) => {
        if (args && "clerkId" in args) return "users_1";
        return {
          _id: "er_1",
          base: "PHP",
          rates: JSON.stringify({ PHP: 1, USD: 58.25 }),
          source: "open.er-api.com",
          rateDate: todayIso.slice(0, 10),
          fetchedAt: todayIso,
        };
      }),
      runMutation: vi.fn(),
    };

    const res = await getHandler(ensureDailyRates)(mockCtx as any, {});
    expect(res.cached).toBe(true);
    expect(res.ratesToPhp?.USD).toBe(58.25);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back to api.frankfurter.app when open.er-api.com fails, and degrades gracefully when both fail", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Primary down"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          date: "2026-11-22",
          rates: { USD: 0.0175 },
        }),
      });
    global.fetch = fetchMock as any;

    const mockCtx = {
      auth: {
        getUserIdentity: async () => ({ subject: "clerk_user_1" }),
      },
      runQuery: vi.fn().mockImplementation(async (_q: any, args: any) => {
        if (args && "clerkId" in args) return "users_1";
        return null;
      }),
      runMutation: vi.fn().mockResolvedValue("er_1"),
    };

    const res = await getHandler(ensureDailyRates)(mockCtx as any, {});
    expect(res.source).toBe("api.frankfurter.app");
    expect(res.ratesToPhp?.USD).toBeCloseTo(57.1429, 3);
    expect(mockCtx.runMutation).toHaveBeenCalledTimes(1);

    // Now test both providers failing with no cache -> offline: true, ratesToPhp: null
    global.fetch = vi.fn().mockRejectedValue(new Error("Offline")) as any;
    const offlineRes = await getHandler(ensureDailyRates)(mockCtx as any, {});
    expect(offlineRes.offline).toBe(true);
    expect(offlineRes.ratesToPhp).toBeNull();
  });

  it("getLatestRates returns parsed cached rates from DB", async () => {
    const mockDbCtx = {
      db: {
        query: () => ({
          withIndex: () => ({
            unique: async () => ({
              _id: "er_1",
              base: "PHP",
              rates: JSON.stringify({ PHP: 1, USD: 58.5 }),
              source: "open.er-api.com",
              rateDate: "2026-11-22",
              fetchedAt: "2026-11-22T01:00:00Z",
            }),
          }),
        }),
      },
    };

    const latest = await getHandler(getLatestRates)(mockDbCtx as any, {});
    expect(latest?.ratesToPhp.USD).toBe(58.5);
    expect(latest?.source).toBe("open.er-api.com");
  });

  it("rejects unauthenticated calls to ensureDailyRates", async () => {
    const unauthCtx = {
      auth: { getUserIdentity: async () => null },
      runQuery: vi.fn().mockResolvedValue(null),
      runMutation: vi.fn(),
    };

    await expect(
      getHandler(ensureDailyRates)(unauthCtx as any, {})
    ).rejects.toThrow(/Not authenticated/i);
  });
});
