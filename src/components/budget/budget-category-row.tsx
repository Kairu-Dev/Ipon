"use client";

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
import { playUiSound } from "@/lib/sound-effects";
import {
  MoreHorizontal,
  Trash2,
  Palette,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BudgetCategoryRowProps {
  category: string;
  icon: string;
  color?: string;
  spent: number;
  limitValue: string;
  description?: string;
  isBudgeted?: boolean;
  isHighlighted?: boolean;
  isBeingDragged?: boolean;
  slideDirection?: "up" | "down" | null;
  errorMessage?: string | null;
  layout?: "table" | "card";
  onLimitChange: (value: string) => void;
  onLimitCommit?: (value: string) => void;
  onColorChange?: (hexColor: string) => void;
  onDelete?: () => void;
  onHoverChange?: (hovering: boolean) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnter?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

export function BudgetCategoryRow({
  category,
  icon,
  color,
  spent,
  limitValue,
  description,
  isBudgeted = true,
  isHighlighted = false,
  isBeingDragged = false,
  slideDirection = null,
  errorMessage,
  layout = "table",
  onLimitChange,
  onLimitCommit,
  onColorChange,
  onDelete,
  onHoverChange,
  draggable = false,
  onDragStart,
  onDragEnter,
  onDragOver,
  onDragEnd,
  onDrop,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
}: BudgetCategoryRowProps) {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const Icon = ICON_MAP[icon as keyof typeof ICON_MAP] || MoreHorizontal;
  const subtitle = description || CATEGORY_SUBTITLES[category] || "Custom category";
  const limit = parseFloat(limitValue);
  const hasLimit = !isNaN(limit) && limit > 0;
  const remaining = hasLimit ? limit - spent : null;
  const activeHex = resolveBudgetColor(category, color);

  const status = getBudgetStatus(spent, hasLimit ? limit : null);
  const styles = BUDGET_STATUS_STYLES[status];
  const displayPercentage = hasLimit ? Math.round((spent / limit) * 100) : 0;
  const barPercentage = getBudgetPercentage(spent, hasLimit ? limit : null);
  const isZeroError =
    Boolean(errorMessage) ||
    (limitValue.trim() !== "" && (isNaN(limit) || limit <= 0));
  const resolvedErrorText = errorMessage || (isZeroError ? t.ERROR_BUDGET_ZERO : null);

  const isTable = layout === "table";

  const statusColor =
    status === "exceeded"
      ? "var(--color-error)"
      : status === "warning"
        ? "#d97706"
        : activeHex;

  return (
    <div
      data-testid={`budget-card-${category}`}
      data-category={category}
      data-slide={slideDirection ?? undefined}
      draggable={draggable}
      onDragStart={(e) => {
        if (!draggable) return;
        e.dataTransfer?.setData("text/plain", category);
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
        }
        playUiSound("tick");
        onDragStart?.(e);
      }}
      onDragEnter={(e) => {
        if (!draggable) return;
        e.preventDefault();
        onDragEnter?.(e);
      }}
      onDragOver={(e) => {
        if (!draggable) return;
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = "move";
        }
        onDragOver?.(e);
      }}
      onDragEnd={(e) => {
        if (!draggable) return;
        onDragEnd?.(e);
      }}
      onDrop={(e) => {
        if (!draggable) return;
        e.preventDefault();
        playUiSound("pop");
        onDrop?.(e);
      }}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
      className={cn(
        "group transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
        isTable
          ? "bg-surface-container-lowest px-3 sm:px-4 py-2.5 border-b border-outline-variant/25 last:border-b-0 hover:bg-surface-container-low/55"
          : "bg-surface-container-lowest p-3.5 rounded-2xl border border-outline-variant/60 shadow-2xs hover:border-outline-variant hover:shadow-xs space-y-2.5",
        isBeingDragged
          ? "ring-2 ring-primary/35 bg-primary/[0.06] shadow-md z-20"
          : slideDirection === "up"
            ? "animate-in fade-in-50 slide-in-from-bottom-4 duration-300 bg-primary/[0.04]"
            : slideDirection === "down"
              ? "animate-in fade-in-50 slide-in-from-top-4 duration-300 bg-primary/[0.04]"
              : isHighlighted
                ? "bg-surface-container-low/75"
                : ""
      )}
    >
      <div
        className={cn(
          isTable
            ? "grid grid-cols-1 md:grid-cols-[minmax(0,1.7fr)_120px_96px_104px_minmax(110px,0.9fr)_36px] items-center gap-2.5"
            : "flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap"
        )}
      >
        {/* Col 1: Drag Handle + Icon + Color Trigger + Name & Subtitle */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {draggable && (
            <div className="flex flex-col items-center gap-0.5 shrink-0 text-on-surface-variant/70 group-hover:text-on-surface-variant">
              <div
                aria-label={`Drag to reorder ${category}`}
                title="Drag to reorder"
                className="cursor-grab active:cursor-grabbing p-1 rounded-md hover:bg-surface-container-low"
              >
                <GripVertical className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-0.5">
                {onMoveUp && (
                  <button
                    type="button"
                    disabled={!canMoveUp}
                    onClick={() => {
                      playUiSound("pop");
                      onMoveUp();
                    }}
                    aria-label={`Move ${category} up`}
                    title="Move up"
                    className="w-5 h-5 rounded flex items-center justify-center hover:bg-surface-container disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                )}
                {onMoveDown && (
                  <button
                    type="button"
                    disabled={!canMoveDown}
                    onClick={() => {
                      playUiSound("pop");
                      onMoveDown();
                    }}
                    aria-label={`Move ${category} down`}
                    title="Move down"
                    className="w-5 h-5 rounded flex items-center justify-center hover:bg-surface-container disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="relative shrink-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-2xs transition-colors"
              style={{
                backgroundColor:
                  status === "exceeded" ? "var(--color-error)" : activeHex,
              }}
            >
              <Icon className="w-4 h-4" />
            </div>
            {onColorChange && (
              <button
                type="button"
                aria-label={`Customize ${category} color`}
                onClick={() => setIsPaletteOpen((prev) => !prev)}
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-surface-container-lowest border border-outline-variant shadow-xs flex items-center justify-center text-on-surface-variant hover:text-primary transition-transform hover:scale-110 cursor-pointer"
              >
                <Palette className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h4 className="font-label-md text-sm font-bold text-on-surface truncate">
                {category}
              </h4>
              {styles.showPill && (
                <span className="bg-error text-on-error px-2 py-0.5 rounded-full font-label-xs text-[10px] font-bold shrink-0">
                  OVER BUDGET
                </span>
              )}
            </div>
            {subtitle && (
              <p className="font-label-xs text-xs font-medium text-on-surface-variant mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Col 2: Inline-Editable Budgeted Input */}
        <div
          className={cn(
            "flex items-center justify-end gap-1.5",
            isTable ? "w-full md:w-auto" : "shrink-0 w-full sm:w-auto"
          )}
        >
          <div className="relative flex-1 md:flex-initial">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-currency text-xs font-bold text-on-surface-variant">
              {t.CURRENCY_SYMBOL}
            </span>
            <input
              aria-label={`${category} monthly limit`}
              className={cn(
                "min-h-11 md:min-h-9 w-full md:w-[116px] pl-6 pr-2 py-1.5 rounded-xl border font-currency text-base md:text-sm font-bold text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-all",
                isZeroError
                  ? "bg-error-container/30 border-error text-error"
                  : `bg-surface text-on-surface ${styles.inputBorder} focus:border-primary focus:ring-2 focus:ring-primary/20`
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
              className={cn(
                "delete-button min-w-11 min-h-11 md:min-w-9 md:min-h-9 flex items-center justify-center shrink-0 cursor-pointer",
                isTable && "md:hidden"
              )}
              aria-label={isTable ? `Remove ${category} budget` : `Delete ${category} budget`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Col 3 (Table Desktop): Actual Spent */}
        {isTable && (
          <div className="hidden md:flex items-center justify-end font-currency text-sm font-semibold tabular-nums text-on-surface">
            <span className="sr-only">{t.LABEL_SPENT} </span>
            {formatCurrency(spent)}
          </div>
        )}

        {/* Col 4 (Table Desktop): Remaining */}
        {isTable && (
          <div
            className={cn(
              "hidden md:flex items-center justify-end font-currency text-sm font-bold tabular-nums",
              remaining === null
                ? "text-on-surface-variant"
                : remaining < 0
                  ? "text-error"
                  : "text-primary"
            )}
          >
            {remaining === null ? "—" : formatCurrency(remaining)}
          </div>
        )}

        {/* Col 5 (Table Desktop): Progress Bar + % */}
        {isTable && (
          <div className="hidden md:flex flex-col gap-1 min-w-0">
            {hasLimit ? (
              <>
                <div className="flex items-center justify-between text-xs font-label-xs tabular-nums">
                  <span className="text-on-surface-variant">
                    {t.LABEL_SPENT} {formatCurrency(spent)}
                  </span>
                  <span className="font-bold" style={{ color: statusColor }}>
                    {displayPercentage}%
                  </span>
                </div>
                <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${barPercentage}%`,
                      backgroundColor: statusColor,
                    }}
                  />
                </div>
              </>
            ) : (
              <span className="font-label-xs text-xs text-on-surface-variant">—</span>
            )}
          </div>
        )}

        {/* Col 6 (Table): Delete Action */}
        {isTable && (
          <div className="hidden md:flex items-center justify-end">
            {isBudgeted && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="delete-button min-w-9 min-h-9 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={`Delete ${category} budget`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mobile / Card Progress Strip */}
      <div className={cn(isTable ? "md:hidden mt-2" : "space-y-2")}>
        {hasLimit ? (
          <div>
            <div className="flex justify-between items-center font-label-xs text-xs font-semibold mb-1 tabular-nums">
              <span
                className={
                  status === "exceeded" ? styles.text : "text-on-surface-variant"
                }
              >
                {t.LABEL_SPENT} {formatCurrency(spent)}
                {remaining !== null && (
                  <span className="ml-2 text-on-surface-variant/80">
                    · {t.COL_REMAINING}: {formatCurrency(remaining)}
                  </span>
                )}
              </span>
              <span className="font-bold" style={{ color: statusColor }}>
                {displayPercentage}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-surface-container-high rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${barPercentage}%`,
                  backgroundColor: statusColor,
                }}
              />
            </div>
          </div>
        ) : spent > 0 ? (
          <div>
            <span className="font-label-xs text-xs font-semibold text-on-surface-variant tabular-nums">
              {t.LABEL_SPENT} {formatCurrency(spent)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Multi-Color Swatch Picker Strip */}
      {isPaletteOpen && onColorChange && (
        <div
          data-testid={`color-picker-${category}`}
          className="mt-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-low/80 border border-outline-variant/50"
        >
          <span className="font-label-xs text-xs font-semibold text-on-surface-variant">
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
                    "w-7 h-7 sm:w-6 sm:h-6 rounded-full border-2 transition-transform cursor-pointer",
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

      {resolvedErrorText && (
        <p role="alert" className="mt-1.5 text-error font-label-xs text-xs font-semibold w-full text-right">
          {resolvedErrorText}
        </p>
      )}
    </div>
  );
}
