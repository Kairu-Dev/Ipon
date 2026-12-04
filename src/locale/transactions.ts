// src/locale/transactions.ts
// Centralized location for all transaction-related strings (i18n ready)

export const TRANSACTIONS_STRINGS = {
  // Modal Headings
  MODAL_TITLE: "Add Transaction",
  MODAL_TITLE_EDIT: "Edit Transaction",

  // Tabs / Types
  TYPE_INCOME: "Income",
  TYPE_EXPENSE: "Expense",
  TYPE_TRANSFER: "Transfer",
  LABEL_FROM_WALLET: "From Wallet",
  LABEL_TO_WALLET: "To Wallet",
  ERROR_SAME_WALLET: "Source and destination wallets must be different.",
  BTN_SAVE_TRANSFER: "Record Transfer",
  BADGE_TRANSFER: "Transfer",
  BADGE_OPENING_BALANCE: "Opening Balance",
  BADGE_RECONCILIATION: "Reconciliation",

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
  ARIA_SELECT_TX: "Select {title}",
  GOAL_LINKED_BADGE: "Managed in Goals",
  TOAST_DELETED_TX: "Deleted \"{title}\".",
  TOAST_BULK_DELETED_TX: "Deleted {count} transactions.",
  BTN_UNDO: "Undo",
  BTN_DISMISS: "Dismiss",
  BTN_SELECT_ALL_TX: "Select All ({count})",
  BTN_CLEAR_SELECTION_TX: "Clear Selection",
  BTN_BULK_DELETE_TX: "Delete Selected ({count})",
  LabelSelectedCount: "{count} selected",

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
  COL_TRANSACTION: "Transaction",
  COL_CATEGORY: "Category",
  COL_WALLET: "Wallet",
  COL_AMOUNT: "Amount",
  SCROLL_LOADING_MORE: "Loading more transactions...",
  SCROLL_END_OF_LIST: "All transactions loaded",

  // Smart Statement Rules & Raw Line Inspector
  TAB_REVIEW_ROWS: "Review Rows",
  TAB_INSPECT_LINES: "Inspect Raw Lines & Rules",
  BTN_OPEN_RULE_STUDIO: "Open Rule Studio",
  STUDIO_TITLE: "Statement Rule Studio",
  STUDIO_SUBTITLE:
    "See your statement exactly as it is, click a line the importer missed, and teach it what each part means. No regex needed.",
  STUDIO_BACK_TO_REVIEW: "Back to import review",
  STUDIO_DONE: "Done, back to review",
  STUDIO_STEP_1_TITLE: "Pick a line",
  STUDIO_STEP_1_DESC: "Click any dashed line on the document.",
  STUDIO_STEP_2_TITLE: "Adjust the blocks",
  STUDIO_STEP_2_DESC: "Change what each colored block means.",
  STUDIO_STEP_3_TITLE: "Capture",
  STUDIO_STEP_3_DESC: "Every similar line joins your import.",
  STUDIO_CAPTURED_NOTICE: "Captured {count} row(s). Those lines turned green.",
  STUDIO_LEGEND_IMPORTED: "Imported",
  STUDIO_LEGEND_RULE: "Rule match",
  STUDIO_LEGEND_UNRECORDED: "Not imported",
  STUDIO_LEGEND_SELECTED: "Selected",
  STUDIO_NO_SESSION_TITLE: "No import in progress",
  STUDIO_NO_SESSION_DESC:
    "Import a statement from Log Transaction first, then open the Rule Studio from the review screen.",
  STUDIO_NO_SESSION_CTA: "Go to Transactions",
  STUDIO_TEXT_FALLBACK_NOTE:
    "The visual preview is available for PDF statements. Showing the extracted text lines instead.",
  STUDIO_ROWS_SO_FAR: "{count} rows ready to import",
  STUDIO_ZOOM_IN: "Zoom in",
  STUDIO_ZOOM_OUT: "Zoom out",
  STUDIO_ZOOM_RESET: "Fit to width",
  STUDIO_ZOOM_HINT: "Ctrl + scroll to zoom",
  STUDIO_ALL_IMPORTED_TITLE: "Nothing was missed",
  STUDIO_ALL_IMPORTED_DESC:
    "Every transaction line on this statement was already imported. Click any green line to see how it was read, or any gray line to build a rule from it.",
  STUDIO_IMPORTED_DETAIL_TITLE: "Imported as row #{row}",
  STUDIO_IMPORTED_DETAIL_HINT:
    "This line is already in your import. To change it, edit the row in the review list. To capture something else, click a dashed or gray line.",
  STUDIO_IMPORTED_DETAIL_CLOSE: "Close details",
  STUDIO_DOC_PREVIEW_HEADING: "Document & Live Overlay Preview",
  STUDIO_BUILDER_HEADING: "Visual Rule Builder",
  STUDIO_LIVE_MATCHES_HEADING: "Live Captured Transactions ({count})",
  STUDIO_EMPTY_SELECTION_PROMPT:
    "Click a dashed line on the document to start building a rule.",
  STUDIO_CLICK_WORD_HINT:
    "Each colored block below is one part of the line. Change what a block means:",
  STUDIO_ROLE_DATE: "Date",
  STUDIO_ROLE_TIME: "Time",
  STUDIO_ROLE_TITLE: "Title / Merchant",
  STUDIO_ROLE_AMOUNT: "Amount",
  STUDIO_ROLE_REF: "Reference #",
  STUDIO_ROLE_IGNORE: "Ignore / Skip",
  STUDIO_EXPERT_REGEX_TOGGLE: "Expert Formula (Optional)",
  INSPECTOR_SUBTITLE:
    "Tap Flag on any unrecorded line to synthesize an extraction rule locally on your device.",
  LINE_STATUS_MATCHED: "Matched",
  LINE_STATUS_UNMATCHED: "Unrecorded",
  LINE_STATUS_HEADER: "Skipped Header",
  BTN_FLAG_MISSING_LINE: "Flag as Transaction",
  BTN_FLAG_SHORT: "Flag",
  RULE_SANDBOX_TITLE: "Smart Rule Preview",
  RULE_MODE_SIMPLE_TOKENS: "Token Mode",
  RULE_MODE_ADVANCED_REGEX: "Advanced Regex",
  RULE_DETECTED_TOKENS_LABEL: "Detected token pattern:",
  RULE_PREVIEW_ROW_LABEL: "Preview captured row (editable):",
  RULE_REGEX_INPUT_LABEL: "Custom extraction regex",
  RULE_MATCH_COUNT: "Matches {count} line(s) in this document",
  BTN_APPLY_INDUCED_RULE: "Capture {count} Row(s)",
  BTN_SAVE_AS_PRESET: "Save as Preset",
  PRESET_SELECTOR_LABEL: "Statement Preset",
  PRESET_OPTION_SAVE_NEW: "Save Current as Preset...",
  PRESET_NEW_NAME_ARIA: "New preset name",
  PRESET_SAVE_PROMPT_PLACEHOLDER: "Preset name (e.g. GCash Export)",
  BTN_CONFIRM_SAVE_PRESET: "Save Preset",
  BTN_DELETE_PRESET: "Delete preset",
} as const;
