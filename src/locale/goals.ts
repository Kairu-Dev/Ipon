// src/locale/goals.ts
// Centralized location for Savings Goals static strings (i18n ready)

export const GOALS_STRINGS = {
  // Empty State
  EMPTY_STATE_TITLE: "No Savings Goals Yet",
  EMPTY_STATE_DESC: "Start building your future by setting up a savings goal. We'll help you track your progress.",

  // Create / Edit Goal Modal
  MODAL_TITLE: "Create New Goal",
  MODAL_TITLE_EDIT: "Edit Savings Goal",
  LABEL_ICON: "Choose an Icon",
  LABEL_NAME: "Goal Name",
  PLACEHOLDER_NAME: "e.g. Japan Trip 2024",
  LABEL_TARGET: "Target Amount",
  PLACEHOLDER_TARGET: "0.00",
  LABEL_DEPOSIT: "Initial Deposit",
  LABEL_OPTIONAL: "Optional",
  LABEL_DEADLINE: "Target Deadline",
  BTN_SUBMIT: "Create Goal",
  BTN_SUBMIT_EDIT: "Save Changes",
  BTN_SUBMITTING: "Creating...",
  BTN_SUBMITTING_EDIT: "Saving...",
  BTN_CANCEL: "Cancel",
  ERR_GENERIC_CREATE: "Failed to create goal",
  ERR_GENERIC_UPDATE: "Failed to update goal",

  // Goal Card & Actions Menu
  LABEL_ACHIEVED: "Achieved",
  LABEL_SAVED: "Saved",
  LABEL_COMPLETED: "Completed",
  MENU_ARIA_LABEL: "Goal actions for {name}",
  MENU_EDIT: "Edit Goal",
  MENU_CONTRIBUTE: "Contribute",
  MENU_WITHDRAW: "Withdraw",
  MENU_DELETE: "Delete Goal",

  // Delete Goal Dialog
  DELETE_DIALOG_TITLE: "Delete \"{name}\"?",
  DELETE_DIALOG_DESC: "Choose what should happen to this goal's savings transactions in your history.",
  DELETE_SAVINGS_WARNING: "This goal still holds {amount} in saved funds. If you keep its transactions without withdrawing first, those past deposits stay recorded as Savings expenses.",
  DELETE_OPT_KEEP_TITLE: "Keep savings transactions (Recommended)",
  DELETE_OPT_KEEP_DESC: "Deletes the goal card only. Your past deposits and withdrawals remain in transaction history.",
  DELETE_OPT_REMOVE_TITLE: "Also remove its savings transactions",
  DELETE_OPT_REMOVE_DESC: "Deletes the goal and permanently removes its linked savings transactions (and matching legacy transactions).",
  BTN_CONFIRM_DELETE: "Delete Goal",
  BTN_DELETING: "Deleting...",

  // Contribute / Withdraw Panel & History
  PANEL_TITLE: "Contribute to Goal",
  PANEL_TITLE_WITHDRAW: "Withdraw from Goal",
  TAB_CONTRIBUTE: "Contribute",
  TAB_WITHDRAW: "Withdraw",
  LABEL_CURRENT_BALANCE: "Current Balance",
  LABEL_REMAINING: "Remaining",
  LABEL_AMOUNT_TO_ADD: "Amount to Add",
  LABEL_AMOUNT_TO_WITHDRAW: "Amount to Withdraw",
  LABEL_WITHDRAW_NOTE: "Reason / Note (Optional)",
  PLACEHOLDER_WITHDRAW_NOTE: "e.g. Booking flight or emergency expense",
  LABEL_FROM_ACCOUNT: "From Account",
  LABEL_TO_ACCOUNT: "To Account",
  MAIN_SAVINGS: "Main Savings",
  LABEL_AVAILABLE: "Available",
  BTN_ADD_CONTRIBUTION: "Add Contribution",
  BTN_WITHDRAW_FUNDS: "Withdraw Funds",
  ERR_OVER_WITHDRAWAL: "Withdrawal cannot exceed saved balance",
  WARNING_EXCEEDS_BALANCE_1: "This contribution exceeds your available balance by ",
  WARNING_EXCEEDS_BALANCE_2: ". You can still proceed, but your balance will go negative.",
  HISTORY_TITLE: "Goal Activity History",
  HISTORY_EMPTY: "No contributions or withdrawals recorded yet.",
  HISTORY_CONTRIBUTION: "Deposit",
  HISTORY_WITHDRAWAL: "Withdrawal",
} as const;
