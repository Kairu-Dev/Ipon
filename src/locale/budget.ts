// src/locale/budget.ts
// Static strings for the budget feature.
// Centralised here for future i18n readiness.

export const BUDGET_STRINGS = {
  // Page header
  PAGE_TITLE: "Budget Setup",
  PAGE_SUBTITLE: "Limits save automatically as you edit.",
  BTN_BROWSE_PRESETS: "Browse Presets",
  ACTIVE_PRESET_LABEL: "Active plan",
  BTN_COPY_LAST_MONTH: "Copy last month",
  BTN_COPYING_LAST_MONTH: "Copying…",

  // Summary card
  SUMMARY_TITLE: "Total Remaining",
  SUMMARY_SPENT_LABEL: "Spent / Budgeted",
  SUMMARY_USED: "Used",
  SUMMARY_LEFT: "Left",

  // Income allocated card
  INCOME_TITLE: "Income Allocated",
  INCOME_ALLOCATED: "Allocated",
  INCOME_UNALLOCATED_SUFFIX: "unallocated funds",
  INCOME_ON_TRACK: "On Track",
  INCOME_OVER_ALLOCATED: "Over Allocated",
  INCOME_BASIS_PLANNED: "Based on Planned Net Income",
  INCOME_BASIS_LOGGED: "Based on Logged Income",
  INCOME_SET_PLANNED_HINT: "Set planned net income in Settings",

  // Category rows & groups
  CATEGORIES_HEADING: "Budgeted Categories",
  COL_CATEGORY: "Category",
  COL_BUDGETED: "Budgeted",
  COL_ACTUAL: "Actual",
  COL_REMAINING: "Remaining",
  COL_PROGRESS: "Progress",
  REORDER_HINT: "Drag rows or use arrows to reorder categories",
  SUMMARY_MONTHLY_INCOME: "Monthly Income",
  SUMMARY_TOTAL_BUDGETED: "Total Budgeted",
  SUMMARY_TOTAL_SPENT: "Total Spent",
  SUMMARY_LEFT_TO_BUDGET: "Left to Budget",
  UNBUDGETED_GROUP_LABEL: "No limit set ({count})",
  BTN_ADD_CATEGORY: "Add Category",
  LABEL_SPENT: "Spent",
  CURRENCY_SYMBOL: "₱",
  INPUT_PLACEHOLDER: "Set Limit",

  // Add category modal
  ADD_MODAL_TITLE: "Add Custom Category",
  ADD_MODAL_ICON_LABEL: "Choose an Icon",
  ADD_MODAL_NAME_LABEL: "Category Name",
  ADD_MODAL_NAME_PLACEHOLDER: "e.g. Entertainment",
  ADD_MODAL_DESCRIPTION_LABEL: "Category Description",
  ADD_MODAL_DESCRIPTION_PLACEHOLDER: "e.g. Movies, concerts, and hobbies",
  ADD_MODAL_LIMIT_LABEL: "Monthly Limit",
  ADD_MODAL_LIMIT_PLACEHOLDER: "0",
  ADD_MODAL_BTN_ADD: "Add Category",
  ADD_MODAL_BTN_CANCEL: "Cancel",

  // Validation & Toasts
  ERROR_BUDGET_ZERO: "Budget must be greater than ₱0",
  ERROR_BUDGET_INVALID: "Enter a valid amount greater than ₱0",
  ERROR_CATEGORY_REQUIRED: "Category name is required",
  ERROR_DUPLICATE_CATEGORY: "This category already exists",
  TOAST_REMOVED: "Removed {category} budget.",
  TOAST_SAVED: "Saved {category} limit.",
  TOAST_COPIED: "Copied {count} budget(s) from last month.",
  TOAST_NO_PREVIOUS_BUDGETS: "No budgets found in last month to copy.",
  BTN_UNDO: "Undo",
  BTN_DISMISS: "Dismiss",

  // Loading / empty
  LOADING: "Loading budgets…",
  NO_BUDGETS: "No budgets set for this month.",
  NO_BUDGETS_HINT: "Set a limit from the unbudgeted categories below, or copy last month's limits.",
} as const;
