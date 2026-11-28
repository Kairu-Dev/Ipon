"use client";
// src/components/chat/action-confirmation-card.tsx
// Google A2UI (Agent-to-UI) Modal Surface & Compact Stream Status Card for agentic actions.
import { useState, useEffect } from "react";
import { CHAT_STRINGS as t } from "@/locale/chat";
import {
  PAYMENT_METHODS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "@/constants/transactions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Check,
  X,
  SlidersHorizontal,
} from "lucide-react";

const UNDO_EXPIRY_MS = 5 * 60 * 1000;

interface PendingAction {
  actionType: string;
  params: Record<string, unknown>;
}

export interface ExecutedChatActionState {
  message: string;
  createdAt: number;
  undone?: boolean;
  undoError?: string | null;
}

interface ActionConfirmationCardProps {
  action: PendingAction;
  onConfirm: (overrides?: Record<string, unknown>) => void;
  onCancel: () => void;
  isExecuting: boolean;
  executedState?: ExecutedChatActionState | null;
  onUndo?: () => void;
  isUndoing?: boolean;
  /** Default true: opens the Google A2UI modal dialog for pending agent actions. */
  defaultModalOpen?: boolean;
}

const SELECTABLE_ICONS = ["flight", "laptop_mac", "home", "favorite", "star", "redeem"];

function safeAmount(val: unknown): string {
  const num = Number(val);
  return isNaN(num) ? "—" : `₱${num.toLocaleString("en-PH")}`;
}

const ACTION_LABELS: Record<
  string,
  {
    title: string | ((params: Record<string, unknown>) => string);
    subtitle: string;
    icon: string;
    getDetails: (params: Record<string, unknown>) => string[];
  }
> = {
  addTransaction: {
    title: "Log this transaction?",
    subtitle: "Google A2UI Agentic Transaction Surface · Review or edit before saving",
    icon: "receipt_long",
    getDetails: (p) => [
      (p.title as string) || "Untitled",
      `${safeAmount(p.amount)} · ${p.category || "—"}`,
      `Date: ${p.date || "Today"}`,
    ],
  },
  createGoal: {
    title: "Create savings goal?",
    subtitle: "Google A2UI Agentic Goal Surface · Review target and deadline",
    icon: "flag",
    getDetails: (p) => [
      (p.name as string) || "Unnamed goal",
      `Target: ${safeAmount(p.targetAmount)}`,
      `Deadline: ${p.deadline || "None"}`,
    ],
  },
  contributeToGoal: {
    title: "Contribute to goal?",
    subtitle: "Google A2UI Agentic Contribution Surface · Review deposit details",
    icon: "savings",
    getDetails: (p) => [
      (p.goalName as string) || "Unnamed goal",
      `${safeAmount(p.amount)} contribution`,
    ],
  },
  setBudgetLimit: {
    title: (params) =>
      params.isNew === true
        ? "Create new budget category?"
        : "Update budget limit?",
    subtitle: "Google A2UI Agentic Budget Surface · Review monthly limit",
    icon: "tune",
    getDetails: (p) => [
      (p.category as string) || "—",
      `Monthly limit: ${safeAmount(p.limit)}`,
      ...(p.description ? [`Description: ${p.description}`] : []),
    ],
  },
};

export function ActionConfirmationCard({
  action,
  onConfirm,
  onCancel,
  isExecuting,
  executedState,
  onUndo,
  isUndoing = false,
  defaultModalOpen = true,
}: ActionConfirmationCardProps) {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(defaultModalOpen);
  const [selectedIcon, setSelectedIcon] = useState<string>(
    (action.params.icon as string) || "flight"
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>(
    (action.params.paymentMethod as string) || "Cash"
  );
  const [editedTitle, setEditedTitle] = useState<string>(
    String(action.params.title ?? action.params.name ?? action.params.category ?? "")
  );
  const [editedAmount, setEditedAmount] = useState<string>(
    String(
      action.params.amount ??
        action.params.targetAmount ??
        action.params.limit ??
        ""
    )
  );
  const [editedCategory, setEditedCategory] = useState<string>(
    String(action.params.category ?? "Food & Dining")
  );
  const [editedDate, setEditedDate] = useState<string>(
    String(
      action.params.date ??
        action.params.deadline ??
        new Date().toISOString().slice(0, 10)
    )
  );
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!executedState || executedState.undone) return;
    const remaining = executedState.createdAt + UNDO_EXPIRY_MS - Date.now();
    if (remaining <= 0) {
      const immediate = setTimeout(() => setNowTs(Date.now()), 0);
      return () => clearTimeout(immediate);
    }

    const timer = setTimeout(() => {
      setNowTs(Date.now());
    }, remaining + 20);
    return () => clearTimeout(timer);
  }, [executedState]);

  if (executedState) {
    const isExpired = nowTs - executedState.createdAt >= UNDO_EXPIRY_MS;

    return (
      <div className="flex gap-3 max-w-[85%] self-start">
        <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0 mt-1">
          <CheckCircle2 className="w-4 h-4 text-on-primary-container" />
        </div>
        <div className="chat-bubble-ai space-y-2.5 border-primary/25 bg-surface-container-lowest shadow-sm">
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-xs text-[10px] font-bold uppercase tracking-wider">
              A2UI Executed
            </span>
          </div>
          <p className="text-on-surface font-body-sm font-semibold">
            {executedState.message}
          </p>

          {executedState.undoError && (
            <p role="alert" className="text-error font-label-xs">
              {executedState.undoError}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            {executedState.undone ? (
              <span className="font-label-xs text-on-surface-variant italic">
                {t.STATUS_UNDONE}
              </span>
            ) : isExpired ? (
              <span className="font-label-xs text-on-surface-variant">
                {t.STATUS_UNDO_EXPIRED}
              </span>
            ) : (
              onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={isUndoing}
                  className="min-h-9 px-3 py-1.5 rounded-xl bg-surface-container text-primary font-label-xs font-bold flex items-center gap-1.5 hover:bg-primary/10 transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.BTN_UNDO_ACTION}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  const config = ACTION_LABELS[action.actionType] || {
    title: "Confirm action?",
    subtitle: "Google A2UI Agentic Action Surface",
    icon: "check_circle",
    getDetails: () => ["Unknown action"],
  };

  const title =
    typeof config.title === "function"
      ? config.title(action.params)
      : config.title;
  const details = config.getDetails(action.params);

  const txType = (action.params.type as "income" | "expense") || "expense";
  const categoryOptions =
    txType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleConfirmWithOverrides = () => {
    const parsedNum = parseFloat(editedAmount);
    const validAmount =
      !isNaN(parsedNum) && parsedNum > 0 ? parsedNum : undefined;

    if (action.actionType === "addTransaction") {
      onConfirm({
        title: editedTitle.trim() || action.params.title,
        ...(validAmount ? { amount: validAmount } : {}),
        category: editedCategory || action.params.category,
        paymentMethod: selectedPaymentMethod,
        date: editedDate || action.params.date,
      });
      return;
    }

    if (action.actionType === "createGoal") {
      onConfirm({
        name: editedTitle.trim() || action.params.name,
        ...(validAmount ? { targetAmount: validAmount } : {}),
        deadline: editedDate || action.params.deadline,
        icon: selectedIcon,
      });
      return;
    }

    if (action.actionType === "setBudgetLimit") {
      onConfirm({
        category: editedTitle.trim() || action.params.category,
        ...(validAmount ? { limit: validAmount } : {}),
        ...(action.params.isNew === true ? { icon: selectedIcon } : {}),
      });
      return;
    }

    if (action.actionType === "contributeToGoal") {
      onConfirm({
        ...(validAmount ? { amount: validAmount } : {}),
        date: editedDate || action.params.date,
      });
      return;
    }

    onConfirm();
  };

  return (
    <>
      {/* Inline Stream Pill Card (Allows reopening the A2UI Modal or confirming directly) */}
      <div
        data-testid="a2ui-stream-card"
        className="flex gap-3 max-w-[90%] sm:max-w-[85%] self-start"
      >
        <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0 mt-1">
          <Sparkles className="w-4 h-4 text-on-primary-container" />
        </div>
        <div className="chat-bubble-ai bg-surface-container-lowest border-primary/30 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-label-xs text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Google A2UI Action
            </span>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="font-label-xs text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              <SlidersHorizontal className="w-3 h-3" />
              Open A2UI Modal
            </button>
          </div>

          <p className="font-h3 text-base font-bold text-on-surface">{title}</p>

          <ul className="list-disc list-inside space-y-1 text-sm font-medium text-on-surface-variant">
            {details.map((detail, idx) => (
              <li key={idx}>
                {idx === 0 ? (
                  <strong className="font-bold text-on-surface">{detail}</strong>
                ) : (
                  detail
                )}
              </li>
            ))}
          </ul>

          {/* Inline Payment Method Quick-Pills (addTransaction) */}
          {action.actionType === "addTransaction" && (
            <div className="bg-surface-container-low/70 p-2.5 rounded-xl border border-outline-variant/40">
              <p className="text-xs font-label-md font-bold text-on-surface-variant mb-1.5">
                Payment Method
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setSelectedPaymentMethod(method)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-label-md font-semibold transition-colors ${
                      selectedPaymentMethod === method
                        ? "bg-primary text-on-primary"
                        : "bg-surface text-on-surface-variant hover:bg-surface-variant"
                    }`}
                    aria-label={`Select ${method}`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Inline Icon Selector (Create Goal or Custom Budget) */}
          {(action.actionType === "createGoal" ||
            (action.actionType === "setBudgetLimit" &&
              action.params.isNew === true)) && (
            <div className="bg-surface-container-low/70 p-2.5 rounded-xl border border-outline-variant/40">
              <p className="text-xs font-label-md font-bold text-on-surface-variant mb-1.5">
                Choose an Icon
              </p>
              <div className="flex gap-1.5">
                {SELECTABLE_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setSelectedIcon(ic)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      selectedIcon === ic
                        ? "bg-primary text-on-primary"
                        : "bg-surface text-on-surface-variant hover:bg-surface-variant"
                    }`}
                    aria-label={`Select ${ic} icon`}
                  >
                    <span
                      className="material-symbols-outlined text-[18px] leading-none"
                      aria-hidden="true"
                    >
                      {ic}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleConfirmWithOverrides}
              disabled={isExecuting}
              className="min-h-10 flex items-center gap-1.5 bg-primary text-on-primary px-4 py-2 rounded-xl font-label-md text-xs sm:text-sm font-bold hover:bg-primary-container transition-colors disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {isExecuting ? "Processing..." : t.CONFIRM_YES}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={isExecuting}
              className="min-h-10 flex items-center gap-1.5 bg-surface-container text-on-surface-variant px-4 py-2 rounded-xl font-label-md text-xs sm:text-sm font-bold hover:bg-surface-container-high transition-colors disabled:opacity-50"
            >
              <X className="w-4 h-4" />
              {t.CONFIRM_CANCEL}
            </button>
          </div>
        </div>
      </div>

      {/* Google A2UI (Agent-to-UI) Interactive Modal Surface */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent
          data-testid="a2ui-action-modal"
          className="sm:max-w-md bg-surface-container-lowest p-0 overflow-hidden border border-outline-variant/60 rounded-t-3xl sm:rounded-3xl shadow-2xl gap-0"
        >
          <DialogHeader className="px-6 pr-12 py-4 border-b border-outline-variant/40 bg-gradient-to-r from-primary/[0.08] via-surface-container-low to-surface-container-lowest">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label-xs text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                Google A2UI Surface
              </span>
            </div>
            <DialogTitle className="font-h2 text-lg font-extrabold text-on-surface">
              {title}
            </DialogTitle>
            <DialogDescription className="font-body-sm text-xs text-on-surface-variant">
              {config.subtitle}
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-4 overflow-y-auto max-h-[65dvh]">
            {/* Editable A2UI Fields */}
            {action.actionType !== "contributeToGoal" && (
              <div className="space-y-1">
                <label className="font-label-xs text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  {action.actionType === "setBudgetLimit"
                    ? "Category"
                    : action.actionType === "createGoal"
                      ? "Goal Name"
                      : "Title"}
                </label>
                <input
                  type="text"
                  aria-label="A2UI Action Title"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="w-full min-h-11 px-3.5 py-2 rounded-xl bg-surface border border-outline-variant font-body-sm text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-label-xs text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  {action.actionType === "setBudgetLimit"
                    ? "Monthly Limit (₱)"
                    : action.actionType === "createGoal"
                      ? "Target Amount (₱)"
                      : "Amount (₱)"}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  aria-label="A2UI Action Amount"
                  value={editedAmount}
                  onChange={(e) => setEditedAmount(e.target.value)}
                  className="w-full min-h-11 px-3.5 py-2 rounded-xl bg-surface border border-outline-variant font-currency text-base font-extrabold text-primary tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              {action.actionType !== "setBudgetLimit" && (
                <div className="space-y-1">
                  <label className="font-label-xs text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                    {action.actionType === "createGoal" ? "Target Deadline" : "Date"}
                  </label>
                  <input
                    type="date"
                    aria-label="A2UI Action Date"
                    value={editedDate}
                    onChange={(e) => setEditedDate(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl bg-surface border border-outline-variant font-body-sm text-xs font-bold text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
              )}
            </div>

            {action.actionType === "addTransaction" && (
              <div className="space-y-1">
                <label className="font-label-xs text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  Category
                </label>
                <select
                  aria-label="A2UI Transaction Category"
                  value={editedCategory}
                  onChange={(e) => setEditedCategory(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 rounded-xl bg-surface border border-outline-variant font-body-sm text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                >
                  {categoryOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {action.actionType === "addTransaction" && (
              <div className="space-y-1.5">
                <label className="font-label-xs text-xs font-bold text-on-surface-variant uppercase tracking-wider block">
                  Wallet / Payment Method
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={`modal-pm-${method}`}
                      type="button"
                      onClick={() => setSelectedPaymentMethod(method)}
                      className={`min-h-9 px-3 py-1.5 rounded-xl text-xs font-label-md font-bold transition-colors ${
                        selectedPaymentMethod === method
                          ? "bg-primary text-on-primary shadow-2xs"
                          : "bg-surface-container-low text-on-surface-variant border border-outline-variant/50 hover:bg-surface-container"
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 sm:px-6 sm:py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-outline-variant/40 bg-surface-container-low/50 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                onCancel();
              }}
              disabled={isExecuting}
              className="min-h-11 px-4 py-2.5 rounded-xl border border-outline-variant bg-white text-on-surface font-label-md text-sm font-bold hover:bg-surface-container-low transition-colors disabled:opacity-50"
            >
              {t.CONFIRM_CANCEL}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                handleConfirmWithOverrides();
              }}
              disabled={isExecuting}
              className="min-h-11 px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-sm font-bold shadow-sm hover:bg-primary-container transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {isExecuting ? "Processing..." : t.CONFIRM_YES}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
