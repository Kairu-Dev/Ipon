// src/locale/onboarding.ts
// Centralized strings for the 6-step full-page /onboarding v2 journey.

export const ONBOARDING_STRINGS = {
  STEP_INDICATOR: "Step {current} of {total}",
  WIZARD_TITLE: "Set up your Ipon plan",
  BTN_SKIP: "Skip setup",
  BTN_BACK: "Back",
  BTN_NEXT: "Continue",
  BTN_CONFIRM: "Confirm & Apply My Plan",
  BTN_CONFIRMING: "Applying your plan…",
  BTN_SKIPPING: "Skipping…",
  BTN_RETRY: "Retry",
  BTN_GO_DASHBOARD: "Go to Dashboard",
  BTN_IMPORT_STATEMENT: "Import a Statement",
  LOADING_SETUP: "Loading your setup…",
  ERR_LOAD_TITLE: "Couldn't load your setup",
  ERR_LOAD_DESC: "Please check your connection and try again.",
  TOAST_PLAN_SAVED: "Your Ipon plan is saved and ready!",

  STEP_LABELS: [
    "Wallets",
    "Income",
    "Priorities",
    "Your Plan",
    "Categories & Goal",
    "Review",
  ] as const,

  // Step 1: Welcome & Wallets
  STEP1_TITLE: "Welcome to Ipon",
  STEP1_SUBTITLE:
    "Takes ~2 minutes. Nothing is saved until you confirm, and you can change anything later.",
  LABEL_PRIMARY_WALLET: "Primary Payment Method",
  WALLET_OPTIONS: ["GCash", "Cash", "Maya", "Debit Card", "Bank Transfer"] as const,
  LABEL_OPENING_BALANCES: "Starting Wallet Balances (Optional)",
  HINT_OPENING_BALANCES:
    "Enter what each wallet currently holds so your running balances start accurately without inflating monthly income.",
  PLACEHOLDER_OPENING_BALANCE: "0.00 (leave blank to skip)",

  // Step 2: Income & Payday
  STEP2_TITLE: "How do you get paid?",
  STEP2_SUBTITLE:
    "Your monthly net take-home pay powers your budget limits and Safe-to-Spend.",
  LABEL_INCOME_TYPE: "Income Type",
  INCOME_TYPE_OPTIONS: [
    { value: "salaried", label: "Salaried", desc: "Fixed pay every 15th/30th or month" },
    { value: "freelance", label: "Freelance / Raket", desc: "Variable projects or clients" },
    { value: "student", label: "Student / Allowance", desc: "Weekly or monthly allowance" },
    { value: "business", label: "Business / Sideline", desc: "Self-employed or shop income" },
  ] as const,
  LABEL_PAYDAY_CYCLE: "Payday / Allowance Cycle",
  PAYDAY_OPTIONS: [
    { value: "1st & 15th", label: "15th & 30th (Bimonthly)" },
    { value: "Monthly", label: "Monthly" },
    { value: "Weekly", label: "Weekly Allowance" },
  ] as const,
  LABEL_NET_INCOME: "Monthly Take-Home Pay (₱)",
  HINT_NET_INCOME:
    "Use take-home pay after SSS, PhilHealth, Pag-IBIG, and taxes.",
  PLACEHOLDER_NET_INCOME: "e.g. 28000",
  ERR_NET_INCOME_REQUIRED: "Please enter a positive monthly amount to continue.",
  LABEL_MONTHLY_DEBT: "Monthly Debt Payments (Optional, ₱)",
  PLACEHOLDER_MONTHLY_DEBT: "e.g. 3500 (leave blank if none)",
  INCOME_TYPE_COPY: {
    salaried: {
      subtitle: "Your monthly take-home pay powers your budget limits and Safe-to-Spend.",
      cycleLabel: "Payday Cycle",
      defaultCycle: "1st & 15th",
      netLabel: "Monthly Take-Home Pay (₱)",
      netHint: "Use take-home pay after SSS, PhilHealth, Pag-IBIG, and taxes.",
      netPlaceholder: "e.g. 28000",
      debtLabel: "Monthly Debt Minimums (Optional, ₱)",
      debtPlaceholder: "e.g. 3500 (leave blank if none)",
      summaryIncomeLabel: "Monthly Take-Home Pay",
      showPhHelper: true,
    },
    freelance: {
      subtitle: "Use a conservative monthly average so your budget stays safe on slower months.",
      cycleLabel: "Typical Payout Schedule",
      defaultCycle: "Monthly",
      netLabel: "Average Monthly Income (₱)",
      netHint: "Estimate what you reliably keep each month after client fees or taxes.",
      netPlaceholder: "e.g. 25000",
      debtLabel: "Monthly Debt Payments (Optional, ₱)",
      debtPlaceholder: "e.g. 2500 (leave blank if none)",
      summaryIncomeLabel: "Average Monthly Income",
      showPhHelper: true,
    },
    student: {
      subtitle: "Your monthly allowance sets realistic spending limits and daily Safe-to-Spend.",
      cycleLabel: "Allowance Schedule",
      defaultCycle: "Weekly",
      netLabel: "Monthly Allowance / Budget (₱)",
      netHint: "Tip: If you get a weekly allowance (e.g. ₱2,000/week), multiply by 4 (₱8,000).",
      netPlaceholder: "e.g. 8000",
      debtLabel: "Monthly Installments / Utang (Optional, ₱)",
      debtPlaceholder: "Leave blank if none",
      summaryIncomeLabel: "Monthly Allowance / Budget",
      showPhHelper: false,
    },
    business: {
      subtitle: "Enter what you pay yourself monthly so personal spending stays separate from business funds.",
      cycleLabel: "Payout Schedule",
      defaultCycle: "Monthly",
      netLabel: "Monthly Personal Take-Home (₱)",
      netHint: "Use the personal budget you draw from your business each month.",
      netPlaceholder: "e.g. 30000",
      debtLabel: "Personal Monthly Debt Payments (Optional, ₱)",
      debtPlaceholder: "e.g. 4000 (leave blank if none)",
      summaryIncomeLabel: "Monthly Personal Take-Home",
      showPhHelper: true,
    },
  } as const,

  // PH Gross-to-Net Helper
  TOGGLE_PH_HELPER: "Calculate from Gross Salary (PH SSS / PhilHealth / Pag-IBIG)",
  LABEL_GROSS_SALARY: "Monthly Gross Salary (₱)",
  PLACEHOLDER_GROSS_SALARY: "e.g. 32000",
  LABEL_WITHHOLDING_TAX: "Optional Monthly Withholding Tax (₱)",
  PLACEHOLDER_WITHHOLDING_TAX: "0",
  LABEL_ESTIMATED_NET: "Estimated Net Take-Home",
  BTN_USE_ESTIMATED_NET: "Use this Net Pay",
  PH_HELPER_DISCLAIMER:
    "Estimate only (SSS 5% MSC ₱5k–₱35k, PhilHealth 2.5% ₱10k–₱100k, Pag-IBIG 2% up to ₱200). Verify against your payslip.",

  // Step 3: Priority Quiz
  STEP3_TITLE: "What matters most right now?",
  STEP3_SUBTITLE:
    "Answer a few quick signals so we can recommend a budgeting method that fits.",
  LABEL_PRIMARY_FOCUS: "Top financial priority",
  PRIORITY_FOCUS_OPTIONS: [
    { value: "emergency", label: "Build an emergency fund", desc: "Create a 1–3 month safety buffer first" },
    { value: "debt", label: "Pay off high-interest debt", desc: "Clear credit cards, loans, or utang" },
    { value: "save_goal", label: "Save for a specific goal", desc: "Travel, gadget, tuition, or big purchase" },
    { value: "control", label: "Stop overspending", desc: "Tighter caps on wants and impulse buys" },
    { value: "track", label: "Just track my cash flow", desc: "Keep things simple with minimal rules" },
  ] as const,
  LABEL_QUIZ_SIGNALS: "Which of these apply to you? (Optional)",
  QUIZ_SIGNALS: [
    { key: "wantsStrictReset", label: "I want a strict reset on non-essentials (no-taquitos mode)" },
    { key: "highEssentialCosts", label: "Rent, utilities, or commute take more than 50% of my pay" },
    { key: "supportsFamily", label: "I regularly send padala or support family" },
    { key: "dislikesTracking", label: "I hate tracking every small purchase" },
  ] as const,

  // Step 4: Pick & Customize Plan
  STEP4_TITLE: "Pick & customize your plan",
  STEP4_SUBTITLE:
    "We highlighted a recommended starter plan. Switch anytime or adjust the sliders.",
  BADGE_RECOMMENDED: "Recommended for you",
  LABEL_OTHER_PLANS: "Other Starter Plans",
  LABEL_CUSTOMIZE_BUCKETS: "Customize Bucket Percentages",
  LABEL_PCT_TOTAL: "Total Allocation",
  ERR_PCT_NOT_100: "Bucket percentages must total 100% ({diff} remaining).",
  LABEL_LIVE_PREVIEW: "Monthly Preview on ₱{income}",

  // Step 5: Categories & Safety Goal
  STEP5_TITLE: "Map categories & safety goal",
  STEP5_SUBTITLE:
    "Confirm how your expense categories map to Need, Want, or Save, and set a starter safety buffer.",
  LABEL_SUGGESTED_PH_CATS: "Quick-Add Common PH Categories",
  SUGGESTED_PH_CATEGORIES: [
    { name: "Padala / Family Support", icon: "heart", bucket: "give" as const },
    { name: "Tuition & School", icon: "graduation-cap", bucket: "need" as const },
    { name: "Subscriptions", icon: "repeat", bucket: "want" as const },
    { name: "Mobile Load & Data", icon: "smartphone", bucket: "need" as const },
  ],
  LABEL_CATEGORY_BUCKETS: "Expense Category Buckets",
  BUCKET_OPTIONS: [
    { value: "need", label: "Need" },
    { value: "want", label: "Want" },
    { value: "save", label: "Save" },
    { value: "debt", label: "Debt" },
    { value: "sinking", label: "Sinking" },
    { value: "give", label: "Give" },
  ] as const,
  LABEL_EMERGENCY_GOAL: "Starter Emergency Fund Goal",
  HINT_EMERGENCY_GOAL:
    "Prefilled from your monthly Needs allocation so you start with an achievable safety cushion.",
  LABEL_CREATE_EF_GOAL: "Create starter Emergency Fund goal",
  LABEL_EXISTING_EF_NOTE: "You already have an Emergency goal—keep it or add another.",
  EF_MONTH_OPTIONS: [1, 3, 6] as const,
  DEFAULT_EF_NAME: "Emergency Fund",

  // Step 6: Review & Completion
  STEP6_TITLE: "Review your plan",
  STEP6_SUBTITLE:
    "Nothing has been saved yet. Confirm below to apply your wallets, preset, categories, and goal.",
  LABEL_SUMMARY_INCOME: "Monthly Net Income",
  LABEL_SUMMARY_WALLETS: "Primary Wallet & Opening Balances",
  LABEL_SUMMARY_PLAN: "Budget Plan",
  LABEL_SUMMARY_GOAL: "Starter Safety Goal",
  LABEL_SUMMARY_NONE: "None",

  DONE_TITLE: "Your Ipon plan is ready!",
  DONE_SUBTITLE: "Here is your quick first-week checklist:",
  FIRST_WEEK_CHECKLIST: [
    {
      title: "Check Safe-to-Spend first",
      desc: "Your dashboard shows what you can comfortably spend today after your plan's targets.",
    },
    {
      title: "Log your next 3 expenses",
      desc: "Tap + anytime to build your baseline—or import a GCash/bank statement.",
    },
    {
      title: "Review or switch presets anytime",
      desc: "Visit Budget → Presets to tweak percentages or explore community templates.",
    },
  ] as const,
} as const;
