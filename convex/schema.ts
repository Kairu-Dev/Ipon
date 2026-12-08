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
        plannedNetIncome: v.optional(v.number()),
        grossMonthlyIncome: v.optional(v.number()),
        monthlyDebtPayments: v.optional(v.number()),
        incomeType: v.optional(
            v.union(
                v.literal("salaried"),
                v.literal("freelance"),
                v.literal("student"),
                v.literal("business")
            )
        ),
        activePresetId: v.optional(v.id("budgetPresets")),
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
        bucket: v.optional(
            v.union(
                v.literal("need"),
                v.literal("want"),
                v.literal("save"),
                v.literal("debt"),
                v.literal("sinking"),
                v.literal("give")
            )
        ),
        isDefault: v.boolean(),
        isProtected: v.optional(v.boolean()),
        archivedAt: v.optional(v.string()),
        sortOrder: v.optional(v.number()),
        openingBalance: v.optional(v.number()),
        openingBalanceDate: v.optional(v.string()),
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
        openingBalance: v.optional(v.number()),
        openingBalanceDate: v.optional(v.string()),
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
            v.literal("import"),
            v.literal("preset"),
            v.literal("audit")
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
        entryKind: v.optional(
            v.union(
                v.literal("standard"),
                v.literal("opening_balance"),
                v.literal("transfer"),
                v.literal("reconciliation")
            )
        ),
        transferGroupId: v.optional(v.string()),
        counterpartyPaymentMethod: v.optional(v.string()),
    })
        .index("by_user", ["userId"])
        .index("by_user_and_date", ["userId", "date"])
        .index("by_goal", ["goalId"])
        .index("by_user_and_transfer_group", ["userId", "transferGroupId"]),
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
        dataFingerprint: v.optional(v.string()),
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
    budgetPresets: defineTable({
        ownerId: v.optional(v.id("users")),
        authorHandle: v.optional(v.string()),
        slug: v.string(),
        name: v.string(),
        description: v.string(),
        method: v.union(
            v.literal("percent"),
            v.literal("zero_based"),
            v.literal("envelope"),
            v.literal("kakeibo"),
            v.literal("custom")
        ),
        tier: v.union(v.literal("A"), v.literal("B"), v.literal("community")),
        provenance: v.optional(v.string()),
        buckets: v.array(
            v.object({
                key: v.string(),
                label: v.string(),
                kind: v.union(
                    v.literal("need"),
                    v.literal("want"),
                    v.literal("save"),
                    v.literal("debt"),
                    v.literal("sinking"),
                    v.literal("give")
                ),
                pct: v.number(),
                categories: v.array(v.string()),
                color: v.string(),
                icon: v.string(),
            })
        ),
        rules: v.optional(
            v.object({
                emergencyFundMonths: v.optional(v.number()),
                reservePct: v.optional(v.number()),
                alertAtPct: v.optional(v.number()),
                basis: v.literal("net_income"),
            })
        ),
        visibility: v.union(
            v.literal("system"),
            v.literal("private"),
            v.literal("unlisted"),
            v.literal("public")
        ),
        shareCode: v.optional(v.string()),
        forkedFromId: v.optional(v.id("budgetPresets")),
        version: v.number(),
        usageCount: v.number(),
        upvotes: v.number(),
        downvotes: v.number(),
        score: v.number(),
        wilsonScore: v.optional(v.number()),
        isAutoHidden: v.optional(v.boolean()),
        publishedAt: v.optional(v.string()),
        createdAt: v.string(),
        updatedAt: v.string(),
    })
        .index("by_owner", ["ownerId"])
        .index("by_visibility", ["visibility"])
        .index("by_share_code", ["shareCode"])
        .index("by_slug", ["slug"]),
    presetVotes: defineTable({
        presetId: v.id("budgetPresets"),
        userId: v.id("users"),
        value: v.union(v.literal(1), v.literal(-1)),
        createdAt: v.string(),
        updatedAt: v.string(),
    })
        .index("by_preset_and_user", ["presetId", "userId"])
        .index("by_user", ["userId"]),
    tipDismissals: defineTable({
        userId: v.id("users"),
        ruleId: v.string(),
        dismissedAt: v.string(),
        expiresAt: v.string(),
    })
        .index("by_user", ["userId"])
        .index("by_user_and_rule", ["userId", "ruleId"]),
    auditSnapshots: defineTable({
        userId: v.id("users"),
        auditDate: v.string(),
        healthScore: v.number(),
        focusFixes: v.array(v.string()),
        notes: v.optional(v.string()),
        createdAt: v.string(),
    })
        .index("by_user_and_created_at", ["userId", "createdAt"]),
});
