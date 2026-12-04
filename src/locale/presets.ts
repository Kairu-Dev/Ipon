// src/locale/presets.ts
// Centralized UI copy for Budget Presets, Custom Preset Builder, and Public Gallery.

export const PRESET_STRINGS = {
  PAGE_TITLE: "Budget Plans & Presets",
  PAGE_SUBTITLE:
    "Pick a budgeting framework, preview peso allocations from your take-home pay, or build and share your own.",
  BACK_TO_BUDGET: "Back to Budget",

  // Main surface tabs
  TAB_FEATURED: "Featured (14)",
  TAB_COMMUNITY: "Community Gallery",
  TAB_MY_PRESETS: "My Presets",
  TAB_CREATE: "Create Custom",

  // Community sort tabs
  SORT_TOP_RATED: "Top Rated",
  SORT_MOST_USED: "Most Used",
  SORT_NEW: "New",

  // Preview income bar
  PREVIEW_INCOME_LABEL: "Monthly Net Income Preview (₱)",
  PREVIEW_INCOME_PLACEHOLDER: "e.g. 40000",
  PREVIEW_INCOME_HINT:
    "All preset percentages scale live from your monthly net take-home pay. Shared presets never include peso amounts.",
  APPLY_MONTH_LABEL: "Target Month",

  // Badges & labels
  TIER_A_LABEL: "Published Method",
  TIER_B_LABEL: "Ipon PH Template",
  TIER_COMMUNITY_LABEL: "Community",
  ACTIVE_BADGE: "Active Plan",
  VISIBILITY_PRIVATE: "Private",
  VISIBILITY_UNLISTED: "Unlisted Link",
  VISIBILITY_PUBLIC: "Public Gallery",
  USAGE_COUNT_SUFFIX: "uses",
  BY_PREFIX: "by",
  ANONYMOUS_AUTHOR: "Ipon member",

  // Bucket kinds
  BUCKET_LABELS: {
    need: "Need",
    want: "Want",
    save: "Save",
    debt: "Debt",
    sinking: "Sinking",
    give: "Give",
  } as const,

  // Method labels
  METHOD_LABELS: {
    percent: "Percentage Split",
    zero_based: "Zero-Based",
    envelope: "Digital Envelope",
    kakeibo: "Kakeibo",
    custom: "Custom",
  } as const,

  // Card actions
  BTN_APPLY: "Apply to Budget",
  BTN_APPLYING: "Applying…",
  BTN_FORK: "Fork & Customize",
  BTN_FORKING: "Forking…",
  BTN_EDIT: "Edit",
  BTN_DELETE: "Delete",
  BTN_SHARE_UNLISTED: "Copy Unlisted Link",
  BTN_PUBLISH_PUBLIC: "Publish to Gallery",
  BTN_MAKE_PRIVATE: "Make Private",
  BTN_UPVOTE: "Upvote preset",
  BTN_DOWNVOTE: "Downvote preset",

  // Share code lookup
  SHARE_LOOKUP_LABEL: "Have an unlisted share code?",
  SHARE_LOOKUP_PLACEHOLDER: "Paste 12-character share code",
  SHARE_LOOKUP_BTN: "Load Shared Preset",
  SHARE_LOOKUP_NOT_FOUND: "No shared preset found for that code.",

  // Custom builder
  BUILDER_TITLE_NEW: "Create Custom Preset",
  BUILDER_TITLE_EDIT: "Edit Custom Preset",
  BUILDER_NAME_LABEL: "Preset Title (max 50 chars)",
  BUILDER_NAME_PLACEHOLDER: "e.g. Metro Starter 55/25/20",
  BUILDER_DESC_LABEL: "Short Description (max 160 chars)",
  BUILDER_DESC_PLACEHOLDER:
    "Explain who this split works best for (no emails, links, or peso amounts).",
  BUILDER_HANDLE_LABEL: "Optional Display Handle (no email)",
  BUILDER_HANDLE_PLACEHOLDER: "e.g. kuya_saver",
  BUILDER_METHOD_LABEL: "Budgeting Method",
  BUILDER_BUCKETS_HEADING: "Buckets (must total 100%, max 12)",
  BUILDER_ADD_BUCKET: "Add Bucket",
  BUILDER_REMOVE_BUCKET: "Remove bucket",
  BUILDER_TOTAL_LABEL: "Total Allocation",
  BUILDER_SAVE_PRIVATE: "Save Private Preset",
  BUILDER_SAVE_CHANGES: "Save Changes",
  BUILDER_CANCEL: "Cancel",

  // Status & Empty States
  LOADING: "Loading presets…",
  EMPTY_COMMUNITY:
    "No community presets yet. Be the first to publish a clean, zero-PII template.",
  EMPTY_MY_PRESETS:
    "You have no custom or forked presets yet. Fork any starter or build your own.",
  TOAST_APPLIED: "Applied \"{name}\" to {month} ({count} categories updated).",
  TOAST_FORKED: "Forked \"{name}\" into My Presets.",
  TOAST_SAVED: "Saved preset \"{name}\".",
  TOAST_PUBLISHED: "Published \"{name}\" to the Community Gallery.",
  TOAST_LINK_COPIED: "Unlisted share code copied: {code}",
  TOAST_DELETED: "Deleted preset \"{name}\".",
  ERROR_NEED_INCOME: "Enter a positive monthly net income above before applying a preset.",
} as const;
