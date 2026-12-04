export const FORMULA_DRAWER_STRINGS = {
  TRIGGER_LABEL: "How is this calculated?",
  DRAWER_TITLE: "How Ipon Calculates Your Numbers",
  DRAWER_SUBTITLE:
    "Every metric uses your live ledger values. Transfers, opening balances, and reconciliations update wallet balances without inflating income or spending.",
  BTN_CLOSE: "Close",
  SECTION_REMAINING: "Remaining Balance",
  FORMULA_REMAINING: "Earned Monthly Income − Discretionary Expenses − Net Goal Savings",
  SECTION_SAFE_TO_SPEND: "Safe to Spend / Day",
  FORMULA_SAFE_TO_SPEND:
    "max(0, Remaining Balance) ÷ Days Left in Payday Cycle (current cycle only)",
  SECTION_SAVINGS_RATE: "Savings Rate vs. Net Surplus Rate",
  FORMULA_SAVINGS_RATE:
    "Savings Rate = Net Goal Savings ÷ Earned Income · Net Surplus Rate = (Earned Income − Expenses) ÷ Earned Income",
  SECTION_ALLOCATION: "Budget Allocation %",
  FORMULA_ALLOCATION:
    "Total Budgeted Limits ÷ Planned Monthly Net Income (falls back to Logged Income if unset)",
  SECTION_WALLETS: "Wallet Running Balance",
  FORMULA_WALLETS:
    "Opening Balance + All Wallet Inflows − All Wallet Outflows (including transfers & goal deposits)",
  SECTION_HEALTH_SCORE: "Ipon Financial Health Score (0–100)",
  FORMULA_HEALTH_SCORE:
    "Weighted average of Savings Rate (30), Emergency Runway (30), Budget Adherence (25), and optional DTI (15). Unconfigured optional pillars redistribute weights proportionally.",
  SECTION_RUNWAY: "Emergency Fund Runway",
  FORMULA_RUNWAY:
    "(Sum of positive Wallet Running Balances + Savings Goal Balances) ÷ Monthly Essential Spend",
  SECTION_ADHERENCE: "Budget Adherence %",
  FORMULA_ADHERENCE:
    "(Number of Budgeted Categories Not Exceeded ÷ Total Budgeted Categories) × 100",
  SECTION_DTI: "Debt-to-Income Ratio (DTI)",
  FORMULA_DTI:
    "(Monthly Debt Payments ÷ Gross Monthly Income or Planned Net Income) × 100",
  SECTION_PLAN_VS_ACTUAL: "Plan vs. Actual Bucket Split",
  FORMULA_PLAN_VS_ACTUAL:
    "Categorized Expenses + Net Goal Savings compared against Active Preset % (or 50/30/20 baseline)",
} as const;
