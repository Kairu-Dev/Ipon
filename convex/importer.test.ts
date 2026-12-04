/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { findDuplicates, normalizeTitleForDedup } from "./importer";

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

describe("convex/importer (Zero-AI, Zero-Storage)", () => {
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
          title: "Foodpanda",
        },
        {
          date: "2026-09-29",
          amount: 500.0,
          title: "Foodpanda",
        },
        {
          date: "2026-10-03",
          amount: 374.7,
          title: "Payment to Lazada",
        },
      ],
    });

    expect(dupIndices).toEqual([0, 2]);
    expect(
      normalizeTitleForDedup(
        "Payment to Foodpanda, Merchant Transaction Number: h6xz"
      )
    ).toBe("foodpanda");
  });

  it("privacy & zero-AI verification: importer and local parser contain zero storage API calls, zero external AI calls, and zero raw logs", () => {
    const importerSource = fs.readFileSync(
      path.resolve(__dirname, "./importer.ts"),
      "utf-8"
    );
    const localParserSource = fs.readFileSync(
      path.resolve(__dirname, "../src/lib/import/local-document-parser.ts"),
      "utf-8"
    );

    for (const src of [importerSource, localParserSource]) {
      expect(src).not.toMatch(/ctx\.storage/);
      expect(src).not.toMatch(/_storage/);
      expect(src).not.toMatch(/generateUploadUrl/);
      expect(src).not.toMatch(/generativelanguage\.googleapis\.com/);
      expect(src).not.toMatch(/api\.groq\.com/);
      expect(src).not.toMatch(/GEMINI_API_KEY/);
      expect(src).not.toMatch(/console\.(log|info|warn|error)/);
    }
  });
});
