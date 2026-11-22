// src/locale/transactions.ts
// Centralized location for all transaction-related strings (i18n ready)

export const TRANSACTIONS_STRINGS = {
  // Modal Headings
  MODAL_TITLE: "Add Transaction",
  MODAL_TITLE_EDIT: "Edit Transaction",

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
  BTN_SAVE_EDIT: "Save Changes",
  BTN_SAVING: "Saving...",

  // AI Suggestion
  AI_SUGGESTION_LABEL: "AI Suggestion:",
  AI_SUGGESTION_ACTION: "Fill",

  // Currency & Foreign Currency Converter
  CURRENCY_SYMBOL: "₱",
  BTN_CONVERT_CURRENCY: "Convert from foreign currency",
  BTN_HIDE_CONVERTER: "Hide currency converter",
  LABEL_FOREIGN_AMOUNT: "Foreign Amount",
  LABEL_FOREIGN_CURRENCY: "Currency",
  CONVERTER_RATE_INFO: "Rate: 1 {code} = ₱{rate} ({date})",
  CONVERTER_OFFLINE_MSG: "Exchange rates unavailable right now. Enter the peso amount directly above or type a custom rate below.",
  LABEL_CUSTOM_RATE: "Rate (₱ per 1 {code})",
  BTN_APPLY_CONVERSION: "Use ₱{amount}",

  // Row Actions & Goal Protection
  BTN_EDIT_TX: "Edit {title}",
  BTN_DELETE_TX: "Delete {title}",
  GOAL_LINKED_BADGE: "Managed in Goals",
  TOAST_DELETED_TX: "Deleted \"{title}\".",
  BTN_UNDO: "Undo",
  BTN_DISMISS: "Dismiss",

  // List Search, Filters & Sort
  SEARCH_PLACEHOLDER: "Search title or note...",
  BTN_FILTERS_TOGGLE: "Filters",
  LABEL_START_DATE: "From",
  LABEL_END_DATE: "To",
  LABEL_SORT_BY: "Sort by",
  SORT_DATE_DESC: "Newest first",
  SORT_DATE_ASC: "Oldest first",
  SORT_AMOUNT_DESC: "Highest amount",
  SORT_AMOUNT_ASC: "Lowest amount",
  ALL_PAYMENT_METHODS: "All Wallets",
  BTN_CLEAR_FILTERS: "Clear filters",
} as const;
