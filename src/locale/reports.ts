// src/locale/reports.ts
// Centralized user-facing strings for Reports & Analytics (Phase 6)

export const REPORTS_STRINGS = {
  PAGE_TITLE: "Reports & Analytics",
  PAGE_SUBTITLE: "Clear takeaways on your cash flow, spending pace, and goals.",
  BTN_EXPORT_CSV: "Export CSV",

  // Period selector chips
  PERIOD_THIS_MONTH: "This Month",
  PERIOD_LAST_MONTH: "Last Month",
  PERIOD_3M: "3M",
  PERIOD_6M: "6M",
  PERIOD_YEAR: "Year",

  // Hero Summary Card
  SUMMARY_SAFE_TO_SPEND: "Safe to Spend / Day",
  SUMMARY_DAYS_LEFT: "{days} day(s) left in cycle",
  SUMMARY_SAVINGS_RATE: "Savings Rate",
  SUMMARY_NET_PERIOD: "Net for Period",
  SUMMARY_INCOME: "Income",
  SUMMARY_SPENDING: "Spending",
  SUMMARY_SAVED: "Saved to Goals",

  // Insights strip
  INSIGHTS_HEADING: "Period Highlights",
  INSIGHTS_EMPTY_TITLE: "Keep logging to unlock highlights",
  INSIGHTS_EMPTY_DESC:
    "Add at least 3 transactions in this period to see automatic trend and budget insights.",

  // Tabs
  TAB_SPENDING: "Spending",
  TAB_TRENDS: "Trends",
  TAB_GOALS: "Goals",

  // Spending Tab
  SECTION_BY_CATEGORY: "Spending by Category",
  SECTION_BY_CATEGORY_SUB: "Tap a category to inspect its transactions for this period.",
  SECTION_BUDGET_VS_ACTUAL: "Budget vs Actual",
  BADGE_OVER_BUDGET: "OVER BUDGET",
  BADGE_NEAR_LIMIT: "NEAR LIMIT",
  BADGE_ON_TRACK: "ON TRACK",
  EMPTY_CATEGORIES: "No discretionary expenses recorded in this period.",
  EMPTY_BUDGETS: "No monthly budget limits set for this period.",
  DRILLDOWN_TITLE: "{category} Transactions",
  BTN_CLOSE_DRILLDOWN: "Close",

  // Trends Tab
  SECTION_CASH_FLOW: "Income vs Spending Over Time",
  SECTION_WEEKDAY: "Spending by Weekday",
  SECTION_PAYMENT_METHODS: "Payment Method Split",
  SECTION_TOP_MERCHANTS: "Top Merchants",
  EMPTY_TRENDS: "No transactions available to plot trends for this period.",

  // Goals Tab
  SECTION_GOAL_PACE: "Savings Goal Pace",
  GOAL_PACE_NEEDED: "Need ₱{amount}/mo to hit {deadline}",
  GOAL_COMPLETED_LABEL: "Completed",
  EMPTY_GOALS: "No active savings goals yet.",
} as const;
