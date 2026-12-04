export const LATEST_CHANGELOG_VERSION = "2026-12-04";
export const CHANGELOG_SEEN_STORAGE_KEY = "ipon_changelog_seen_version";

export type ChangelogTag = "New" | "Improved" | "Fixed";

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  highlights: Array<{
    tag: ChangelogTag;
    text: string;
  }>;
}

export const CHANGELOG_STRINGS = {
  PAGE_TITLE: "What's New in Ipon",
  PAGE_SUBTITLE:
    "Latest features, design refinements, and quality fixes shipped to help you save intentionally.",
  BTN_BACK_DASHBOARD: "Back to Dashboard",
  BADGE_LATEST: "Latest Release",
  NOTIFICATION_TITLE: "What's New in Ipon (v2.4)",
  NOTIFICATION_MESSAGE:
    "Full-page Onboarding v2, Reports Vitals & Guided Audit, Budget Presets Gallery, Anti-Drift Wallets, and Inline A2UI Chat.",
  NOTIFICATION_TIMESTAMP: "Dec 4",
  FOOTER_LINK_LABEL: "View all updates",
} as const;

export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: "v2.4",
    date: "December 4, 2026",
    title: "Guided Onboarding v2, Financial Audit & Inline A2UI Chat",
    summary:
      "A calmer, smarter setup experience paired with health vitals, leak detection, and non-blocking AI actions.",
    highlights: [
      {
        tag: "New",
        text: "6-step full-page /onboarding wizard tailored to Salaried, Freelance, Student, and Business users with optional PH SSS/PhilHealth/Pag-IBIG estimator.",
      },
      {
        tag: "New",
        text: "Reports Vitals & Audit tab on /dashboard/reports with a 0–100 Financial Health Score, Plan vs. Actual bucket split, Leak Detector, 26 smart tips, and a 5-step Guided Audit.",
      },
      {
        tag: "New",
        text: "Wallet Balances strip on /dashboard showing your live GCash, Cash, and bank balances at a glance.",
      },
      {
        tag: "Improved",
        text: "Google A2UI actions in Ipon AI Chat now render inline inside the conversation so you can review, edit, or keep navigating freely without a blocking modal.",
      },
      {
        tag: "Fixed",
        text: "Resolved sign-up redirect flash, hydration loading loops, Step 4 preset scroll jump, and chat empty-state icon contrast.",
      },
    ],
  },
  {
    version: "v2.3",
    date: "November 30, 2026",
    title: "Budget Presets Gallery, Anti-Drift Wallets & Hoshinoumi Horizon",
    summary:
      "Community-ready budget templates, accurate wallet transfers, and a toggleable dual-theme lighting system.",
    highlights: [
      {
        tag: "New",
        text: "Budget Presets & Public Gallery (/dashboard/budget/presets) with 14 Filipino-ready starter plans, custom preset builder, and zero-PII sharing.",
      },
      {
        tag: "New",
        text: "Anti-drift wallet ledger with opening balances, atomic Cash ↔ GCash transfers, and 1-click Reconcile Wallet Balance.",
      },
      {
        tag: "New",
        text: "Optional Hoshinoumi Horizon theme & Daylight / Stargazing Night mode switcher with subtle Web Audio feedback.",
      },
      {
        tag: "Improved",
        text: "Unified Safe-to-Spend / Day across Dashboard and Reports with a transparent 'How is this calculated?' formula drawer.",
      },
    ],
  },
  {
    version: "v2.2",
    date: "November 28, 2026",
    title: "Visual Statement Rule Studio & Notion-Style Transactions",
    summary:
      "100% local PDF/CSV statement importing with interactive visual rule building and faster transaction filtering.",
    highlights: [
      {
        tag: "New",
        text: "Full-screen Statement Rule Studio (/dashboard/transactions/studio) with live PDF token overlays and background import progress pill.",
      },
      {
        tag: "Improved",
        text: "Redesigned Transactions list with bulk select/delete, Undo snackbar, and collapsible sidebar dock.",
      },
    ],
  },
];
