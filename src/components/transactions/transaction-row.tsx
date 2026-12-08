"use client";

import { useState, useRef } from "react";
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
import { FieldInput } from "@/components/ui/field-input";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";

const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export type InlineTransactionPatch = Partial<
  Pick<Doc<"transactions">, "title" | "category" | "paymentMethod" | "amount">
>;

export function TransactionRow({
  transaction,
  customIcon,
  selected,
  categoryOptions,
  walletOptions,
  onToggleSelect,
  onInlineUpdate,
  onEdit,
  onDelete,
}: {
  transaction: Doc<"transactions">;
  customIcon?: string;
  selected?: boolean;
  categoryOptions?: string[];
  walletOptions?: string[];
  onToggleSelect?: (tx: Doc<"transactions">) => void;
  onInlineUpdate?: (
    tx: Doc<"transactions">,
    patch: InlineTransactionPatch
  ) => Promise<void>;
  onEdit?: (tx: Doc<"transactions">) => void;
  onDelete?: (tx: Doc<"transactions">) => void;
}) {
  const isIncome = transaction.type === "income";
  const isGoalLinked = Boolean(transaction.goalId);
  const entryKind = transaction.entryKind ?? "standard";
  const isTransferOrReconcile =
    entryKind === "transfer" || entryKind === "reconciliation";
  const canInlineEdit =
    Boolean(onInlineUpdate) && !isGoalLinked && !isTransferOrReconcile;

  const [editingField, setEditingField] = useState<"title" | "amount" | null>(null);
  const [draftTitle, setDraftTitle] = useState(transaction.title);
  const [draftAmount, setDraftAmount] = useState(String(transaction.amount));
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const cancelRef = useRef(false);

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

  const resolvedCategories =
    categoryOptions && categoryOptions.length > 0
      ? categoryOptions.includes(transaction.category)
        ? categoryOptions
        : [transaction.category, ...categoryOptions]
      : [transaction.category];

  const resolvedWallets =
    walletOptions && walletOptions.length > 0
      ? walletOptions.includes(transaction.paymentMethod)
        ? walletOptions
        : [transaction.paymentMethod, ...walletOptions]
      : [transaction.paymentMethod];

  const startTitleEdit = () => {
    if (!canInlineEdit) return;
    cancelRef.current = false;
    setInlineError(null);
    setDraftTitle(transaction.title);
    setEditingField("title");
  };

  const startAmountEdit = () => {
    if (!canInlineEdit) return;
    cancelRef.current = false;
    setInlineError(null);
    setDraftAmount(String(transaction.amount));
    setEditingField("amount");
  };

  const cancelEdit = () => {
    cancelRef.current = true;
    setEditingField(null);
    setInlineError(null);
    setDraftTitle(transaction.title);
    setDraftAmount(String(transaction.amount));
  };

  const commitTitle = async () => {
    if (cancelRef.current) {
      cancelRef.current = false;
      return;
    }
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setInlineError(t.INLINE_ERROR_TITLE);
      return;
    }
    setEditingField(null);
    setInlineError(null);
    if (trimmed === transaction.title || !onInlineUpdate) return;
    setIsSaving(true);
    try {
      await onInlineUpdate(transaction, { title: trimmed });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : t.INLINE_ERROR_TITLE);
    } finally {
      setIsSaving(false);
    }
  };

  const commitAmount = async () => {
    if (cancelRef.current) {
      cancelRef.current = false;
      return;
    }
    const parsed = parseFloat(draftAmount.trim());
    if (isNaN(parsed) || parsed <= 0) {
      setInlineError(t.INLINE_ERROR_AMOUNT);
      return;
    }
    setEditingField(null);
    setInlineError(null);
    if (parsed === transaction.amount || !onInlineUpdate) return;
    setIsSaving(true);
    try {
      await onInlineUpdate(transaction, { amount: parsed });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : t.INLINE_ERROR_AMOUNT);
    } finally {
      setIsSaving(false);
    }
  };

  const commitSelectField = async (
    field: "category" | "paymentMethod",
    value: string
  ) => {
    if (!canInlineEdit || !onInlineUpdate) return;
    if (transaction[field] === value) return;
    setInlineError(null);
    setIsSaving(true);
    try {
      await onInlineUpdate(transaction, { [field]: value });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={cn(
        "group relative grid grid-cols-1 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(120px,0.7fr)_88px] items-center gap-2 md:gap-3 px-3 sm:px-4 py-2.5 border-b border-outline-variant/25 last:border-b-0 transition-colors duration-150",
        selected
          ? "bg-primary/[0.06] hover:bg-primary/[0.09]"
          : "bg-surface-container-lowest hover:bg-surface-container-low/65",
        isSaving && "opacity-70"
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
            {canInlineEdit && editingField === "title" ? (
              <FieldInput
                type="text"
                autoFocus
                value={draftTitle}
                aria-label={t.INLINE_EDIT_TITLE_ARIA.replace("{title}", transaction.title)}
                onChange={(e) => {
                  setDraftTitle(e.target.value);
                  if (inlineError) setInlineError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void commitTitle();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    cancelEdit();
                  }
                }}
                onBlur={() => void commitTitle()}
                className="hidden md:block h-7 px-2 text-sm max-w-[240px]"
              />
            ) : canInlineEdit ? (
              <button
                type="button"
                onClick={startTitleEdit}
                aria-label={t.INLINE_EDIT_TITLE_ARIA.replace("{title}", transaction.title)}
                className="hidden md:inline-block font-body-sm text-sm font-medium text-on-surface truncate text-left rounded px-1 -mx-1 hover:bg-surface-container/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-text transition-colors"
              >
                {transaction.title}
              </button>
            ) : null}

            <span
              className={cn(
                "font-body-sm text-sm font-medium text-on-surface truncate",
                canInlineEdit && "md:hidden"
              )}
            >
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

          {inlineError && (
            <span role="alert" className="font-body-sm text-[11px] text-error mt-0.5">
              {inlineError}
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
                className="min-h-11 px-2.5 py-1 rounded-md bg-surface-container text-primary font-label-xs text-[11px] flex items-center gap-1 hover:bg-surface-container-high transition-colors shrink-0"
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
                    className="min-w-11 min-h-11 text-on-surface-variant hover:text-primary"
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
                    className="min-w-11 min-h-11 text-on-surface-variant hover:text-error hover:bg-error-container/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cell 2 (Desktop): Inline-Editable Category Pill */}
      <div className="hidden md:flex items-center min-w-0">
        {canInlineEdit ? (
          <select
            data-testid="inline-category-select"
            aria-label={t.INLINE_EDIT_CATEGORY_ARIA.replace("{title}", transaction.title)}
            value={transaction.category}
            disabled={isSaving}
            onChange={(e) => void commitSelectField("category", e.target.value)}
            className="h-7 max-w-full rounded-md bg-surface-container/80 hover:bg-surface-container text-on-surface font-label-xs text-xs font-medium border border-outline-variant/35 px-2 pr-6 truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors"
          >
            {resolvedCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        ) : (
          <Badge
            variant="secondary"
            className="h-6 px-2.5 rounded-md bg-surface-container/80 text-on-surface font-label-xs text-xs font-medium border border-outline-variant/30 truncate max-w-full"
          >
            {transaction.category}
          </Badge>
        )}
      </div>

      {/* Cell 3 (Desktop): Inline-Editable Wallet Pill */}
      <div className="hidden md:flex items-center min-w-0">
        {canInlineEdit ? (
          <div className="relative flex items-center max-w-full">
            <Wallet
              className="w-3 h-3 text-on-surface-variant/70 pointer-events-none absolute left-2"
              aria-hidden="true"
            />
            <select
              data-testid="inline-wallet-select"
              aria-label={t.INLINE_EDIT_WALLET_ARIA.replace("{title}", transaction.title)}
              value={transaction.paymentMethod}
              disabled={isSaving}
              onChange={(e) => void commitSelectField("paymentMethod", e.target.value)}
              className="h-7 max-w-full rounded-md bg-surface-container-lowest hover:bg-surface-container-low text-on-surface-variant font-label-xs text-xs border border-outline-variant/50 pl-6 pr-5 truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors"
            >
              {resolvedWallets.map((wallet) => (
                <option key={wallet} value={wallet}>
                  {wallet}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <Badge
            variant="outline"
            className="h-6 px-2.5 rounded-md bg-surface-container-lowest text-on-surface-variant font-label-xs text-xs border-outline-variant/50 flex items-center gap-1.5 truncate max-w-full"
          >
            <Wallet className="w-3 h-3 text-on-surface-variant/70 shrink-0" />
            <span className="truncate">{transaction.paymentMethod}</span>
          </Badge>
        )}
      </div>

      {/* Cell 4 (Desktop): Inline-Editable Tabular Amount */}
      <div className="hidden md:flex items-center justify-end">
        {canInlineEdit && editingField === "amount" ? (
          <FieldInput
            type="number"
            step="0.01"
            min="0.01"
            autoFocus
            value={draftAmount}
            aria-label={t.INLINE_EDIT_AMOUNT_ARIA.replace("{title}", transaction.title)}
            onChange={(e) => {
              setDraftAmount(e.target.value);
              if (inlineError) setInlineError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void commitAmount();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelEdit();
              }
            }}
            onBlur={() => void commitAmount()}
            className="h-7 w-24 px-2 text-right font-currency text-sm font-semibold tabular-nums"
          />
        ) : canInlineEdit ? (
          <button
            type="button"
            onClick={startAmountEdit}
            aria-label={t.INLINE_EDIT_AMOUNT_ARIA.replace("{title}", transaction.title)}
            className={cn(
              "font-currency text-sm font-semibold tabular-nums rounded px-1.5 py-0.5 -mx-1.5 hover:bg-surface-container/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-text transition-colors",
              isIncome ? "text-primary" : "text-on-surface"
            )}
          >
            {formatCurrency(transaction.amount, {
              showDecimals: true,
              showSign: true,
              type: transaction.type,
            })}
          </button>
        ) : (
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
        )}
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
            {onEdit && !isTransferOrReconcile && (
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
