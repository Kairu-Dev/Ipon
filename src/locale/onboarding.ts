// src/locale/onboarding.ts
// Centralized strings for the 3-step new-user onboarding sheet.

export const ONBOARDING_STRINGS = {
  STEP_Indicator: "Step {current} of 3",
  BTN_SKIP: "Skip setup",
  BTN_NEXT: "Continue",
  BTN_BACK: "Back",
  BTN_FINISH: "Go to Dashboard",

  // Step 1
  STEP1_TITLE: "Welcome to Ipon!",
  STEP1_SUBTITLE: "Let's tailor your payday cycle and primary wallet in 30 seconds.",
  LABEL_PAYDAY_CYCLE: "Payday / Allowance Cycle",
  LABEL_DEFAULT_WALLET: "Primary Payment Method",
  PAYDAY_OPTIONS: [
    { value: "1st & 15th", label: "15th & 30th (Bimonthly)" },
    { value: "Monthly", label: "Monthly" },
    { value: "Weekly", label: "Weekly Allowance" },
  ],
  WALLET_OPTIONS: ["GCash", "Cash", "Maya", "Debit Card", "Bank Transfer"],

  // Step 2
  STEP2_TITLE: "Set a Quick Starter Target",
  STEP2_SUBTITLE: "Optional: set a Food & Dining monthly limit or a quick savings goal now.",
  LABEL_STARTER_BUDGET: "Monthly Food & Dining Limit (₱)",
  PLACEHOLDER_STARTER_BUDGET: "e.g. 5000 (leave blank to skip)",
  LABEL_STARTER_GOAL_NAME: "First Savings Goal Name",
  PLACEHOLDER_STARTER_GOAL_NAME: "e.g. Emergency Fund",
  LABEL_STARTER_GOAL_AMOUNT: "Target Amount (₱)",
  PLACEHOLDER_STARTER_GOAL_AMOUNT: "e.g. 10000",

  // Step 3
  STEP3_TITLE: "You're All Set!",
  STEP3_SUBTITLE: "Three quick anchors to keep your finances stress-free:",
  ORIENTATION_ITEMS: [
    {
      title: "Safe-to-Spend Today",
      desc: "Check your dashboard card first—it shows what you can comfortably spend today.",
    },
    {
      title: "Fast Logging & Custom Categories",
      desc: "Tap + anytime to log expenses or add custom categories and e-wallets inline.",
    },
    {
      title: "Goals & Activity History",
      desc: "Track savings milestones and review every account change in Settings.",
    },
  ],
} as const;
