import Link from "next/link";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/transactions";
import { ICON_MAP } from "@/constants/icons";
import { MoreHorizontal, Pencil, Trash2, Target, Wallet } from "lucide-react";
import { Doc } from "@convex/_generated/dataModel";
import { formatCurrency } from "@/lib/formatters";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";

/** All categories merged so we can look up icon metadata by value. */
const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

/**
 * Renders a Notion-esque database row with integrated checkbox gutter,
 * title + note cell, property pill badges (Category & Wallet), tabular amount,
 * and quick row actions (or a link to Savings Goals when goal-linked).
 */
export function TransactionRow({
  transaction,
  customIcon,
  selected,
  onToggleSelect,
  onEdit,
  onDelete,
}: {
  transaction: Doc<"transactions">;
  customIcon?: string;
  selected?: boolean;
  onToggleSelect?: (tx: Doc<"transactions">) => void;
  onEdit?: (tx: Doc<"transactions">) => void;
  onDelete?: (tx: Doc<"transactions">) => void;
}) {
  const isIncome = transaction.type === "income";
  const isGoalLinked = Boolean(transaction.goalId);
  const entryKind = transaction.entryKind ?? "standard";
  const isTransferOrReconcile =
    entryKind === "transfer" || entryKind === "reconciliation";
  const entryKindLabel =
    entryKind === "transfer"
      ? t.BADGE_TRANSFER
      : entryKind === "opening_balance"
        ? t.BADGE_OPENING_BALANCE
        : entryKind === "reconciliation"
          ? t.BADGE_RECONCILIATION
          : null;

  const categoryMeta = ALL_CATEGORIES.find((c) => c.value === transaction.category);
  const iconKey = customIcon ?? categoryMeta?.icon;
  const Icon = ICON_MAP[iconKey as keyof typeof ICON_MAP] ?? MoreHorizontal;

  return (
    <div
      className={cn(
        "group relative grid grid-cols-1 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(120px,0.7fr)_88px] items-center gap-2 md:gap-3 px-3 sm:px-4 py-2.5 border-b border-outline-variant/25 last:border-b-0 transition-colors duration-150",
        selected
          ? "bg-primary/[0.06] hover:bg-primary/[0.09]"
          : "bg-surface-container-lowest hover:bg-surface-container-low/65"
      )}
    >
      {/* Cell 1: Checkbox Gutter + Compact Category Icon + Title & Note */}
      <div className="flex items-center gap-2.5 min-w-0">
        {onToggleSelect ? (
          isGoalLinked ? (
            <div className="w-9 h-9 flex items-center justify-center shrink-0 text-on-surface-variant/35">
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          ) : (
            <label
              className={cn(
                "w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer shrink-0 rounded-md hover:bg-surface-container/70 transition-opacity",
                selected
                  ? "opacity-100"
                  : "opacity-80 md:opacity-45 md:group-hover:opacity-100 md:focus-within:opacity-100"
              )}
            >
              <Checkbox
                checked={Boolean(selected)}
                onChange={() => onToggleSelect(transaction)}
                aria-label={t.ARIA_SELECT_TX.replace("{title}", transaction.title)}
              />
            </label>
          )
        ) : null}

        <div
          className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
            isIncome
              ? "bg-primary/10 border-primary/20 text-primary"
              : "bg-surface-container-low border-outline-variant/40 text-on-surface-variant"
          )}
        >
          <Icon className="w-4 h-4" />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 md:justify-start">
            <span className="font-body-sm text-sm font-medium text-on-surface truncate">
              {transaction.title}
            </span>
            {entryKindLabel && (
              <StatusPill
                tone="warning"
                size="xs"
                className="h-5 px-1.5 rounded-md text-[10px] shrink-0"
              >
                {entryKindLabel}
              </StatusPill>
            )}

            {/* Mobile-only inline amount for compact single-screen view */}
            <span
              className={cn(
                "md:hidden font-currency text-sm font-semibold tabular-nums shrink-0",
                isIncome ? "text-primary" : "text-on-surface"
              )}
            >
              {formatCurrency(transaction.amount, {
                showDecimals: true,
                showSign: true,
                type: transaction.type,
              })}
            </span>
          </div>

          {transaction.note && (
            <span className="font-body-sm text-xs text-on-surface-variant/80 truncate">
              {transaction.note}
            </span>
          )}

          {/* Mobile-only property pills + action buttons row */}
          <div className="flex md:hidden items-center justify-between gap-2 mt-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Badge
                variant="secondary"
                className="h-5 px-2 rounded-md bg-surface-container text-on-surface font-label-xs text-[11px] font-medium border border-outline-variant/30"
              >
                {transaction.category}
              </Badge>
              <Badge
                variant="outline"
                className="h-5 px-2 rounded-md bg-surface-container-lowest text-on-surface-variant font-label-xs text-[11px] border-outline-variant/50"
              >
                {transaction.paymentMethod}
              </Badge>
            </div>

            {isGoalLinked ? (
              <Link
                href="/dashboard/savings-goals"
                className="min-h-9 px-2.5 py-1 rounded-md bg-surface-container text-primary font-label-xs text-[11px] flex items-center gap-1 hover:bg-surface-container-high transition-colors shrink-0"
              >
                <Target className="w-3 h-3" />
                <span>{t.GOAL_LINKED_BADGE}</span>
              </Link>
            ) : (
              <div className="flex items-center gap-0.5 shrink-0">
                {onEdit && !isTransferOrReconcile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.BTN_EDIT_TX.replace("{title}", transaction.title)}
                    onClick={() => onEdit(transaction)}
                    className="min-w-9 min-h-9 text-on-surface-variant hover:text-primary"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                )}
                {onDelete && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.BTN_DELETE_TX.replace("{title}", transaction.title)}
                    onClick={() => onDelete(transaction)}
                    className="min-w-9 min-h-9 text-on-surface-variant hover:text-error hover:bg-error-container/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cell 2 (Desktop): Category Property Pill */}
      <div className="hidden md:flex items-center min-w-0">
        <Badge
          variant="secondary"
          className="h-6 px-2.5 rounded-md bg-surface-container/80 text-on-surface font-label-xs text-xs font-medium border border-outline-variant/30 truncate max-w-full"
        >
          {transaction.category}
        </Badge>
      </div>

      {/* Cell 3 (Desktop): Wallet Property Pill */}
      <div className="hidden md:flex items-center min-w-0">
        <Badge
          variant="outline"
          className="h-6 px-2.5 rounded-md bg-surface-container-lowest text-on-surface-variant font-label-xs text-xs border-outline-variant/50 flex items-center gap-1.5 truncate max-w-full"
        >
          <Wallet className="w-3 h-3 text-on-surface-variant/70 shrink-0" />
          <span className="truncate">{transaction.paymentMethod}</span>
        </Badge>
      </div>

      {/* Cell 4 (Desktop): Right-aligned Tabular Amount */}
      <div className="hidden md:flex items-center justify-end">
        <span
          className={cn(
            "font-currency text-sm font-semibold tabular-nums",
            isIncome ? "text-primary" : "text-on-surface"
          )}
        >
          {formatCurrency(transaction.amount, {
            showDecimals: true,
            showSign: true,
            type: transaction.type,
          })}
        </span>
      </div>

      {/* Cell 5 (Desktop): Row Actions */}
      <div className="hidden md:flex items-center justify-end gap-1">
        {isGoalLinked ? (
          <Link
            href="/dashboard/savings-goals"
            className="min-h-8 px-2 py-1 rounded-md bg-surface-container/80 text-primary font-label-xs text-[11px] flex items-center gap-1 hover:bg-surface-container-high transition-colors whitespace-nowrap"
          >
            <Target className="w-3 h-3 shrink-0" />
            <span>{t.GOAL_LINKED_BADGE}</span>
          </Link>
        ) : (
          <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {onEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t.BTN_EDIT_TX.replace("{title}", transaction.title)}
                onClick={() => onEdit(transaction)}
                className="min-w-8 min-h-8 rounded-md text-on-surface-variant hover:text-primary hover:bg-surface-container"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t.BTN_DELETE_TX.replace("{title}", transaction.title)}
                onClick={() => onDelete(transaction)}
                className="min-w-8 min-h-8 rounded-md text-on-surface-variant hover:text-error hover:bg-error-container/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
