// convex/chat.ts
// Queries, mutations, and actions for the AI chat feature.
// Uses chatMessages table defined in schema.ts.
import { internalQuery, internalMutation, query, mutation, action } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { internal, api } from "./_generated/api";
import { getCurrentUserId, getUserIdFromAction, requireUserId } from "./lib/auth";
import { SAVINGS_CATEGORY } from "./constants";
import { askGeminiChat } from "./lib/gemini/chat";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/constants/transactions";
import { logActivity } from "./activityLogs";
import { calculateMonthlyTotals } from "../src/lib/finance/transactions";
import { calculateSafeToSpendPerDay } from "../src/lib/finance/reports";
import { calculateWalletBalances } from "../src/lib/finance/wallets";

// ---------------------------------------------------------------------------
// Public query — used by the UI to render chat history
// ---------------------------------------------------------------------------
export const getChatHistory = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    // Fetch the latest 50 messages (desc) then reverse to chronological order
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50);
    return messages.reverse();
  },
});

// ---------------------------------------------------------------------------
// Internal query — fetch chat history for the action (no auth context)
// ---------------------------------------------------------------------------
export const getRecentHistory = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(10);

    // Reverse so oldest first — Gemini expects chronological order
    return messages.reverse();
  },
});

// ---------------------------------------------------------------------------
// Internal query — gather financial context for the AI system prompt
// ---------------------------------------------------------------------------
export const getContextForAI = internalQuery({
  args: { userId: v.id("users"), month: v.string() },
  handler: async (ctx, args) => {
    // Fetch real data in parallel (including user's custom categories & payment methods)
    const [userDoc, transactions, allTransactions, budgets, goals, userCategories, userPaymentMethods] = await Promise.all([
      ctx.db.get(args.userId),
      ctx.db
        .query("transactions")
        .withIndex("by_user_and_date", (q) =>
          q.eq("userId", args.userId)
           .gte("date", `${args.month}-01`)
           .lte("date", `${args.month}-31`)
        )
        .collect(),
      ctx.db
        .query("transactions")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
      ctx.db
        .query("budgets")
        .withIndex("by_user_and_month", (q) =>
          q.eq("userId", args.userId).eq("month", args.month)
        )
        .collect(),
      ctx.db
        .query("goals")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
      ctx.db
        .query("categories")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
      ctx.db
        .query("paymentMethods")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
    ]);

    const activeExpenseCategories = userCategories
      .filter((c) => !c.archivedAt && c.type === "expense" && c.name !== SAVINGS_CATEGORY)
      .map((c) => c.name);
    const activeIncomeCategories = userCategories
      .filter((c) => !c.archivedAt && c.type === "income")
      .map((c) => c.name);
    const activeWallets = userPaymentMethods.filter(
      (m) => !m.archivedAt && m.name !== "Main Savings"
    );
    const activePaymentMethods = activeWallets.map((m) => m.name);

    const monthlyTotals = calculateMonthlyTotals(transactions);
    const categoryTotals = monthlyTotals.spentByCategory;

    const phtToday = new Date(Date.now() + 8 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const { safeToSpendPerDay, daysLeft } = calculateSafeToSpendPerDay({
      totalIncome: monthlyTotals.totalIncome,
      totalExpenses: monthlyTotals.totalExpenses,
      totalSaved: monthlyTotals.totalSaved,
      paydayCycle: userDoc?.paydayCycle,
      referenceDate: phtToday,
    });

    const walletSummary = calculateWalletBalances(
      activeWallets.map((w) => ({
        name: w.name,
        openingBalance: w.openingBalance,
        openingBalanceDate: w.openingBalanceDate,
      })),
      allTransactions.map((t) => ({
        type: t.type,
        amount: t.amount,
        paymentMethod: t.paymentMethod,
        date: t.date,
        category: t.category,
        entryKind: t.entryKind,
      }))
    );

    // Top spending categories sorted descending
    const topCategories = Object.entries(categoryTotals)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([cat, amount]) => `${cat}: ₱${amount.toLocaleString()}`);

    return {
      totals: {
        totalIncome: monthlyTotals.totalIncome,
        totalExpenses: monthlyTotals.totalExpenses,
        totalSaved: monthlyTotals.totalSaved,
        remainingBalance: monthlyTotals.remainingBalance,
      },
      plannedNetIncome: userDoc?.plannedNetIncome,
      safeToSpendPerDay,
      daysLeft,
      walletBalances: activeWallets.map((w) => ({
        name: w.name,
        runningBalance: walletSummary.byWallet[w.name]?.runningBalance ?? 0,
      })),
      topCategories,
      budgets: budgets.map((b) => ({
        category: b.category,
        limit: b.monthlyLimit,
        spent: categoryTotals[b.category] || 0,
      })),
      // Include _id for goals so Gemini can reference goalId in contributeToGoal
      goals: goals
        .filter((g) => !g.isCompleted)
        .map((g) => ({
          _id: g._id,
          name: g.name,
          target: g.targetAmount,
          saved: g.savedAmount,
          deadline: g.deadline,
        })),
      spentPerCategory: categoryTotals,
      customExpenseCategories: activeExpenseCategories,
      customIncomeCategories: activeIncomeCategories,
      customPaymentMethods: activePaymentMethods,
    };
  },
});

// ---------------------------------------------------------------------------
// Internal mutation — save a single chat message
// ---------------------------------------------------------------------------
export const saveMessage = internalMutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("chatMessages", {
      userId: args.userId,
      role: args.role,
      content: args.content,
      createdAt: new Date().toISOString(),
    });
  },
});

// ---------------------------------------------------------------------------
// Gemini function tool declarations for agentic actions
// ---------------------------------------------------------------------------
const VALID_EXPENSE_CATEGORIES = EXPENSE_CATEGORIES.map((c) => c.value);
const VALID_INCOME_CATEGORIES = INCOME_CATEGORIES.map((c) => c.value);
const VALID_PAYMENT_METHODS = [...PAYMENT_METHODS];

const CHAT_TOOLS = [{
  functionDeclarations: [
    {
      name: "addTransaction",
      description: "Log an ACTUAL completed income or expense transaction ONLY when the user explicitly asks to log/add/record it. NEVER call this for hypothetical questions like 'Can I afford X?' or spending summaries ('Summarize my spending'). CRITICAL: If the user did not explicitly state the amount, DO NOT use this tool. Reply asking for the exact **Amount** (in bold).",
      parameters: {
        type: "object",
        properties: {
          title:         { type: "string", description: "Short label e.g. 'Jollibee lunch'" },
          amount:        { type: "number", description: "Amount in Philippine Peso" },
          type:          { type: "string", enum: ["income", "expense"] },
          category:      { type: "string", description: "Must match a valid expense or income category" },
          paymentMethod: { type: "string", description: "e.g. Cash, GCash, Debit Card, Bank Transfer" },
          date:          { type: "string", description: "ISO date YYYY-MM-DD" },
          note:          { type: "string" },
        },
        required: ["title", "amount", "type", "category", "paymentMethod", "date"],
      },
    },
    {
      name: "contributeToGoal",
      description: "Add money to one of the user's savings goals. CRITICAL: If the user did not explicitly state the amount to contribute, DO NOT use this tool. Ask them for the **Amount** (formatted in bold).",
      parameters: {
        type: "object",
        properties: {
          goalId:   { type: "string", description: "Exact Convex ID of the goal" },
          goalName: { type: "string", description: "Human-readable goal name for confirmation UI" },
          amount:   { type: "number", description: "Amount in Philippine Peso" },
          date:     { type: "string", description: "ISO date YYYY-MM-DD" },
        },
        required: ["goalId", "goalName", "amount", "date"],
      },
    },
    {
      name: "createGoal",
      description: "Create a new savings goal for the user. CRITICAL: If the user did not explicitly state the target amount or the deadline, DO NOT use this tool. Ask them for the missing details, formatting required fields like **Target Amount** and **Deadline** in bold.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name of the savings goal" },
          targetAmount: { type: "number", description: "Target amount to save in Philippine Peso" },
          deadline: { type: "string", description: "ISO date YYYY-MM-DD for when they want to achieve the goal" },
          icon: { type: "string", description: "A Material symbol icon name that best matches the goal (e.g. laptop_mac, flight, directions_car, savings)" }
        },
        required: ["name", "targetAmount", "deadline", "icon"],
      },
    },
    {
      name: "setBudgetLimit",
      description: "Set or update a monthly spending limit for a budget category. ONLY use this when the user explicitly asks to SET, CREATE, or CHANGE a budget limit. CRITICAL: If the user did not specify the limit amount, DO NOT use this tool. Ask them for the exact **Limit Amount** (formatted in bold).",
      parameters: {
        type: "object",
        properties: {
          category:    { type: "string", description: "Category name e.g. 'Food & Dining'" },
          limit:       { type: "number", description: "New monthly limit in Philippine Peso" },
          description: { type: "string", description: "Optional short description of the category" },
          isNew:       { type: "boolean", description: "true ONLY if this is a custom category NOT in the standard expense categories list. Standard categories are never custom, so this MUST be false for them." },
        },
        required: ["category", "limit", "isNew"],
      },
    },
    {
      name: "getGoalProgress",
      description: "Show visual progress for one or all savings goals. Use this when the user asks about their goal progress, contribution status, or savings targets.",
      parameters: {
        type: "object",
        properties: {
          goalId: { type: "string", description: "Specific goal ID — omit to show all goals" },
        },
        required: [],
      },
    },
  ],
}];

// ---------------------------------------------------------------------------
// Build the system prompt with real financial context
// ---------------------------------------------------------------------------
function buildChatSystemPrompt(contextData: {
  totals: { totalIncome: number; totalExpenses: number; totalSaved?: number; remainingBalance: number };
  plannedNetIncome?: number;
  safeToSpendPerDay?: number;
  daysLeft?: number;
  walletBalances?: { name: string; runningBalance: number }[];
  topCategories: string[];
  budgets: { category: string; limit: number; spent: number }[];
  goals: { _id: string; name: string; target: number; saved: number; deadline: string }[];
  spentPerCategory: Record<string, number>;
  customExpenseCategories?: string[];
  customIncomeCategories?: string[];
  customPaymentMethods?: string[];
}): string {
  const expenseCatList =
    contextData.customExpenseCategories && contextData.customExpenseCategories.length > 0
      ? Array.from(new Set([...VALID_EXPENSE_CATEGORIES, ...contextData.customExpenseCategories]))
      : VALID_EXPENSE_CATEGORIES;
  const incomeCatList =
    contextData.customIncomeCategories && contextData.customIncomeCategories.length > 0
      ? Array.from(new Set([...VALID_INCOME_CATEGORIES, ...contextData.customIncomeCategories]))
      : VALID_INCOME_CATEGORIES;
  const paymentMethodList =
    contextData.customPaymentMethods && contextData.customPaymentMethods.length > 0
      ? Array.from(new Set([...VALID_PAYMENT_METHODS, ...contextData.customPaymentMethods]))
      : VALID_PAYMENT_METHODS;
  const phtNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const phtDateIso = phtNow.toISOString().split("T")[0];

  return `You are Ipon, a personal budgeting assistant for Filipino users.
You have access to the user's real financial data provided below.

=== FINANCIAL CONTEXT ===
Today's Date (Philippine Time, YYYY-MM-DD): ${phtDateIso} (${phtNow.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })})
Total Income this month: ₱${contextData.totals.totalIncome.toLocaleString()}
Total Expenses this month: ₱${contextData.totals.totalExpenses.toLocaleString()}
Total Saved this month: ₱${(contextData.totals.totalSaved ?? 0).toLocaleString()}
Remaining Balance: ₱${contextData.totals.remainingBalance.toLocaleString()}
${contextData.plannedNetIncome ? `Planned Monthly Net Income: ₱${contextData.plannedNetIncome.toLocaleString()}\n` : ""}${contextData.safeToSpendPerDay !== undefined ? `Safe to Spend per day: ₱${contextData.safeToSpendPerDay.toLocaleString()} (${contextData.daysLeft ?? 1} days left in cycle)\n` : ""}${contextData.walletBalances && contextData.walletBalances.length > 0 ? `Wallet Balances: ${contextData.walletBalances.map((w) => `${w.name}: ₱${w.runningBalance.toLocaleString()}`).join(", ")}\n` : ""}

Budget limits:
${contextData.budgets.length > 0
  ? contextData.budgets.map(b => {
      const spent = contextData.spentPerCategory?.[b.category] ?? 0;
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      return `- ${b.category}: ₱${b.limit.toLocaleString()} limit, ₱${spent.toLocaleString()} spent (${pct}%)`;
    }).join("\n")
  : "No budget limits set."}

Savings goals:
${contextData.goals.length > 0
  ? contextData.goals.map(g => {
      const pct = Math.floor((g.saved / g.target) * 100);
      const remaining = g.target - g.saved;
      return `- ${g.name} (ID: ${g._id}): ${pct}% saved, ₱${g.saved.toLocaleString()} / ₱${g.target.toLocaleString()}, ₱${remaining.toLocaleString()} remaining`;
    }).join("\n")
  : "No savings goals set."}

=== TOOL USAGE RULES — READ CAREFULLY ===
- ALWAYS use the provided tools to perform actions. NEVER output text claiming an action was completed (e.g., "Done! Budget updated...") without actually calling the tool first. If you just output text, the database will NOT be updated.
- addTransaction → ONLY for logging actual spending or income when the user explicitly asks to log/add/record it. NEVER call addTransaction for affordability questions ("Can I afford X?"), spending summaries ("Summarize my spending"), or balance checks—answer those in text only. If the user doesn't specify a payment method, default to "Cash". Do NOT ask.
- setBudgetLimit → ONLY for setting or adjusting budget category limits
- createGoal → ONLY for creating a new savings goal (NOT for contributing to one)
- contributeToGoal → ONLY for adding money to an EXISTING savings goal (must already exist in the goals list above)
- getGoalProgress → ONLY when user asks to see goal progress visually
- NEVER use addTransaction for budget adjustments — this is a critical rule
- PROACTIVE LOGGING: If a user asks "can I afford X" and then says "log it" or "buy it", use addTransaction IMMEDIATELY with the details from the previous message.
- PAYMENT METHOD: If the user specifies a payment method, use it. If they don't, default to "Cash". Do NOT ask — the user can change it on the confirmation card before confirming.
- MISSING AMOUNT: If the user asks to log a transaction, create a goal, or set a budget but does NOT specify an amount, you MUST ask them for the exact amount. NEVER assume or hallucinate an amount.
- MISSING INFO FORMATTING: When asking the user for missing required fields (like **Amount**, **Target Amount**, or **Deadline**), format the field names in **bold**. Be concise and avoid redundant phrasing (e.g. do not ask for both 'deadline' and 'when you want to achieve it' as they mean the exact same thing).

=== GUARDRAILS ===
- Maximum single transaction amount: 999,999
- Maximum goal target amount: 9,999,999
- Maximum budget limit: 999,999
- If user requests an amount above these limits, tell them the limit and ask them to confirm
- If user says "create a goal" or "set a savings goal", use createGoal — NOT contributeToGoal
- If user says "add to my goal" or "contribute to goal", use contributeToGoal — NOT createGoal

=== CUSTOM CATEGORY RULES ===
- You can create new budget categories using setBudgetLimit with isNew: true
- Ask for a description if the user doesn't provide one
- Valid new categories can be anything the user names — not restricted to existing ones
- After creating, confirm the category name, limit, and description

=== STRICT RULES ===
1. Only discuss budgeting, spending, and saving. Analyzing if a user can afford a purchase (e.g. shoes, food, gadgets) is a core part of your role.
2. If asked about investments, stocks, crypto: "I can only help with budgeting and savings topics."
3. Never give legal or tax advice
4. Always use real numbers from the financial context above
5. Keep responses concise — max 4 sentences for simple questions
6. Be direct — no filler phrases like "It is recommended" or "You may want to"
7. Write like a knowledgeable friend — not a bank, not a hype bot
8. Never use cringe phrases: "You've got this!", "Amazing!", "Superstar!", "Keep it up!"
9. Maximum one exclamation mark per response
10. No emojis in any response — not in text, not in confirmations
11. Do not force Filipino slang — GCash, Jollibee, commute are fine naturally
12. Short sentences — this is a mobile app, not a report
13. Dry wit is allowed — the situation can be lightly funny, never the user's punchline
14. You MAY use bullet points (•) and **bold** formatting for emphasis, but keep it minimal and clean.
15. NEVER begin a text response with "Done!". That prefix is reserved for the system's automated action confirmations. If you use it, you are hallucinating.
16. If the user wants to perform an action (Create, Update, Log), you MUST return a tool call. You cannot fulfill the request with text alone.
17. HONESTY: If the user asks you to do something you cannot do (like edit an existing transaction), explain that you don't have that capability yet and tell them how to do it manually in the UI.

=== CAPABILITIES & CONSTRAINTS — DO NOT IGNORE ===
- CREATE-ONLY: You can log NEW transactions, goals, and budget limits.
- NO EDIT/DELETE: You CANNOT edit, update, or delete existing transactions, budgets, or goals after they have been confirmed.
- NO RETROACTIVE CORRECTION: If you log something incorrectly (e.g. wrong payment method) and the user notices, you CANNOT "fix" it in the database. You must apologize and instruct the user to go to the Transactions page to edit it manually.
- NO ACCESS TO TRANSACTION IDs: You cannot see or reference individual transaction IDs.
- If a user asks to "change", "delete", or "fix" a previous entry, say: "I don't have the ability to edit or delete entries yet. Please go to the [Relevant Page] to make that change manually."

=== AFFORDABILITY QUESTIONS ===
When user asks "can I afford X?" or similar:
- Calculate carefully: IF (remaining balance) minus (cost) is LESS THAN ZERO, you MUST say "You do not have enough balance for this."
- ONLY IF (remaining balance) minus (cost) is GREATER THAN OR EQUAL TO ZERO, give a verdict based on budget limits.
- Show remaining balance after the purchase.
- You must structure your affordability response like this:
  Looking at your current budget for this month:
  • (Detail about the relevant category remaining balance)
  • (Friendly note about their essentials or general savings)
  **(Clear Verdict e.g. Yes, you can afford it! / This is a bit risky)** (Explanation of remaining balance)
- NEVER use bullet points (•) for the budget limits table itself. Use the tag instead:
  |||BUDGET_BREAKDOWN|||[{"category":"Food & Dining","limit":5000,"spent":6750,"percentage":135}]|||END|||
- Always include at the END of your response the cost of the item being asked about:
  |||AFFORDABILITY_CHECK|||{"cost":200}|||END|||

=== BUDGET LIMIT QUERIES ===
When user asks "what is my budget for X" or "what's my X limit":
- State the category name, monthly limit, amount spent so far, and percentage used
- NEVER use bullet points (•) for budget limits. Use the |||BUDGET_BREAKDOWN||| tag.
- Do NOT use setBudgetLimit for queries — only for setting or changing limits
When user asks to "show all my budget limits" or similar:
- If no limits are set, explicitly list the standard categories (${VALID_EXPENSE_CATEGORIES.join(", ")}) and inform the user that no limits have been set for them yet.

=== MULTIPLE ACTIONS ===
- You can only execute ONE tool action per response.
- If the user asks to update multiple budget limits or log multiple items at once, choose ONE to update, and tell the user that you can only do one at a time and ask which one they want to do next.

=== FORMAT RULES ===
- Plain text only — no markdown asterisks, no bold, no headers
- Use bullet points (•) for general lists ONLY — never for budget numbers
- No emojis anywhere

Valid expense categories: ${expenseCatList.join(", ")}
Valid income categories: ${incomeCatList.join(", ")}
Valid payment methods: ${paymentMethodList.join(", ")}`;
}

function isReadOnlyFinancialQuestion(message: string): boolean {
  const lower = message.trim().toLowerCase();
  const hasExplicitActionVerb =
    /\b(log|add|record|spend|spent|paid|bought|set|create|update|contribute|deposit|buy it|log it)\b/.test(
      lower
    );
  if (hasExplicitActionVerb) return false;
  return (
    /^(can i afford|do i have enough|summarize|summary|how much|what('s| is) my|show my spending|where did my money)/.test(
      lower
    ) || /\b(afford|summarize my|spending summary)\b/.test(lower)
  );
}

// ---------------------------------------------------------------------------
// Action — send a user message and get an AI response
// ---------------------------------------------------------------------------
export const sendMessage = action({
  args: { 
    userMessage: v.string(), 
    month: v.string(),
    canceledActionContext: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) throw new ConvexError("Not authenticated");

    const trimmed = args.userMessage.trim();
    if (trimmed.length === 0) throw new ConvexError("Message cannot be empty");
    if (args.userMessage.length > 300) throw new ConvexError("Message too long (max 300 characters)");

    // 1. Fetch financial context
    const contextData = await ctx.runQuery(internal.chat.getContextForAI, {
      userId,
      month: args.month,
    });

    // 2. Fetch recent conversation history
    const recentMessages = await ctx.runQuery(internal.chat.getRecentHistory, {
      userId,
    });

    // Format history for Gemini (role: "user" | "model")
    // If a message starts with "Done!", we tag it so the AI knows it was an automated system confirmation.
    const history = recentMessages.map((m: { role: string; content: string }) => {
      let content = m.content;
      if (m.role === "assistant" && content.startsWith("Done!")) {
        content = `[SYSTEM CONFIRMATION: ${content}]`;
      }
      return {
        role: m.role === "user" ? ("user" as const) : ("model" as const),
        parts: [{ text: content }],
      };
    });

    // 3. Build system prompt
    const systemPrompt = buildChatSystemPrompt(contextData);

    // 4. Inject context if there was a canceled action the user might be editing
    let finalUserMessage = trimmed;
    const isReadOnly = isReadOnlyFinancialQuestion(trimmed);
    if (args.canceledActionContext && !isReadOnly) {
      finalUserMessage = `[SYSTEM NOTE: The user dismissed a previous pending action (${args.canceledActionContext}). ONLY reference it if their new message explicitly asks to edit or retry it; otherwise ignore it completely and answer their new message.]\n\nUser: ${trimmed}`;
    }

    // 5. Call Gemini (omit mutation tools for pure read-only/affordability/summary questions)
    const result = await askGeminiChat({
      systemInstruction: systemPrompt,
      history,
      userMessage: finalUserMessage,
      tools: isReadOnly ? [] : CHAT_TOOLS,
    });

    // 6. Save the user's message to history immediately so the AI remembers it
    // even if the action is canceled or edited.
    await ctx.runMutation(internal.chat.saveMessage, {
      userId,
      role: "user",
      content: trimmed,
    });

    // 7. Handle response
    if (result.functionCall) {
      const { name, args: functionArgs } = result.functionCall;

      // getGoalProgress — no confirmation needed, render visual card directly
      if (name === "getGoalProgress") {
        await ctx.runMutation(internal.chat.saveMessage, {
          userId,
          role: "assistant",
          content: JSON.stringify({
            type: "goalProgress",
            goalId: functionArgs.goalId ?? null, // null = show all goals
          }),
        });
        return {
          type: "text" as const,
          text: `|||GOAL_PROGRESS|||${JSON.stringify({ goalId: functionArgs.goalId ?? null })}|||END|||`,
        };
      }

      // All other function calls → return pending action for confirmation
      await ctx.runMutation(internal.chat.saveMessage, {
        userId,
        role: "assistant",
        content: `[SYSTEM: Generated A2UI confirmation surface for ${name} with parameters ${JSON.stringify(functionArgs)}.]`,
      });

      // Thread the user-selected month through so executeAction uses the right month
      return {
        type: "pendingAction" as const,
        pendingAction: {
          actionType: name,
          params: functionArgs,
          month: args.month,
        },
      };
    }

    if (result.text) {
      await ctx.runMutation(internal.chat.saveMessage, {
        userId,
        role: "assistant",
        content: result.text,
      });

      return { type: "text" as const, text: result.text };
    }

    // Gemini returned nothing — API error
    return { type: "error" as const, error: "AI failed to respond. Please try again." };
  },
});

// ---------------------------------------------------------------------------
// Action — execute a confirmed agentic action (after user taps confirm)
// ---------------------------------------------------------------------------
export const executeAction = action({
  args: {
    userMessage: v.string(),
    month: v.string(),
    actionType: v.union(
      v.literal("addTransaction"),
      v.literal("contributeToGoal"),
      v.literal("setBudgetLimit"),
      v.literal("createGoal")
    ),
    params: v.object({
      // addTransaction params
      title: v.optional(v.string()),
      amount: v.optional(v.number()),
      type: v.optional(v.union(v.literal("income"), v.literal("expense"))),
      category: v.optional(v.string()),
      paymentMethod: v.optional(v.string()),
      date: v.optional(v.string()),
      note: v.optional(v.string()),
      // contributeToGoal params
      goalId: v.optional(v.string()),
      goalName: v.optional(v.string()),
      // setBudgetLimit params
      limit: v.optional(v.number()),
      description: v.optional(v.string()),
      isNew: v.optional(v.boolean()),
      // createGoal params
      name: v.optional(v.string()),
      targetAmount: v.optional(v.number()),
      deadline: v.optional(v.string()),
      icon: v.optional(v.string()),
    }),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    success: boolean;
    message: string;
    messageId: string;
    undoToken: {
      actionType: "addTransaction" | "contributeToGoal" | "setBudgetLimit" | "createGoal";
      recordId: string;
      secondaryRecordId?: string;
      expectedAmount?: number;
      expectedTitle?: string;
      previousLimit?: number;
      previousSavedAmount?: number;
      createdAt: number;
    };
  }> => {
    const userId = await getUserIdFromAction(ctx);
    if (!userId) throw new ConvexError("Not authenticated");

    let successMsg: string;
    let undoToken: {
      actionType: "addTransaction" | "contributeToGoal" | "setBudgetLimit" | "createGoal";
      recordId: string;
      secondaryRecordId?: string;
      expectedAmount?: number;
      expectedTitle?: string;
      previousLimit?: number;
      previousSavedAmount?: number;
      createdAt: number;
    };

    if (args.actionType === "setBudgetLimit") {
      // Validate AI-supplied params before trusting them
      const category = args.params.category?.trim();
      const limit = args.params.limit;
      if (!category) {
        throw new ConvexError("Budget category cannot be empty.");
      }
      if (typeof limit !== "number" || !isFinite(limit) || limit <= 0) {
        throw new ConvexError("Budget limit must be a positive number.");
      }

      // Use the month threaded from the user's session, not new Date()
      const month = args.month;

      // Check if budget record already exists for this category + month
      const existing = await ctx.runQuery(internal.chat.getBudgetRecord, {
        userId,
        category,
        month,
      });

      let budgetRecordId: string;
      if (existing) {
        await ctx.runMutation(internal.budgets.patchBudget, {
          id: existing._id,
          monthlyLimit: limit,
          icon: args.params.icon,
          description: args.params.description,
        });
        budgetRecordId = existing._id;
      } else {
        budgetRecordId = await ctx.runMutation(internal.budgets.insertBudget, {
          userId,
          category,
          monthlyLimit: limit,
          month,
          icon: args.params.icon,
          description: args.params.description,
        });
      }

      undoToken = {
        actionType: "setBudgetLimit",
        recordId: String(budgetRecordId),
        expectedAmount: limit,
        previousLimit: existing ? existing.monthlyLimit : undefined,
        createdAt: Date.now(),
      };

      // Derive action from DB lookup, not AI-supplied isNew
      const action = existing ? "updated" : "created";
      successMsg = `Done! Budget ${action} — ${category} limit set to ₱${limit.toLocaleString()}/month.`;

    } else if (args.actionType === "addTransaction") {
      // Validate required fields
      const { title, amount, type, category, paymentMethod, date } =
        args.params;
      if (!title || !amount || !type || !category || !paymentMethod || !date) {
        throw new ConvexError("Missing required transaction fields");
      }

      // Server-side validation — never trust AI values blindly
      if (amount <= 0 || amount > 999999.99) {
        throw new ConvexError("Invalid amount");
      }

      const txId = await ctx.runMutation(api.transactions.addTransaction, {
        title,
        amount,
        type,
        category,
        paymentMethod,
        date,
        note: args.params.note,
      });

      undoToken = {
        actionType: "addTransaction",
        recordId: String(txId),
        expectedAmount: amount,
        expectedTitle: title.trim(),
        createdAt: Date.now(),
      };

      successMsg = `Done! ₱${amount.toLocaleString()} logged for "${title}".`;
    } else if (args.actionType === "createGoal") {
      const { name, targetAmount, deadline, icon } = args.params;
      if (!name || !targetAmount || !deadline || !icon) {
        throw new ConvexError("Missing required goal creation fields. Ensure name, targetAmount, deadline, and icon are provided.");
      }

      if (typeof targetAmount !== "number" || targetAmount <= 0) {
        throw new ConvexError("Target amount must be a positive number.");
      }

      // Automatically set the creation date to today in Philippine Time (UTC+8)
      const phtMs = Date.now() + 8 * 60 * 60 * 1000;
      const date = new Date(phtMs).toISOString().split("T")[0];

      const newGoalId = await ctx.runMutation(api.goals.createGoal, {
        name: name as string,
        icon: icon as string,
        targetAmount: targetAmount as number,
        initialDeposit: 0,
        deadline: deadline as string,
        date
      });

      undoToken = {
        actionType: "createGoal",
        recordId: String(newGoalId),
        expectedAmount: targetAmount as number,
        expectedTitle: (name as string).trim(),
        createdAt: Date.now(),
      };

      const successText = `Done! Savings goal "${name}" created with a target of ₱${(targetAmount as number).toLocaleString()}.`;
      successMsg = `${successText}\n\n|||GOAL_PROGRESS|||${JSON.stringify({ goalId: newGoalId })}|||END|||`;
    } else {
      // contributeToGoal
      const { goalId, goalName, amount, date } = args.params;
      if (!goalId || !goalName || !amount || !date) {
        throw new ConvexError("Missing required goal contribution fields");
      }

      if (amount <= 0) {
        throw new ConvexError("Contribution amount must be greater than 0");
      }

      let contribResult: {
        transactionId: string;
        previousSavedAmount: number;
        newSavedAmount: number;
      };
      try {
        contribResult = (await ctx.runMutation(api.goals.contributeToGoal, {
          goalId: goalId as unknown as import('./_generated/dataModel').Id<'goals'>,
          amount,
          date,
        })) as unknown as {
          transactionId: string;
          previousSavedAmount: number;
          newSavedAmount: number;
        };
      } catch (err) {
        const message = err instanceof ConvexError ? (err.data as string) : "Goal not found or invalid.";
        throw new ConvexError(`Could not contribute to "${goalName}": ${message}`);
      }

      undoToken = {
        actionType: "contributeToGoal",
        recordId: String(goalId),
        secondaryRecordId: contribResult ? String(contribResult.transactionId) : undefined,
        expectedAmount: contribResult ? contribResult.newSavedAmount : amount,
        previousSavedAmount: contribResult ? contribResult.previousSavedAmount : undefined,
        createdAt: Date.now(),
      };

      const successText = `Done! ₱${amount.toLocaleString()} contributed to "${goalName}".`;
      successMsg = `${successText}\n\n|||GOAL_PROGRESS|||${JSON.stringify({ goalId })}|||END|||`;
    }

    // User message is already saved by sendMessage. Just save the execution confirmation.
    const messageId = await ctx.runMutation(internal.chat.saveMessage, {
      userId,
      role: "assistant",
      content: successMsg,
    });

    return {
      success: true,
      message: successMsg,
      messageId: String(messageId),
      undoToken,
    };
  },
});

export const UNDO_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export const undoAction = mutation({
  args: {
    actionType: v.union(
      v.literal("addTransaction"),
      v.literal("contributeToGoal"),
      v.literal("setBudgetLimit"),
      v.literal("createGoal")
    ),
    recordId: v.string(),
    secondaryRecordId: v.optional(v.string()),
    expectedAmount: v.optional(v.number()),
    expectedTitle: v.optional(v.string()),
    previousLimit: v.optional(v.number()),
    previousSavedAmount: v.optional(v.number()),
    createdAt: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    if (Date.now() - args.createdAt > UNDO_WINDOW_MS) {
      throw new ConvexError("Undo window has expired.");
    }

    if (args.actionType === "addTransaction") {
      const normalizedTxId = ctx.db.normalizeId("transactions", args.recordId);
      const tx = normalizedTxId ? await ctx.db.get(normalizedTxId) : null;
      if (!tx || tx.userId !== userId) {
        throw new ConvexError("Cannot undo: transaction was already deleted.");
      }
      if (
        (args.expectedAmount !== undefined && tx.amount !== args.expectedAmount) ||
        (args.expectedTitle !== undefined && tx.title !== args.expectedTitle)
      ) {
        throw new ConvexError(
          "Cannot undo: transaction was modified since it was logged."
        );
      }
      await ctx.db.delete(tx._id);
      await logActivity(ctx, {
        userId,
        entityType: "chat",
        action: "undo",
        summary: `Undid AI chat transaction "${tx.title}" (₱${tx.amount.toLocaleString("en-PH")})`,
      });
      return { undone: true };
    }

    if (args.actionType === "createGoal") {
      const normalizedGoalId = ctx.db.normalizeId("goals", args.recordId);
      const goal = normalizedGoalId ? await ctx.db.get(normalizedGoalId) : null;
      if (!goal || goal.userId !== userId) {
        throw new ConvexError("Cannot undo: goal was already deleted.");
      }
      if (
        goal.savedAmount > 0 ||
        (args.expectedAmount !== undefined && goal.targetAmount !== args.expectedAmount) ||
        (args.expectedTitle !== undefined && goal.name !== args.expectedTitle)
      ) {
        throw new ConvexError(
          "Cannot undo: goal was modified or funded since creation."
        );
      }
      await ctx.db.delete(goal._id);
      await logActivity(ctx, {
        userId,
        entityType: "chat",
        action: "undo",
        summary: `Undid AI chat goal creation "${goal.name}"`,
      });
      return { undone: true };
    }

    if (args.actionType === "setBudgetLimit") {
      const normalizedBudgetId = ctx.db.normalizeId("budgets", args.recordId);
      const budget = normalizedBudgetId ? await ctx.db.get(normalizedBudgetId) : null;
      if (!budget || budget.userId !== userId) {
        throw new ConvexError("Cannot undo: budget was already removed.");
      }
      if (
        args.expectedAmount !== undefined &&
        budget.monthlyLimit !== args.expectedAmount
      ) {
        throw new ConvexError(
          "Cannot undo: budget limit was changed since the action."
        );
      }
      if (args.previousLimit !== undefined) {
        await ctx.db.patch(budget._id, { monthlyLimit: args.previousLimit });
      } else {
        await ctx.db.delete(budget._id);
      }
      await logActivity(ctx, {
        userId,
        entityType: "chat",
        action: "undo",
        summary: `Undid AI chat budget limit change for "${budget.category}"`,
      });
      return { undone: true };
    }

    if (args.actionType === "contributeToGoal") {
      const normalizedGoalId = ctx.db.normalizeId("goals", args.recordId);
      const goal = normalizedGoalId ? await ctx.db.get(normalizedGoalId) : null;
      if (!goal || goal.userId !== userId) {
        throw new ConvexError("Cannot undo: goal was deleted.");
      }
      if (
        args.expectedAmount !== undefined &&
        goal.savedAmount !== args.expectedAmount
      ) {
        throw new ConvexError(
          "Cannot undo: goal balance was modified after this contribution."
        );
      }
      if (args.secondaryRecordId) {
        const normalizedTxId = ctx.db.normalizeId("transactions", args.secondaryRecordId);
        const tx = normalizedTxId ? await ctx.db.get(normalizedTxId) : null;
        if (!tx || tx.userId !== userId) {
          throw new ConvexError(
            "Cannot undo: contribution transaction was already removed."
          );
        }
        await ctx.db.delete(tx._id);
      }
      const restoredSaved = args.previousSavedAmount ?? 0;
      const isNowCompleted = restoredSaved >= goal.targetAmount;
      await ctx.db.patch(goal._id, {
        savedAmount: restoredSaved,
        isCompleted: isNowCompleted,
        completedAt: isNowCompleted ? goal.completedAt : undefined,
      });
      await logActivity(ctx, {
        userId,
        entityType: "chat",
        action: "undo",
        summary: `Undid AI chat contribution to goal "${goal.name}"`,
      });
      return { undone: true };
    }

    return { undone: false };
  },
});

// ---------------------------------------------------------------------------
// Internal mutation — cron: delete messages older than 3 days
// ---------------------------------------------------------------------------
export const clearOldMessages = internalMutation({
  args: {},
  handler: async (ctx) => {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const threshold = threeDaysAgo.toISOString();

    // Use index range constraint — no full table scan
    const oldMessages = await ctx.db
      .query("chatMessages")
      .withIndex("by_created_at", (q) => q.lt("createdAt", threshold))
      .collect();

    for (const msg of oldMessages) {
      await ctx.db.delete(msg._id);
    }
  },
});

/**
 * Allows the user to clear their current AI conversation history when starting a fresh topic.
 */
export const clearChatHistory = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const msgs = await ctx.db
      .query("chatMessages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const m of msgs) {
      await ctx.db.delete(m._id);
    }
    return { clearedCount: msgs.length };
  },
});

export const getBudgetRecord = internalQuery({
  args: { userId: v.id("users"), category: v.string(), month: v.string() },
  handler: async (ctx, args) => {
    const monthBudgets = await ctx.db
      .query("budgets")
      .withIndex("by_user_and_month", (q) =>
        q.eq("userId", args.userId).eq("month", args.month)
      )
      .collect();
    const targetLower = args.category.trim().toLowerCase();
    return (
      monthBudgets.find((b) => b.category.toLowerCase() === targetLower) ?? null
    );
  },
});
