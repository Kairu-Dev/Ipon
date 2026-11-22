"use client";

// src/components/budget/budget-category-row.tsx
// A single editable budget category row with icon, progress, limit input, and delete.
import { ICON_MAP } from "@/constants/icons";
import { CATEGORY_SUBTITLES, BUDGET_STATUS_STYLES } from "@/constants/budget";
import { formatCurrency } from "@/lib/formatters";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { getBudgetStatus, getBudgetPercentage } from "@/lib/finance";
import { MoreHorizontal, Trash2 } from "lucide-react";

interface BudgetCategoryRowProps {
  /** The category value string (e.g. "Food & Dining") */
  category: string;
  /** The icon key matching ICON_MAP (e.g. "utensils") */
  icon: string;
  /** Current month spent amount for this category */
  spent: number;
  /** The editable monthly limit value — empty string means no limit set */
  limitValue: string;
  /** Optional custom description */
  description?: string;
  /** Whether this category has a saved budget row (shows remove button) */
  isBudgeted?: boolean;
  /** Optional inline validation/error message */
  errorMessage?: string | null;
  /** Called when the limit input changes */
  onLimitChange: (value: string) => void;
  /** Called when the user commits the limit (blur or Enter) */
  onLimitCommit?: (value: string) => void;
  /** Called when the delete button is clicked */
  onDelete?: () => void;
}

export function BudgetCategoryRow({
  category,
  icon,
  spent,
  limitValue,
  description,
  isBudgeted = true,
  errorMessage,
  onLimitChange,
  onLimitCommit,
  onDelete,
}: BudgetCategoryRowProps) {
  const Icon = ICON_MAP[icon as keyof typeof ICON_MAP] || MoreHorizontal;
  const subtitle = description || CATEGORY_SUBTITLES[category] || "Custom category";
  const limit = parseFloat(limitValue);
  const hasLimit = !isNaN(limit) && limit > 0;

  // Calculate percentage and determine if the limit value is invalid (zero or negative)
  const status = getBudgetStatus(spent, hasLimit ? limit : null);
  const styles = BUDGET_STATUS_STYLES[status];
  const displayPercentage = hasLimit ? Math.round((spent / limit) * 100) : 0; // uncapped — for label
  const barPercentage = getBudgetPercentage(spent, hasLimit ? limit : null); // capped at 100 — for bar width
  const isZeroError =
    Boolean(errorMessage) ||
    (limitValue.trim() !== "" && (isNaN(limit) || limit <= 0));
  const resolvedErrorText = errorMessage || (isZeroError ? t.ERROR_BUDGET_ZERO : null);

  // Progress bar rendering (shared between desktop and mobile)
  const progressBar = hasLimit ? (
    <div>
      <div className="flex justify-between items-center font-label-xs text-label-xs mb-1.5">
        <span className={status === "exceeded" ? styles.text : "text-on-surface-variant"}>
          {t.LABEL_SPENT} {formatCurrency(spent)}
        </span>
        <div className="flex items-center gap-2">
          {styles.showPill && (
            <span className="bg-error text-on-error px-2 py-0.5 rounded-full font-label-xs">
              OVER BUDGET
            </span>
          )}
          <span className={`${styles.text} font-medium`}>{displayPercentage}%</span>
        </div>
      </div>
      <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${styles.bar}`}
          style={{ width: `${barPercentage}%` }}
        ></div>
      </div>
    </div>
  ) : spent > 0 ? (
    <div>
      <span className="font-label-xs text-label-xs text-on-surface-variant">
        {t.LABEL_SPENT} {formatCurrency(spent)}
      </span>
    </div>
  ) : null;

  return (
    <div className="category-row flex-wrap">
      {/* Icon + Name + Subtitle */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 ${styles.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h4 className="font-label-md text-label-md text-on-surface truncate">{category}</h4>
          {subtitle && (
            <p className="font-label-xs text-label-xs text-on-surface-variant mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Desktop Progress */}
      <div className="desktop-progress-panel">
        {progressBar}
      </div>

      {/* Limit Input + Delete */}
      <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0 w-full sm:w-auto">
        <div className="relative flex-1 sm:flex-initial">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-body-sm text-on-surface-variant">
            {t.CURRENCY_SYMBOL}
          </span>
          <input
            aria-label={`${category} monthly limit`}
            className={`min-h-11 w-full sm:w-36 ${isZeroError ? "category-input-error" : `category-input ${styles.inputBorder}`}`}
            type="number"
            value={limitValue}
            onChange={(e) => onLimitChange(e.target.value)}
            onBlur={(e) => onLimitCommit?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (document.activeElement === e.currentTarget) {
                  e.currentTarget.blur();
                } else {
                  onLimitCommit?.(e.currentTarget.value);
                }
              }
            }}
            placeholder={t.INPUT_PLACEHOLDER}
            min="0"
          />
        </div>
        {isBudgeted && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="delete-button min-w-11 min-h-11 flex items-center justify-center shrink-0"
            aria-label={`Delete ${category} budget`}
          >
            <Trash2 className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Mobile Progress */}
      <div className="mobile-progress-panel">
        {progressBar}
      </div>

      {/* Zero / validation error message */}
      {resolvedErrorText && (
        <p role="alert" className="text-error font-label-xs w-full text-right sm:pr-14 -mt-1">
          {resolvedErrorText}
        </p>
      )}
    </div>
  );
}
