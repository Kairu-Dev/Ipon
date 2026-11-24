import Link from "next/link";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/transactions";
import { ICON_MAP } from "@/constants/icons";
import { MoreHorizontal, Pencil, Trash2, Target } from "lucide-react";
import { Doc } from "@convex/_generated/dataModel";
import { formatCurrency } from "@/lib/formatters";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";

/** All categories merged so we can look up icon metadata by value. */
const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

/**
 * Renders a single transaction row with optional bulk-select checkbox, icon,
 * title, category, amount, and edit/delete actions (or a link to Savings Goals when goal-linked).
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

  const categoryMeta = ALL_CATEGORIES.find((c) => c.value === transaction.category);
  const iconKey = customIcon ?? categoryMeta?.icon;
  const Icon = ICON_MAP[iconKey as keyof typeof ICON_MAP] ?? MoreHorizontal;

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 py-3.5 hover:bg-surface-container-low transition-colors group border-b border-surface-container last:border-0">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {!isGoalLinked && onToggleSelect && (
          <label className="min-w-11 min-h-11 flex items-center justify-center cursor-pointer shrink-0 -ml-2">
            <input
              type="checkbox"
              checked={Boolean(selected)}
              onChange={() => onToggleSelect(transaction)}
              aria-label={t.ARIA_SELECT_TX.replace("{title}", transaction.title)}
              className="w-5 h-5 accent-primary rounded cursor-pointer"
            />
          </label>
        )}

        <div
          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 ${
            isIncome
              ? "bg-primary-fixed text-on-primary-fixed"
              : "bg-tertiary-fixed text-on-tertiary-fixed"
          }`}
        >
          <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-body-base text-body-base font-semibold text-on-surface truncate">
            {transaction.title}
          </span>
          <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
            {transaction.category} • {transaction.paymentMethod}
            {transaction.note ? ` • ${transaction.note}` : ""}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:gap-3 shrink-0 ml-auto">
        <span
          className={`font-currency text-currency ${
            isIncome ? "text-primary" : "text-error"
          }`}
        >
          {formatCurrency(transaction.amount, {
            showDecimals: true,
            showSign: true,
            type: transaction.type,
          })}
        </span>

        {isGoalLinked ? (
          <Link
            href="/dashboard/savings-goals"
            className="min-h-11 px-3 py-1.5 rounded-xl bg-surface-container text-primary font-label-xs flex items-center gap-1.5 hover:bg-surface-container-high transition-colors"
          >
            <Target className="w-3.5 h-3.5" />
            <span>{t.GOAL_LINKED_BADGE}</span>
          </Link>
        ) : (
          <div className="flex items-center gap-1">
            {onEdit && (
              <button
                type="button"
                aria-label={t.BTN_EDIT_TX.replace("{title}", transaction.title)}
                onClick={() => onEdit(transaction)}
                className="min-w-11 min-h-11 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                aria-label={t.BTN_DELETE_TX.replace("{title}", transaction.title)}
                onClick={() => onDelete(transaction)}
                className="min-w-11 min-h-11 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/30 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
