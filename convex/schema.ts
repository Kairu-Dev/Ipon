// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    users: defineTable({
        clerkId: v.string(),
        name: v.optional(v.string()),
        email: v.optional(v.string()),
        currency: v.optional(v.string()),
        defaultPaymentMethod: v.optional(v.string()),
        paydayCycle: v.optional(v.string()),
        aiSuggestions: v.optional(v.boolean()),
        onboardingStatus: v.optional(v.union(v.literal("pending"), v.literal("done"))),
        categoriesSeeded: v.optional(v.boolean()),
        paymentMethodsSeeded: v.optional(v.boolean()),
    })
        .index("by_clerk_id", ["clerkId"])
        .index("email", ["email"]),
    categories: defineTable({
        userId: v.id("users"),
        name: v.string(),
        label: v.optional(v.string()),
        type: v.union(v.literal("expense"), v.literal("income")),
        icon: v.string(),
        description: v.optional(v.string()),
        isDefault: v.boolean(),
        isProtected: v.optional(v.boolean()),
        archivedAt: v.optional(v.string()),
        sortOrder: v.optional(v.number()),
    })
        .index("by_user", ["userId"])
        .index("by_user_and_type", ["userId", "type"]),
    paymentMethods: defineTable({
        userId: v.id("users"),
        name: v.string(),
        icon: v.optional(v.string()),
        isDefault: v.boolean(),
        isProtected: v.optional(v.boolean()),
        archivedAt: v.optional(v.string()),
        sortOrder: v.optional(v.number()),
    })
        .index("by_user", ["userId"]),
    activityLogs: defineTable({
        userId: v.id("users"),
        entityType: v.union(
            v.literal("transaction"),
            v.literal("budget"),
            v.literal("goal"),
            v.literal("category"),
            v.literal("payment_method"),
            v.literal("settings"),
            v.literal("chat"),
            v.literal("import")
        ),
        action: v.string(),
        summary: v.string(),
        metadata: v.optional(v.string()),
        createdAt: v.string(),
    })
        .index("by_user_and_created_at", ["userId", "createdAt"])
        .index("by_user_entity_created_at", ["userId", "entityType", "createdAt"]),
    transactions: defineTable({
        userId: v.id("users"),
        type: v.union(v.literal("income"), v.literal("expense")),
        title: v.string(),
        amount: v.number(),
        category: v.string(),
        paymentMethod: v.string(),
        date: v.string(),
        note: v.optional(v.string()),
        goalId: v.optional(v.id("goals")),
    })
        .index("by_user", ["userId"])
        .index("by_user_and_date", ["userId", "date"])
        .index("by_goal", ["goalId"]),
    goals: defineTable({
        userId: v.id("users"),
        name: v.string(),
        icon: v.string(),
        targetAmount: v.number(),
        savedAmount: v.number(),
        deadline: v.string(),
        isCompleted: v.boolean(),
        completedAt: v.optional(v.string()),
    }).index("by_user", ["userId"]),
    budgets: defineTable({
        userId: v.id("users"),
        category: v.string(),
        icon: v.optional(v.string()),
        color: v.optional(v.string()),
        description: v.optional(v.string()),
        monthlyLimit: v.number(),
        month: v.string(),
        sortOrder: v.optional(v.number()),
    })
        .index("by_user", ["userId"])
        .index("by_user_and_month", ["userId", "month"]),
    insights: defineTable({
        userId: v.id("users"),
        content: v.string(),              // sanitized insight JSON from Gemini
        generatedAt: v.string(),           // ISO datetime "YYYY-MM-DDTHH:mm:ss"
        manualRegenCount: v.number(),      // how many manual regens used today (0-3)
        manualRegenResetAt: v.string(),    // ISO date "YYYY-MM-DD" — resets daily
        transactionCount: v.number(),      // number of transactions used to generate
    }).index("by_user", ["userId"]),
    chatMessages: defineTable({
        userId: v.id("users"),
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
        createdAt: v.string(), // ISO datetime
    })
        .index("by_user", ["userId"])
        .index("by_created_at", ["createdAt"]), // for cron cleanup
    exchangeRates: defineTable({
        base: v.string(),
        rates: v.string(), // JSON map of currency code -> PHP per 1 unit
        source: v.string(),
        rateDate: v.string(), // YYYY-MM-DD
        fetchedAt: v.string(), // ISO datetime
    }).index("by_base", ["base"]),
});
