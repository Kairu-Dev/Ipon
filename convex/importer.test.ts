/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  extractReceipt,
  extractStatementPage,
  findDuplicates,
  normalizeTitleForDedup,
} from "./importer";

const getHandler = (fn: any) => fn._handler || fn;

function createMockDbCtx(transactions: any[] = [], clerkId = "clerk_user_1") {
  const storageSpy = {
    store: vi.fn(),
    generateUploadUrl: vi.fn(),
    getUrl: vi.fn(),
    delete: vi.fn(),
  };

  const tables: Record<string, any[]> = {
    users: [{ _id: "users_1", clerkId, name: "Test User" }],
    transactions,
  };

  return {
    auth: {
      getUserIdentity: async () => (clerkId ? { subject: clerkId } : null),
    },
    runQuery: vi.fn(async (_q: unknown, args: { clerkId?: string }) =>
      args?.clerkId ? "users_1" : null
    ),
    storage: storageSpy,
    db: {
      insert: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      query: (table: string) => {
        let rows = [...(tables[table] || [])];
        const chain = {
          withIndex: (_name: string, fn?: (q: any) => any) => {
            if (fn) {
              const eqs: Array<[string, any]> = [];
              const gtes: Array<[string, any]> = [];
              const ltes: Array<[string, any]> = [];
              const qObj = {
                eq: (k: string, v: any) => {
                  eqs.push([k, v]);
                  return qObj;
                },
                gte: (k: string, v: any) => {
                  gtes.push([k, v]);
                  return qObj;
                },
                lte: (k: string, v: any) => {
                  ltes.push([k, v]);
                  return qObj;
                },
              };
              fn(qObj);
              rows = rows.filter(
                (r) =>
                  eqs.every(([k, v]) => r[k] === v) &&
                  gtes.every(([k, v]) => r[k] >= v) &&
                  ltes.every(([k, v]) => r[k] <= v)
              );
            }
            return chain;
          },
          collect: async () => rows,
          unique: async () => rows[0] ?? null,
        };
        return chain;
      },
    },
  };
}

describe("convex/importer", () => {
  const originalFetch = global.fetch;
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GEMINI_API_KEY = "test-gemini-key";
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.GEMINI_API_KEY = originalEnv;
  });

  it("extractReceipt parses single receipt and matches against user categories & payment methods without storing or logging raw content", async () => {
    const secretBase64 = "U0VDUkVUX1JFQ0VJUFRefkJZVEVfU1RSSU5H";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    type: "expense",
                    title: "Jollibee Katipunan",
                    amount: 245.5,
                    date: "2026-11-18",
                    category: "food & dining",
                    paymentMethod: "gcash",
                    note: "Chickenjoy Solo",
                    uncertainFields: [],
                  }),
                },
              ],
            },
          },
        ],
      }),
    }) as any;

    const ctx = createMockDbCtx();
    const res = await getHandler(extractReceipt)(ctx as any, {
      mimeType: "image/webp",
      base64Data: secretBase64,
      availableCategories: ["Food & Dining", "Transportation", "Shopping"],
      availablePaymentMethods: ["Cash", "GCash", "Maya"],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.item).toEqual({
        type: "expense",
        title: "Jollibee Katipunan",
        amount: 245.5,
        date: "2026-11-18",
        category: "Food & Dining",
        paymentMethod: "GCash",
        note: "Chickenjoy Solo",
        uncertainFields: [],
      });
    }

    // Never writes to DB or file storage
    expect(ctx.db.insert).not.toHaveBeenCalled();
    expect(ctx.storage.store).not.toHaveBeenCalled();
    expect(ctx.storage.generateUploadUrl).not.toHaveBeenCalled();

    // Never logs raw content
    const allLogged = [
      ...logSpy.mock.calls,
      ...infoSpy.mock.calls,
      ...warnSpy.mock.calls,
      ...errSpy.mock.calls,
    ]
      .flat()
      .map(String)
      .join(" ");
    expect(allLogged).not.toContain(secretBase64);
    expect(allLogged).not.toContain("Jollibee Katipunan");
  });

  it("extractReceipt marks unknown category/paymentMethod blank and flags them in uncertainFields", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    type: "expense",
                    title: "Hardware Store",
                    amount: 880,
                    date: "2026-11-19",
                    category: "NonExistentCategory",
                    paymentMethod: "CryptoWallet",
                    uncertainFields: ["date"],
                  }),
                },
              ],
            },
          },
        ],
      }),
    }) as any;

    const ctx = createMockDbCtx();
    const res = await getHandler(extractReceipt)(ctx as any, {
      mimeType: "image/jpeg",
      base64Data: "YWJj",
      availableCategories: ["Food & Dining", "Shopping"],
      availablePaymentMethods: ["Cash", "GCash"],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.item.category).toBe("");
      expect(res.item.paymentMethod).toBe("");
      expect(res.item.uncertainFields).toEqual(
        expect.arrayContaining(["date", "category", "paymentMethod"])
      );
    }
  });

  it("extractStatementPage parses multiple rows from a GCash/statement page and cleans descriptions", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rows: [
                      {
                        type: "expense",
                        title: "Foodpanda",
                        amount: 343.63,
                        date: "2026-09-29",
                        category: "Food & Dining",
                        paymentMethod: "GCash",
                        note: "Ref: 0000674484576",
                        uncertainFields: [],
                      },
                      {
                        type: "income",
                        title: "Received GCash from LandBank",
                        amount: 750.0,
                        date: "2026-09-26",
                        category: "Allowance",
                        paymentMethod: "GCash",
                        note: "Ref: 6045452367483",
                        uncertainFields: ["category"],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    }) as any;

    const ctx = createMockDbCtx();
    const res = await getHandler(extractStatementPage)(ctx as any, {
      mimeType: "application/pdf",
      base64Data: "cGRmLWJ5dGVz",
      availableCategories: ["Food & Dining", "Allowance", "Others"],
      availablePaymentMethods: ["GCash", "Cash"],
      defaultPaymentMethod: "GCash",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rows).toHaveLength(2);
      expect(res.rows[0].title).toBe("Foodpanda");
      expect(res.rows[0].amount).toBe(343.63);
      expect(res.rows[1].type).toBe("income");
      expect(res.rows[1].paymentMethod).toBe("GCash");
    }
  });

  it("findDuplicates flags candidates matching existing transactions on same date, amount, and normalized title", async () => {
    const existing = [
      {
        _id: "tx_1",
        userId: "users_1",
        type: "expense",
        title: "Payment to Foodpanda",
        amount: 343.63,
        category: "Food & Dining",
        paymentMethod: "GCash",
        date: "2026-09-29",
      },
      {
        _id: "tx_2",
        userId: "users_1",
        type: "expense",
        title: "Lazada Order",
        amount: 374.7,
        category: "Shopping",
        paymentMethod: "GCash",
        date: "2026-10-03",
      },
    ];

    const ctx = createMockDbCtx(existing);
    const dupIndices = await getHandler(findDuplicates)(ctx as any, {
      candidates: [
        {
          date: "2026-09-29",
          amount: 343.63,
          title: "Foodpanda", // matches "Payment to Foodpanda" after normalization
        },
        {
          date: "2026-09-29",
          amount: 500.0,
          title: "Foodpanda", // different amount -> not duplicate
        },
        {
          date: "2026-10-03",
          amount: 374.7,
          title: "Payment to Lazada", // shares "lazada" token with "Lazada Order"
        },
      ],
    });

    expect(dupIndices).toEqual([0, 2]);
    expect(normalizeTitleForDedup("Payment to Foodpanda, Merchant Transaction Number: h6xz")).toBe(
      "foodpanda"
    );
  });

  it("privacy verification: importer.ts and vision.ts contain zero Convex storage API calls or raw payload console logs", () => {
    const importerSource = fs.readFileSync(
      path.resolve(__dirname, "./importer.ts"),
      "utf-8"
    );
    const visionSource = fs.readFileSync(
      path.resolve(__dirname, "./lib/gemini/vision.ts"),
      "utf-8"
    );

    for (const src of [importerSource, visionSource]) {
      expect(src).not.toMatch(/ctx\.storage/);
      expect(src).not.toMatch(/_storage/);
      expect(src).not.toMatch(/generateUploadUrl/);
      expect(src).not.toMatch(/console\.(log|info|warn|error)/);
    }
  });

  it("rejects unauthenticated calls to extractReceipt and extractStatementPage", async () => {
    const unauthCtx = createMockDbCtx([], "");
    await expect(
      getHandler(extractReceipt)(unauthCtx as any, {
        mimeType: "image/webp",
        base64Data: "YWJj",
        availableCategories: ["Food & Dining"],
        availablePaymentMethods: ["Cash"],
      })
    ).rejects.toThrow(/Not authenticated/i);

    await expect(
      getHandler(extractStatementPage)(unauthCtx as any, {
        mimeType: "application/pdf",
        base64Data: "YWJj",
        availableCategories: ["Food & Dining"],
        availablePaymentMethods: ["Cash"],
      })
    ).rejects.toThrow(/Not authenticated/i);
  });
});
