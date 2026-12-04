/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { logActivity, getActivityHistory } from "./activityLogs";

describe("convex/activityLogs", () => {
  it("logActivity inserts a properly structured activityLogs row", async () => {
    const insertMock = vi.fn().mockResolvedValue("log_1");
    const ctx = { db: { insert: insertMock } };

    await logActivity(ctx, {
      userId: "users_1" as any,
      entityType: "transaction",
      action: "create",
      summary: 'Added expense "Jollibee" (₱150)',
      createdAt: "2026-11-22T04:00:00.000Z",
    });

    expect(insertMock).toHaveBeenCalledWith("activityLogs", {
      userId: "users_1",
      entityType: "transaction",
      action: "create",
      summary: 'Added expense "Jollibee" (₱150)',
      createdAt: "2026-11-22T04:00:00.000Z",
    });
  });

  it("getActivityHistory queries by_user_and_created_at or by_user_entity_created_at", async () => {
    const paginateMock = vi.fn().mockResolvedValue({ page: [], isDone: true, continueCursor: "" });
    const withIndexMock = vi.fn().mockReturnValue({
      order: vi.fn().mockReturnValue({
        paginate: paginateMock,
      }),
    });

    const ctx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_1" }),
      },
      db: {
        query: vi.fn((table: string) => {
          if (table === "users") {
            return {
              withIndex: () => ({
                unique: async () => ({ _id: "users_1", clerkId: "clerk_1" }),
              }),
            };
          }
          return { withIndex: withIndexMock };
        }),
      },
    };

    // @ts-expect-error handler property test
    const handler = getActivityHistory._handler || getActivityHistory;

    await handler(ctx as any, { paginationOpts: { numItems: 10, cursor: null } });
    expect(withIndexMock).toHaveBeenCalledWith("by_user_and_created_at", expect.any(Function));

    await handler(ctx as any, {
      entityType: "goal",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(withIndexMock).toHaveBeenCalledWith("by_user_entity_created_at", expect.any(Function));
  });
});
