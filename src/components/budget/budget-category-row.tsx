"use client";

// src/components/budget/budget-category-row.tsx
// A single editable budget category row with custom color swatch picker, icon, progress bar, limit input, and delete.
import { useState } from "react";
import { ICON_MAP } from "@/constants/icons";
import {
  CATEGORY_SUBTITLES,
  BUDGET_STATUS_STYLES,
  BUDGET_COLOR_PALETTE,
  resolveBudgetColor,
} from "@/constants/budget";
import { formatCurrency } from "@/lib/formatters";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { getBudgetStatus, getBudgetPercentage } from "@/lib/finance";
import { MoreHorizontal, Trash2, Palette } from "lucide-react";
import { cn } from "@/lib/utils";

interface BudgetCategoryRowProps {
  /** The category value string (e.g. "Food & Dining") */
  category: string;
  /** The icon key matching ICON_MAP (e.g. "utensils") */
  icon: string;
  /** Custom hex color for this category */
  color?: string;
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
  /** Called when user picks a new custom color */
  onColorChange?: (hexColor: string) => void;
  /** Called when the delete button is clicked */
  onDelete?: () => void;
}

export function BudgetCategoryRow({
  category,
  icon,
  color,
  spent,
  limitValue,
  description,
  isBudgeted = true,
  errorMessage,
  onLimitChange,
  onLimitCommit,
  onColorChange,
  onDelete,
}: BudgetCategoryRowProps) {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const Icon = ICON_MAP[icon as keyof typeof ICON_MAP] || MoreHorizontal;
  const subtitle = description || CATEGORY_SUBTITLES[category] || "Custom category";
  const limit = parseFloat(limitValue);
  const hasLimit = !isNaN(limit) && limit > 0;
  const activeHex = resolveBudgetColor(category, color);

  // Calculate percentage and determine if the limit value is invalid (zero or negative)
  const status = getBudgetStatus(spent, hasLimit ? limit : null);
  const styles = BUDGET_STATUS_STYLES[status];
  const displayPercentage = hasLimit ? Math.round((spent / limit) * 100) : 0; // uncapped — for label
  const barPercentage = getBudgetPercentage(spent, hasLimit ? limit : null); // capped at 100 — for bar width
  const isZeroError =
    Boolean(errorMessage) ||
    (limitValue.trim() !== "" && (isNaN(limit) || limit <= 0));
  const resolvedErrorText = errorMessage || (isZeroError ? t.ERROR_BUDGET_ZERO : null);

  return (
    <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/50 shadow-2xs hover:border-outline-variant transition-all space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        {/* Icon + Color Swatch Trigger + Name + Subtitle */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative shrink-0">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-2xs transition-colors"
              style={{
                backgroundColor:
                  status === "exceeded" ? "var(--color-error)" : activeHex,
              }}
            >
              <Icon className="w-5 h-5" />
            </div>
            {onColorChange && (
              <button
                type="button"
                aria-label={`Customize ${category} color`}
                onClick={() => setIsPaletteOpen((prev) => !prev)}
                className="absolute -bottom-1 -right-1 w-7 h-7 sm:w-6 sm:h-6 rounded-full bg-surface-container-lowest border border-outline-variant shadow-xs flex items-center justify-center text-on-surface-variant hover:text-primary transition-transform hover:scale-110"
              >
                <Palette className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="font-label-md text-sm text-on-surface truncate">
                {category}
              </h4>
              {styles.showPill && (
                <span className="bg-error text-on-error px-2 py-0.5 rounded-full font-label-xs text-[10px] shrink-0">
                  OVER BUDGET
                </span>
              )}
            </div>
            {subtitle && (
              <p className="font-label-xs text-xs text-on-surface-variant mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Limit Input + Delete */}
        <div className="flex items-center justify-end gap-1.5 shrink-0 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-body-sm text-xs text-on-surface-variant">
              {t.CURRENCY_SYMBOL}
            </span>
            <input
              aria-label={`${category} monthly limit`}
              className={cn(
                "min-h-11 sm:min-h-10 w-full sm:w-32 pl-7 pr-3 py-1.5 rounded-lg border font-body-sm text-sm text-right outline-none transition-all",
                isZeroError
                  ? "bg-error-container/30 border-error text-error font-medium"
                  : `bg-surface text-on-surface ${styles.inputBorder} focus:border-primary focus:ring-1 focus:ring-primary`
              )}
              type="number"
              inputMode="decimal"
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
              className="delete-button min-w-11 min-h-11 sm:min-w-10 sm:min-h-10 flex items-center justify-center shrink-0"
              aria-label={`Delete ${category} budget`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Multi-Color Swatch Picker Strip */}
      {isPaletteOpen && onColorChange && (
        <div
          data-testid={`color-picker-${category}`}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-container-low/70 border border-outline-variant/40"
        >
          <span className="font-label-xs text-[11px] text-on-surface-variant">
            Color:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {BUDGET_COLOR_PALETTE.map((swatch) => {
              const isSelected =
                activeHex.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.key}
                  type="button"
                  aria-label={`Set ${category} color to ${swatch.label}`}
                  onClick={() => {
                    onColorChange(swatch.hex);
                    setIsPaletteOpen(false);
                  }}
                  className={cn(
                    "w-8 h-8 sm:w-6 sm:h-6 rounded-full border-2 transition-transform",
                    isSelected
                      ? "border-on-surface scale-110 shadow-xs"
                      : "border-white hover:scale-110"
                  )}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Progress Bar using Category's Custom Color */}
      {hasLimit ? (
        <div>
          <div className="flex justify-between items-center font-label-xs text-xs mb-1">
            <span
              className={
                status === "exceeded" ? styles.text : "text-on-surface-variant"
              }
            >
              {t.LABEL_SPENT} {formatCurrency(spent)}
            </span>
            <span
              className="font-medium"
              style={{
                color:
                  status === "exceeded"
                    ? "var(--color-error)"
                    : status === "warning"
                      ? "#d97706"
                      : activeHex,
              }}
            >
              {displayPercentage}%
            </span>
          </div>
          <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${barPercentage}%`,
                backgroundColor:
                  status === "exceeded"
                    ? "var(--color-error)"
                    : status === "warning"
                      ? "#d97706"
                      : activeHex,
              }}
            />
          </div>
        </div>
      ) : spent > 0 ? (
        <div>
          <span className="font-label-xs text-xs text-on-surface-variant">
            {t.LABEL_SPENT} {formatCurrency(spent)}
          </span>
        </div>
      ) : null}

      {/* Zero / validation error message */}
      {resolvedErrorText && (
        <p role="alert" className="text-error font-label-xs text-xs w-full text-right">
          {resolvedErrorText}
        </p>
      )}
    </div>
  );
}
