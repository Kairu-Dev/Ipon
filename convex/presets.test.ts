/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyPresetToMonth,
  createCustomPreset,
  deleteCustomPreset,
  ensureStarterPresets,
  forkPreset,
  getActivePreset,
  getByShareCode,
  listGallery,
  publishPreset,
  updateCustomPreset,
  votePreset,
} from "./presets";

function createMockCtx(initialClerkId = "clerk_user_1") {
  let idCounter = 1;
  let activeClerkId = initialClerkId;

  const tables: Record<string, any[]> = {
    users: [
      {
        _id: "users_1",
        clerkId: "clerk_user_1",
        name: "Alice",
        email: "alice@example.com",
        plannedNetIncome: 40000,
        categoriesSeeded: true,
      },
      {
        _id: "users_2",
        clerkId: "clerk_user_2",
        name: "Bob",
        email: "bob@example.com",
        plannedNetIncome: 25000,
        categoriesSeeded: true,
      },
      { _id: "users_3", clerkId: "clerk_user_3", name: "Cara", plannedNetIncome: 30000 },
      { _id: "users_4", clerkId: "clerk_user_4", name: "Dan", plannedNetIncome: 30000 },
      { _id: "users_5", clerkId: "clerk_user_5", name: "Eli", plannedNetIncome: 30000 },
      { _id: "users_6", clerkId: "clerk_user_6", name: "Faye", plannedNetIncome: 30000 },
    ],
    categories: [
      { _id: "cat_1", userId: "users_1", name: "Rent", type: "expense", icon: "home", bucket: "need", isDefault: true },
      { _id: "cat_2", userId: "users_1", name: "Load & Bills", type: "expense", icon: "wifi", bucket: "need", isDefault: true },
      { _id: "cat_3", userId: "users_1", name: "Transportation", type: "expense", icon: "bus", bucket: "need", isDefault: true },
      { _id: "cat_4", userId: "users_1", name: "Food & Dining", type: "expense", icon: "utensils", bucket: "want", isDefault: true },
      { _id: "cat_5", userId: "users_1", name: "Shopping", type: "expense", icon: "shopping-bag", bucket: "want", isDefault: true },
      { _id: "cat_6", userId: "users_1", name: "Savings", type: "expense", icon: "piggy-bank", bucket: "save", isDefault: true },
    ],
    budgets: [],
    budgetPresets: [],
    presetVotes: [],
    activityLogs: [],
  };

  const db = {
    tables,
    get: async (id: string) => {
      for (const rows of Object.values(tables)) {
        const found = rows.find((r) => r._id === id);
        if (found) return found;
      }
      return null;
    },
    insert: async (table: string, doc: any) => {
      const _id = `${table}_${idCounter++}`;
      const record = { _id, _creationTime: Date.now() + idCounter, ...doc };
      tables[table] = tables[table] || [];
      tables[table].push(record);
      return _id;
    },
    patch: async (id: string, patch: any) => {
      for (const rows of Object.values(tables)) {
        const idx = rows.findIndex((r) => r._id === id);
        if (idx !== -1) {
          rows[idx] = { ...rows[idx], ...patch };
          return;
        }
      }
    },
    delete: async (id: string) => {
      for (const key of Object.keys(tables)) {
        tables[key] = tables[key].filter((r) => r._id !== id);
      }
    },
    query: (table: string) => {
      let rows = [...(tables[table] || [])];
      const chain = {
        withIndex: (_indexName: string, fn?: (q: any) => any) => {
          if (fn) {
            const filters: Array<[string, any]> = [];
            const qObj = {
              eq: (field: string, val: any) => {
                filters.push([field, val]);
                return qObj;
              },
            };
            fn(qObj);
            rows = rows.filter((r) => filters.every(([k, v]) => r[k] === v));
          }
          return chain;
        },
        collect: async () => rows,
        order: () => chain,
        take: async (n: number) => rows.slice(0, n),
        unique: async () => rows[0] ?? null,
      };
      return chain;
    },
  };

  return {
    setUser: (clerkId: string | null) => {
      activeClerkId = clerkId ?? "";
    },
    auth: {
      getUserIdentity: async () =>
        activeClerkId ? { subject: activeClerkId } : null,
    },
    db,
  };
}

const getHandler = (fn: any) => fn._handler || fn;

const sampleBuckets = [
  { key: "needs", label: "Needs", kind: "need" as const, pct: 50, categories: ["Rent", "Load & Bills"], color: "#0F766E", icon: "home" },
  { key: "wants", label: "Wants", kind: "want" as const, pct: 30, categories: ["Food & Dining"], color: "#D97706", icon: "utensils" },
  { key: "save", label: "Save", kind: "save" as const, pct: 20, categories: ["Savings"], color: "#15803D", icon: "piggy-bank" },
];

describe("convex/presets", () => {
  let ctx: ReturnType<typeof createMockCtx>;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it("seeds all 14 starter presets idempotently", async () => {
    await getHandler(ensureStarterPresets)(ctx as any, {});
    expect(ctx.db.tables.budgetPresets).toHaveLength(14);

    // Calling again does not duplicate
    await getHandler(ensureStarterPresets)(ctx as any, {});
    expect(ctx.db.tables.budgetPresets).toHaveLength(14);

    const gallery = await getHandler(listGallery)(ctx as any, { tab: "featured" });
    expect(gallery.items).toHaveLength(14);
  });

  it("creates, updates, and deletes custom presets with ownership checks", async () => {
    const id = await getHandler(createCustomPreset)(ctx as any, {
      name: "My Manila Split",
      description: "Custom metro budget for young devs",
      method: "percent",
      buckets: sampleBuckets,
    });
    expect(id).toBeDefined();

    await getHandler(updateCustomPreset)(ctx as any, {
      id,
      name: "My Manila Split v2",
      description: "Updated metro budget",
      method: "percent",
      buckets: sampleBuckets,
    });
    const updated = await ctx.db.get(id);
    expect(updated.name).toBe("My Manila Split v2");

    // Another user cannot update or delete it
    ctx.setUser("clerk_user_2");
    await expect(
      getHandler(deleteCustomPreset)(ctx as any, { id })
    ).rejects.toThrow(/not found|permission/i);

    ctx.setUser("clerk_user_1");
    await getHandler(deleteCustomPreset)(ctx as any, { id });
    expect(await ctx.db.get(id)).toBeNull();
  });

  it("enforces blocklist, zero-PII shareCode retrieval, and 3/day public publish rate limit", async () => {
    // Reject blocked content on create/publish
    await expect(
      getHandler(createCustomPreset)(ctx as any, {
        name: "Guaranteed Crypto Scam",
        description: "Join telegram",
        method: "percent",
        buckets: sampleBuckets,
      })
    ).rejects.toThrow(/blocked|disallowed/i);

    // Create 4 valid presets and publish 3 -> 4th must fail rate limit
    const ids: string[] = [];
    for (let i = 1; i <= 4; i++) {
      const id = await getHandler(createCustomPreset)(ctx as any, {
        name: `Community Plan ${i}`,
        description: `Clean description ${i}`,
        method: "percent",
        buckets: sampleBuckets,
      });
      ids.push(id);
    }

    for (let i = 0; i < 3; i++) {
      const res = await getHandler(publishPreset)(ctx as any, {
        id: ids[i],
        visibility: "public",
        authorHandle: "alice_ph",
      });
      expect(res.shareCode).toBeDefined();
    }

    await expect(
      getHandler(publishPreset)(ctx as any, {
        id: ids[3],
        visibility: "public",
      })
    ).rejects.toThrow(/rate limit|3 public presets/i);

    // Unlisted shareCode lookup returns zero-PII preset (no ownerId)
    const unlisted = await getHandler(publishPreset)(ctx as any, {
      id: ids[3],
      visibility: "unlisted",
    });
    const fetched = await getHandler(getByShareCode)(ctx as any, {
      shareCode: unlisted.shareCode,
    });
    expect(fetched).not.toBeNull();
    expect(fetched.name).toBe("Community Plan 4");
    expect((fetched as any).ownerId).toBeUndefined();
  });

  it("toggles +1/-1 votes atomically, computes Wilson score, and auto-hides at score <= -5 with >= 5 votes", async () => {
    const id = await getHandler(createCustomPreset)(ctx as any, {
      name: "Debatable Plan",
      description: "Test voting and auto-hide",
      method: "percent",
      buckets: sampleBuckets,
    });
    await getHandler(publishPreset)(ctx as any, { id, visibility: "public" });

    // User 2 upvotes, toggles off, then downvotes
    ctx.setUser("clerk_user_2");
    const up = await getHandler(votePreset)(ctx as any, { presetId: id, value: 1 });
    expect(up.upvotes).toBe(1);
    expect(up.myVote).toBe(1);
    expect(up.wilsonScore).toBeGreaterThan(0);

    const toggledOff = await getHandler(votePreset)(ctx as any, { presetId: id, value: 1 });
    expect(toggledOff.upvotes).toBe(0);
    expect(toggledOff.myVote).toBeNull();

    // 5 distinct users downvote -> score = -5 -> isAutoHidden = true
    for (const clerkId of [
      "clerk_user_2",
      "clerk_user_3",
      "clerk_user_4",
      "clerk_user_5",
      "clerk_user_6",
    ]) {
      ctx.setUser(clerkId);
      await getHandler(votePreset)(ctx as any, { presetId: id, value: -1 });
    }

    const doc = await ctx.db.get(id);
    expect(doc.downvotes).toBe(5);
    expect(doc.score).toBe(-5);
    expect(doc.isAutoHidden).toBe(true);

    // Must be excluded from public gallery feeds
    const topRated = await getHandler(listGallery)(ctx as any, { tab: "top_rated" });
    expect(topRated.items.some((p: any) => p._id === id)).toBe(false);

    // Non-owner cannot fork or apply an auto-hidden public preset
    ctx.setUser("clerk_user_2");
    await expect(
      getHandler(forkPreset)(ctx as any, { presetId: id })
    ).rejects.toThrow(/hidden|access|permission/i);
    await expect(
      getHandler(applyPresetToMonth)(ctx as any, { presetId: id, month: "2026-11" })
    ).rejects.toThrow(/hidden|access|permission/i);

    // Deleting the preset removes all associated presetVotes rows
    ctx.setUser("clerk_user_1");
    await getHandler(deleteCustomPreset)(ctx as any, { id });
    expect(
      ctx.db.tables.presetVotes.filter((v) => v.presetId === id)
    ).toHaveLength(0);
  });

  it("requires auth on ensureStarterPresets and allows clearing authorHandle on update", async () => {
    ctx.setUser(null);
    await expect(
      getHandler(ensureStarterPresets)(ctx as any, {})
    ).rejects.toThrow();

    ctx.setUser("clerk_user_1");
    const id = await getHandler(createCustomPreset)(ctx as any, {
      name: "Handle Test",
      description: "Testing handle clearing",
      authorHandle: "alice_handle",
      method: "percent",
      buckets: sampleBuckets,
    });
    expect((await ctx.db.get(id)).authorHandle).toBe("alice_handle");

    await getHandler(updateCustomPreset)(ctx as any, {
      id,
      name: "Handle Test",
      description: "Testing handle clearing",
      authorHandle: "",
      method: "percent",
      buckets: sampleBuckets,
    });
    expect((await ctx.db.get(id)).authorHandle).toBeUndefined();
  });

  it("forks a public preset independently and applies a preset to a target month", async () => {
    await getHandler(ensureStarterPresets)(ctx as any, {});
    const balanced = ctx.db.tables.budgetPresets.find(
      (p) => p.slug === "balanced-50-30-20"
    );

    // User 2 forks Balanced 50/30/20
    ctx.setUser("clerk_user_2");
    const forkedId = await getHandler(forkPreset)(ctx as any, {
      presetId: balanced._id,
    });
    const forked = await ctx.db.get(forkedId);
    expect(forked.forkedFromId).toBe(balanced._id);
    expect(forked.visibility).toBe("private");
    expect((await ctx.db.get(balanced._id)).usageCount).toBe(1);

    // User 1 applies Balanced 50/30/20 to 2026-11
    ctx.setUser("clerk_user_1");
    const applied = await getHandler(applyPresetToMonth)(ctx as any, {
      presetId: balanced._id,
      month: "2026-11",
    });

    expect(applied.totalAllocated).toBe(40000);
    expect(applied.appliedCount).toBeGreaterThan(0);

    // Sets user's activePresetId and writes budgets + activity log
    const active = await getHandler(getActivePreset)(ctx as any, {});
    expect(active?._id).toBe(balanced._id);
    expect(ctx.db.tables.budgets.length).toBeGreaterThan(0);
    expect(
      ctx.db.tables.activityLogs.some((l) => l.entityType === "preset")
    ).toBe(true);
  });
});
