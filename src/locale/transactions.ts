// src/locale/transactions.ts
// Centralized location for all transaction-related strings (i18n ready)

export const TRANSACTIONS_STRINGS = {
  // Modal Headings
  MODAL_TITLE: "Add Transaction",

  // Tabs / Types
  TYPE_INCOME: "Income",
  TYPE_EXPENSE: "Expense",

  // Labels
  LABEL_AMOUNT: "Amount",
  LABEL_TITLE: "Title",
  LABEL_CATEGORY: "Category",
  LABEL_PAYMENT_METHOD: "Payment Method",
  LABEL_DATE: "Date",
  LABEL_NOTE: "Note (Optional)",

  // Placeholders
  PLACEHOLDER_AMOUNT: "0",
  PLACEHOLDER_TITLE_EXPENSE: "e.g. Jollibee Lunch",
  PLACEHOLDER_TITLE_INCOME: "e.g. Freelance project",
  PLACEHOLDER_NOTE: "e.g. Lunch with coworkers",
  PLACEHOLDER_SELECT: "Select...",

  // Inline creation
  BTN_NEW_CATEGORY: "New Category",
  BTN_NEW_PAYMENT_METHOD: "+ Add payment method",
  INLINE_CATEGORY_NAME_PLACEHOLDER: "Category name (e.g. Pet Care)",
  INLINE_PAYMENT_NAME_PLACEHOLDER: "Method name (e.g. SeaBank)",
  INLINE_BTN_ADD: "Add",
  INLINE_BTN_CANCEL: "Cancel",

  // Buttons
  BTN_SAVE: "Save Entry",
  BTN_SAVING: "Saving...",

  // AI Suggestion
  AI_SUGGESTION_LABEL: "AI Suggestion:",
  AI_SUGGESTION_ACTION: "Fill",

  // Currency
  CURRENCY_SYMBOL: "₱",
} as const;
