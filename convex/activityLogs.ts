// convex/activityLogs.ts
import { query } from "./_generated/server";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import { requireUserId } from "./lib/auth";

export type ActivityEntityType =
  | "transaction"
  | "budget"
  | "goal"
  | "category"
  | "payment_method"
  | "settings"
  | "chat"
  | "import"
  | "preset"
  | "audit";

export interface LogActivityInput {
  userId: Id<"users">;
  entityType: ActivityEntityType;
  action: string;
  summary: string;
  metadata?: string;
  createdAt?: string;
}

/**
 * Shared transactional helper to record a user activity history row inside any mutation.
 * Safe for unit tests where ctx.db.insert may be selectively mocked.
 */
export async function logActivity(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: { db: { insert?: (...args: any[]) => Promise<any> } },
  input: LogActivityInput
): Promise<void> {
  if (typeof ctx.db?.insert !== "function") return;
  await ctx.db.insert("activityLogs", {
    userId: input.userId,
    entityType: input.entityType,
    action: input.action,
    summary: input.summary,
    ...(input.metadata ? { metadata: input.metadata } : {}),
    createdAt: input.createdAt ?? new Date().toISOString(),
  });
}

export const getActivityHistory = query({
  args: {
    entityType: v.optional(
      v.union(
        v.literal("transaction"),
        v.literal("budget"),
        v.literal("goal"),
        v.literal("category"),
        v.literal("payment_method"),
        v.literal("settings"),
        v.literal("chat"),
        v.literal("import"),
        v.literal("preset"),
        v.literal("audit")
      )
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    if (args.entityType) {
      const entityType = args.entityType;
      return await ctx.db
        .query("activityLogs")
        .withIndex("by_user_entity_created_at", (q) =>
          q.eq("userId", userId).eq("entityType", entityType)
        )
        .order("desc")
        .paginate(args.paginationOpts);
    }

    return await ctx.db
      .query("activityLogs")
      .withIndex("by_user_and_created_at", (q) => q.eq("userId", userId))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});
