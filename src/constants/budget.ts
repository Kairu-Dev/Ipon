// src/constants/budget.ts
// Budget-specific constants derived from the shared EXPENSE_CATEGORIES.
// "Savings" is excluded — goal contributions are not discretionary spending.
import { EXPENSE_CATEGORIES } from "@/constants/transactions";

/** Categories eligible for budget limits — excludes "Savings" (goal contributions). */
export const BUDGET_ELIGIBLE_CATEGORIES = EXPENSE_CATEGORIES.filter(
  (c) => c.value !== "Savings"
);

/** Descriptive subtitles for standard budget categories. Custom categories show nothing. */
export const CATEGORY_SUBTITLES: Record<string, string> = {
  "Food & Dining": "Groceries, restaurants, snacks",
  "Transportation": "Gas, commute, parking",
  "Load & Bills": "Phone load, electricity, internet",
  "Rent": "Monthly rent and housing costs",
  "Shopping": "Clothes, gadgets, personal items",
  "Others": "Miscellaneous expenses",
};

/** Curated multi-color palette for category budget customization & radial allocation ring. */
export const BUDGET_COLOR_PALETTE = [
  { key: "emerald", label: "Emerald", hex: "#006b2c" },
  { key: "sky", label: "Ocean Blue", hex: "#0284c7" },
  { key: "violet", label: "Royal Violet", hex: "#7c3aed" },
  { key: "amber", label: "Warm Amber", hex: "#d97706" },
  { key: "rose", label: "Coral Rose", hex: "#e11d48" },
  { key: "teal", label: "Teal", hex: "#0d9488" },
  { key: "indigo", label: "Indigo", hex: "#4f46e5" },
  { key: "orange", label: "Sunset Orange", hex: "#ea580c" },
] as const;

export const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
  "Food & Dining": "#006b2c",
  "Transportation": "#0284c7",
  "Load & Bills": "#7c3aed",
  "Rent": "#d97706",
  "Shopping": "#e11d48",
  "Others": "#0d9488",
};

export function resolveBudgetColor(category: string, customColor?: string, index = 0): string {
  if (customColor && /^#[0-9a-fA-F]{6}$/.test(customColor)) {
    return customColor;
  }
  if (DEFAULT_CATEGORY_COLORS[category]) {
    return DEFAULT_CATEGORY_COLORS[category];
  }
  return BUDGET_COLOR_PALETTE[index % BUDGET_COLOR_PALETTE.length].hex;
}

export const BUDGET_STATUS_STYLES = {
  none: {
    bar:        "",
    text:       "text-on-surface-variant",
    iconBg:     "bg-primary/10 text-primary", // fallback default
    inputBorder:"border-outline-variant",
    showPill:   false,
  },
  normal: {
    bar:        "bg-primary",
    text:       "text-primary",
    iconBg:     "bg-primary-container text-on-primary-container",
    inputBorder:"border-outline-variant",
    showPill:   false,
  },
  warning: {
    bar:        "bg-warning",
    text:       "text-warning",
    iconBg:     "bg-tertiary-fixed text-on-tertiary-fixed",
    inputBorder:"border-outline-variant",
    showPill:   false,
  },
  exceeded: {
    bar:        "bg-error",
    text:       "text-error",
    iconBg:     "bg-error-container text-on-error-container",
    inputBorder:"border-error",
    showPill:   true,
  },
} as const;
