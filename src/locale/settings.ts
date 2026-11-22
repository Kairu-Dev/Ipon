// src/locale/settings.ts
// Centralized strings for Settings tabs, Category/Payment Method Manager, and Activity History.

export const SETTINGS_STRINGS = {
  TAB_ACCOUNT: "Account & Security",
  TAB_PREFERENCES: "Financial Preferences",
  TAB_CATEGORIES: "Categories & Wallets",
  TAB_AI: "AI Advisor",
  TAB_HISTORY: "Activity History",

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
    { value: "goal", label: "Goals" },
    { value: "category", label: "Categories" },
    { value: "payment_method", label: "Wallets" },
    { value: "settings", label: "Settings" },
  ] as const,
} as const;
