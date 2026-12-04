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
  SUMMARY_AVG_DAILY_SPEND: "Avg Daily Spend",
  SUMMARY_PERIOD_DAYS: "Across {days} day(s) in period",
  SUMMARY_SAVINGS_RATE: "Savings Rate",
  SUMMARY_NET_SURPLUS_RATE: "Net Surplus Rate: {rate}%",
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
  TAB_AUDIT_LEAKS: "Audit & Leaks",
  TAB_GOALS: "Goals",

  // Financial Health Score & Vital Signs
  HEALTH_SCORE_TITLE: "Ipon Financial Health Score",
  HEALTH_SCORE_SUBTITLE: "Composite score across your savings, runway, budgets, and debt load.",
  HEALTH_SCORE_RENT_FAIR: "Rent-fair scoring: optional debt pillar is redistributed when unconfigured.",
  VITALS_SAVINGS_RATE: "Savings Rate",
  VITALS_SAVINGS_TARGET: "Target: {target}%+",
  VITALS_RUNWAY: "Emergency Runway",
  VITALS_RUNWAY_VALUE: "{months} mo",
  VITALS_RUNWAY_TARGET: "Target: {target} mo",
  VITALS_RUNWAY_EMPTY: "Log essential expenses to calculate runway",
  VITALS_ADHERENCE: "Budget Adherence",
  VITALS_ADHERENCE_SUB: "{within} of {total} budgets within limit",
  VITALS_ADHERENCE_EMPTY: "Set category budgets to track adherence",
  VITALS_DTI: "Debt-to-Income (DTI)",
  VITALS_DTI_EMPTY: "Optional — configure in Settings",
  VITALS_TAP_HINT: "Tap for formula",

  // Plan vs. Actual
  PLAN_VS_ACTUAL_TITLE: "Plan vs. Actual Split",
  PLAN_VS_ACTUAL_BASELINE_NOTE: "Using default Balanced 50/30/20 baseline (no active preset).",
  PLAN_VS_ACTUAL_PRESET_NOTE: "Comparing against active preset: {preset}",
  PLAN_VS_ACTUAL_TARGET: "Target {pct}%",
  PLAN_VS_ACTUAL_ACTUAL: "Actual {pct}%",

  // Audit & Leaks Tab
  FORECAST_TITLE: "Month-End Pace Forecast",
  FORECAST_SUBTITLE: "Day {elapsed} of {total} · Projected spend ₱{projected}",
  FORECAST_OVERAGE_LABEL: "Projected to exceed by ₱{amount}",
  FORECAST_ON_PACE: "All budgeted categories are on pace to finish within limits.",
  SAHOD_SPLIT_TITLE: "Sahod Cycle Split (1st–15th vs. 16th–End)",
  SAHOD_FIRST_HALF: "1st – 15th Cutoff",
  SAHOD_SECOND_HALF: "16th – End Cutoff",
  LEAKS_TITLE: "90-Day Leak & Subscription Detector",
  LEAKS_SUBTITLE: "Estimated monthly leak: ₱{amount}",
  LEAKS_SUBSCRIPTIONS: "Suspected Recurring Subscriptions",
  LEAKS_SMALL_PURCHASES: "Small Discretionary Purchases (<= ₱300)",
  LEAKS_FEES: "Transfer & ATM Fees",
  LEAKS_EMPTY: "No recurring subscriptions or fee leaks detected in the last 90 days.",
  AUDIT_WIZARD_TITLE: "Guided Financial Audit",
  AUDIT_WIZARD_SUBTITLE: "5-step check-in to spot leaks and pick up to 3 fixes for the next 30 days.",
  AUDIT_BTN_START: "Start 5-Step Audit",
  AUDIT_BTN_BACK: "Back",
  AUDIT_BTN_NEXT: "Next",
  AUDIT_BTN_SAVE: "Save Audit Check-in",
  AUDIT_LATEST_BANNER: "Last audit: {date} · Health Score {score}/100",
  AUDIT_FIXES_LABEL: "Select 1 to 3 focus fixes for the next 30 days",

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
