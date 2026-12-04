// src/locale/settings.ts
// Centralized strings for Settings tabs, Category/Payment Method Manager, and Activity History.

export const SETTINGS_STRINGS = {
  TAB_ACCOUNT: "Account & Security",
  TAB_APPEARANCE: "Appearance",
  TAB_PREFERENCES: "Financial Preferences",
  TAB_CATEGORIES: "Categories & Wallets",
  TAB_AI: "AI Advisor",
  TAB_HISTORY: "Activity History",

  // Appearance & Theme Studio
  APPEARANCE_TITLE: "Theme & Atmosphere",
  APPEARANCE_SUBTITLE:
    "Keep Classic Emerald or switch to Hoshinoumi Horizon, an optional sky-and-sunlight theme with warm acoustic harmonics.",
  APPEARANCE_PALETTE_GROUP_LABEL: "Theme palette",
  APPEARANCE_MODE_GROUP_LABEL: "Lighting mode",
  THEME_EMERALD_NAME: "Classic Emerald",
  THEME_EMERALD_BADGE: "Default",
  THEME_EMERALD_DESC:
    "Crisp Material 3 emerald and deep navy built for immediate peso tracking.",
  THEME_CHARLOTTE_NAME: "Hoshinoumi Horizon",
  THEME_CHARLOTTE_BADGE: "Charlotte Inspired",
  THEME_CHARLOTTE_DESC:
    "Expansive sky blue, cumulus mist, warm afternoon sunlight, and felt-piano harmonic cues.",
  MODE_LIGHT_NAME: "Daylight",
  MODE_LIGHT_DESC: "Sunlit paper cards over soft morning mist.",
  MODE_DARK_NAME: "Stargazing Night",
  MODE_DARK_DESC: "Observatory midnight illuminated by sky blue and warm starlight.",
  PREVIEW_LABEL: "Live Surface & Audio Preview",
  PREVIEW_SAFE_PILL: "Safe to spend: ₱3,150",
  PREVIEW_KEEPSAKE_NOTE: "Ordinary days, kept with care.",
  BTN_TEST_CHIME: "Test UI Harmonic",

  // Category & Payment Manager
  MANAGER_CATEGORIES_TITLE: "Categories",
  MANAGER_CATEGORIES_SUBTITLE: "Customize, archive, or delete expense and income categories.",
  MANAGER_WALLETS_TITLE: "Payment Methods & Wallets",
  MANAGER_WALLETS_SUBTITLE: "Manage Cash, GCash, Maya, cards, and custom wallets.",
  BTN_ADD_CATEGORY: "Add Category",
  BTN_ADD_WALLET: "Add Payment Method",
  BTN_EDIT: "Edit",
  BTN_ARCHIVE: "Archive",
  BTN_RESTORE: "Restore",
  BTN_DELETE: "Delete",
  BTN_SAVE: "Save",
  BTN_CANCEL: "Cancel",
  LABEL_ARCHIVED_SECTION: "Archived ({count})",
  LABEL_PROTECTED: "System",
  LABEL_CATEGORY_BUCKET: "Budget Bucket",
  BUCKET_OPTIONS: [
    { value: "need", label: "Need" },
    { value: "want", label: "Want" },
    { value: "save", label: "Save" },
    { value: "debt", label: "Debt" },
    { value: "sinking", label: "Sinking" },
    { value: "give", label: "Give" },
  ] as const,
  LABEL_REASSIGN_TO: "Move existing transactions to:",
  DELETE_CONFIRM_TITLE: "Remove \"{name}\"?",
  DELETE_CONFIRM_DESC: "Archive hides it from pickers while keeping past transactions intact. Permanent delete moves its transactions to your chosen destination.",

  // Activity History
  HISTORY_TITLE: "Account Activity History",
  HISTORY_SUBTITLE: "Chronological log of changes across your transactions, budgets, goals, and settings.",
  HISTORY_EMPTY: "No activity recorded yet.",
  HISTORY_LOAD_MORE: "Load older activity",
  HISTORY_FILTERS: [
    { value: "all", label: "All" },
    { value: "transaction", label: "Transactions" },
    { value: "budget", label: "Budgets" },
    { value: "preset", label: "Presets" },
    { value: "goal", label: "Goals" },
    { value: "category", label: "Categories" },
    { value: "payment_method", label: "Wallets" },
    { value: "settings", label: "Settings" },
  ] as const,

  // Income & Debt Preferences
  PREF_NET_INCOME_LABEL: "Planned Monthly Net Income (₱)",
  PREF_NET_INCOME_HINT:
    "Your expected take-home pay each month. Used as the basis for Budget Allocation %.",
  PREF_ADVANCED_INCOME_TOGGLE: "Optional: Gross Income & Monthly Debt Payments",
  PREF_GROSS_INCOME_LABEL: "Gross Monthly Income (₱)",
  PREF_DEBT_PAYMENTS_LABEL: "Monthly Debt Payments (₱)",
  PREF_DEBT_PAYMENTS_HINT: "Used for Debt-to-Income (<36%) health checks.",

  // Wallet Balances & Reconciliation
  WALLET_TOTAL_LABEL: "Total Across Wallets",
  WALLET_OPENING_LABEL: "Opening",
  WALLET_RUNNING_LABEL: "Balance",
  BTN_SET_OPENING: "Opening Balance",
  BTN_RECONCILE: "Reconcile",
  RECONCILE_TITLE: "Reconcile {name} Balance",
  RECONCILE_CURRENT: "Current ledger balance: {amount}",
  RECONCILE_ACTUAL_LABEL: "Actual real-world balance (₱)",
  RECONCILE_CONFIRM: "Apply Adjustment",
  RECONCILE_ALREADY_MATCHED: "{name} is already reconciled.",
  RECONCILE_SUCCESS: "Reconciled {name} ({delta}).",
  OPENING_BALANCE_LABEL: "Opening balance (₱)",
  OPENING_DATE_LABEL: "Effective date (optional)",
  OPENING_SAVED: "Saved opening balance for {name}.",
} as const;
