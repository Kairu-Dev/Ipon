"use client";
import { useState, useEffect } from "react";
import { CHAT_STRINGS as t } from "@/locale/chat";
import { PAYMENT_METHODS } from "@/constants/transactions";
import { RotateCcw, CheckCircle2 } from "lucide-react";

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
}

const SELECTABLE_ICONS = ["flight", "laptop_mac", "home", "favorite", "star", "redeem"];

/** Safely format a number with toLocaleString, returning fallback on bad input. */
function safeAmount(val: unknown): string {
  const num = Number(val);
  return isNaN(num) ? "—" : `₱${num.toLocaleString()}`;
}

const ACTION_LABELS: Record<
  string,
  {
    title: string | ((params: Record<string, unknown>) => string);
    icon: string;
    getDetails: (params: Record<string, unknown>) => string[];
  }
> = {
  addTransaction: {
    title: "Log this transaction?",
    icon: "receipt_long",
    getDetails: (p) => [
      (p.title as string) || "Untitled",
      `${safeAmount(p.amount)} · ${p.category || "—"}`,
      `Date: ${p.date || "Today"}`,
    ],
  },
  createGoal: {
    title: "Create savings goal?",
    icon: "flag",
    getDetails: (p) => [
      (p.name as string) || "Unnamed goal",
      `Target: ${safeAmount(p.targetAmount)}`,
      `Deadline: ${p.deadline || "None"}`,
    ],
  },
  contributeToGoal: {
    title: "Contribute to goal?",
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
}: ActionConfirmationCardProps) {
  const [selectedIcon, setSelectedIcon] = useState<string>(
    (action.params.icon as string) || "flight"
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>(
    (action.params.paymentMethod as string) || "Cash"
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
        <div className="chat-bubble-ai space-y-2">
          <p className="text-on-surface font-body-sm">{executedState.message}</p>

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
                  className="min-h-9 px-3 py-1.5 rounded-lg bg-surface-container-highest text-primary font-label-xs flex items-center gap-1.5 hover:bg-primary/10 transition-colors disabled:opacity-50"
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
    icon: "check_circle",
    getDetails: () => ["Unknown action"],
  };

  const title =
    typeof config.title === "function"
      ? config.title(action.params)
      : config.title;
  const details = config.getDetails(action.params);

  return (
    <div className="flex gap-3 max-w-[85%] self-start">
      <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0 mt-1">
        <span
          className="material-symbols-outlined text-on-primary-container text-sm"
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-hidden="true"
        >
          auto_awesome
        </span>
      </div>
      <div className="chat-bubble-ai">
        <p className="mb-2 text-on-surface">{title}</p>

        {/* Action details */}
        <ul className="list-disc list-inside space-y-1 text-sm mb-4">
          {details.map((detail, idx) => (
            <li key={idx}>{idx === 0 ? <strong>{detail}</strong> : detail}</li>
          ))}
        </ul>

        {/* Payment Method Selector (only for addTransaction) */}
        {action.actionType === "addTransaction" && (
          <div className="mb-4 bg-surface-container-low p-3 rounded-xl border border-surface-variant">
            <p className="text-xs font-label-md text-on-surface-variant mb-2">
              Payment Method
            </p>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setSelectedPaymentMethod(method)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-label-md transition-colors ${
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

        {/* Icon Selector (only for Create Goal or Custom Budget) */}
        {(action.actionType === "createGoal" ||
          (action.actionType === "setBudgetLimit" &&
            action.params.isNew === true)) && (
          <div className="mb-4 bg-surface-container-low p-3 rounded-xl border border-surface-variant">
            <p className="text-xs font-label-md text-on-surface-variant mb-2">
              Choose an Icon
            </p>
            <div className="flex gap-2">
              {SELECTABLE_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setSelectedIcon(ic)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                    selectedIcon === ic
                      ? "bg-primary text-on-primary"
                      : "bg-surface text-on-surface-variant hover:bg-surface-variant"
                  }`}
                  aria-label={`Select ${ic} icon`}
                >
                  <span
                    className="material-symbols-outlined text-[20px] leading-none"
                    aria-hidden="true"
                  >
                    {ic}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action block styled like the "Safe to Spend" block */}
        <div className="mt-3 p-3 bg-surface-container-highest rounded-lg border border-surface-variant flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined" aria-hidden="true">
              {config.icon}
            </span>
          </div>
          <div className="flex-1">
            <p className="font-label-md text-label-md text-on-surface">
              Confirm Action
            </p>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Tap Yes to proceed
            </p>
          </div>
        </div>

        {/* Confirm/Cancel buttons */}
        <div className="flex gap-3 mt-4">
          <button
            type="button"
            onClick={() => {
              if (
                action.actionType === "createGoal" ||
                (action.actionType === "setBudgetLimit" &&
                  action.params.isNew === true)
              ) {
                onConfirm({ icon: selectedIcon });
              } else if (action.actionType === "addTransaction") {
                onConfirm({ paymentMethod: selectedPaymentMethod });
              } else {
                onConfirm();
              }
            }}
            disabled={isExecuting}
            className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg font-label-md text-sm hover:bg-primary-container hover:text-on-primary-container transition-colors disabled:opacity-50"
          >
            <span
              className="material-symbols-outlined text-base"
              aria-hidden="true"
            >
              check
            </span>
            {isExecuting ? "Processing..." : t.CONFIRM_YES}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isExecuting}
            className="flex items-center gap-2 bg-surface-container text-on-surface-variant px-4 py-2 rounded-lg font-label-md text-sm hover:bg-surface-container-high transition-colors disabled:opacity-50"
          >
            <span
              className="material-symbols-outlined text-base"
              aria-hidden="true"
            >
              close
            </span>
            {t.CONFIRM_CANCEL}
          </button>
        </div>
      </div>
    </div>
  );
}
