// src/locale/import.ts
// Centralized user-facing strings for Receipt Scan & Statement Import (Phase 5)

export const IMPORT_STRINGS = {
  // Entry bar in AddTransactionModal
  SECTION_LABEL: "Quick Scan & Import",
  PRIVACY_BADGE: "100% local on your device — zero AI or server upload",
  BTN_SCAN_RECEIPT: "Scan Receipt",
  BTN_UPLOAD_SCREENSHOT: "Screenshot",
  BTN_IMPORT_STATEMENT: "CSV / PDF",

  // Progress & Loading states
  STATUS_EXTRACTING_RECEIPT: "Reading receipt locally on device...",
  STATUS_EXTRACTING_STATEMENT: "Parsing transactions locally ({current}/{total})...",
  STATUS_RECEIPT_PREFILLED:
    "Receipt fields pre-filled below. Highlighted fields need a quick check before saving.",

  // Staged Review Sheet
  REVIEW_TITLE: "Review Imported Transactions",
  REVIEW_SUBTITLE:
    "Edit any field or uncheck rows you want to skip. Nothing is saved until you confirm.",
  BTN_BACK_TO_MANUAL: "Manual Entry",
  BTN_SELECT_ALL: "Select All",
  BTN_DESELECT_ALL: "Clear Selection",
  BTN_ACCEPT_SELECTED: "Import Selected ({count})",
  BTN_ACCEPT_ALL: "Import All ({count})",
  BTN_IMPORTING: "Importing...",

  // Badges & field warnings
  BADGE_DUPLICATE: "Possible duplicate",
  BADGE_UNCERTAIN: "Check highlighted fields",
  FIELD_UNCERTAIN_HINT: "Needs review",

  // CSV Column Mapper (collapsible)
  BTN_TOGGLE_CSV_MAPPER: "Adjust CSV columns",
  MAPPER_DATE_COL: "Date Column",
  MAPPER_TITLE_COL: "Description Column",
  MAPPER_DEBIT_COL: "Debit / Outflow",
  MAPPER_CREDIT_COL: "Credit / Inflow",
  MAPPER_AMOUNT_COL: "Single Amount",
  MAPPER_NONE_OPTION: "(None)",

  // Error & fallback messages
  ERR_UNSUPPORTED_TYPE:
    "Unsupported file format. Please choose a JPG, PNG, WebP image, or a CSV / PDF statement.",
  ERR_FILE_TOO_LARGE:
    "File is too large (max 10 MB). Please upload a smaller screenshot or statement.",
  ERR_RATE_LIMITED:
    "AI extraction is temporarily rate-limited. You can enter the transaction manually below.",
  ERR_UNREADABLE:
    "Could not read clear transaction details from that file. Please enter the transaction manually below.",
  ERR_ROW_INCOMPLETE:
    "Please fill in title, amount, date, category, and payment method for all selected rows.",
} as const;
