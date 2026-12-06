"use client";

import { useUIStore } from "@/store/ui-store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contributeGoalSchema, ContributeGoalInput } from "@/lib/validation";
import { GOAL_ICON_MAP } from "@/constants/goals";
import { formatCurrency } from "@/lib/formatters";
import { GOALS_STRINGS as t } from "@/locale/goals";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { PlusCircle, ArrowDownLeft, Wallet, History } from "lucide-react";

export function ContributeGoalSheet() {
  const isContributeGoalPanelOpen = useUIStore((s) => s.isContributeGoalPanelOpen);
  const setContributeGoalPanelOpen = useUIStore((s) => s.setContributeGoalPanelOpen);
  const contributeGoalMode = useUIStore((s) => s.contributeGoalMode);
  const setContributeGoalMode = useUIStore((s) => s.setContributeGoalMode);
  const contributeGoalPresetAmount = useUIStore(
    (s) => s.contributeGoalPresetAmount
  );
  const selectedGoalId = useUIStore((s) => s.selectedGoalId);

  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const currentMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const localDate = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const goal = useQuery(api.goals.getGoal, selectedGoalId ? { id: selectedGoalId } : "skip");
  const history = useQuery(api.goals.getGoalHistory, selectedGoalId ? { goalId: selectedGoalId } : "skip");
  const totals = useQuery(api.transactions.getTotals, { month: currentMonth });
  const contribute = useMutation(api.goals.contributeToGoal);
  const withdraw = useMutation(api.goals.withdrawFromGoal);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [withdrawNote, setWithdrawNote] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<ContributeGoalInput>({
    resolver: zodResolver(contributeGoalSchema),
    defaultValues: { amount: undefined, date: localDate },
  });

  const amountValue = useWatch({ control, name: "amount" });
  const isWithdraw = contributeGoalMode === "withdraw";

  useEffect(() => {
    if (
      isContributeGoalPanelOpen &&
      contributeGoalPresetAmount !== null &&
      contributeGoalPresetAmount > 0
    ) {
      setValue("amount", contributeGoalPresetAmount, { shouldValidate: true });
    }
  }, [isContributeGoalPanelOpen, contributeGoalPresetAmount, setValue]);

  const handleOpenChange = (open: boolean) => {
    setContributeGoalPanelOpen(open);
    if (!open) {
      reset({ amount: undefined, date: localDate });
      setWithdrawNote("");
      setServerError(null);
    }
  };

  const onSubmit = async (data: ContributeGoalInput) => {
    if (!selectedGoalId || !goal) return;
    setServerError(null);

    if (isWithdraw && data.amount > goal.savedAmount) {
      setServerError(t.ERR_OVER_WITHDRAWAL);
      return;
    }

    try {
      setIsSubmitting(true);
      if (isWithdraw) {
        await withdraw({
          goalId: selectedGoalId,
          amount: data.amount,
          date: data.date,
          note: withdrawNote.trim() || undefined,
        });
      } else {
        await contribute({
          goalId: selectedGoalId,
          amount: data.amount,
          date: data.date,
        });
      }
      reset({ amount: undefined, date: localDate });
      setWithdrawNote("");
      setContributeGoalPanelOpen(false);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : isWithdraw
            ? "Failed to withdraw"
            : "Failed to contribute"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickAdd = (amount: number) => {
    setValue("amount", amount, { shouldValidate: true });
    setServerError(null);
  };

  if (goal === undefined || totals === undefined) {
    return (
      <Sheet open={isContributeGoalPanelOpen} onOpenChange={handleOpenChange}>
        <SheetContent className="w-full max-w-[440px] sm:max-w-[440px] p-0 bg-surface-container-lowest border-l border-outline-variant flex flex-col justify-center">
          <div className="p-8 text-center text-secondary font-body-base">Loading...</div>
        </SheetContent>
      </Sheet>
    );
  }

  if (goal === null) {
    return (
      <Sheet open={isContributeGoalPanelOpen} onOpenChange={handleOpenChange}>
        <SheetContent className="w-full max-w-[440px] sm:max-w-[440px] p-0 bg-surface-container-lowest border-l border-outline-variant flex flex-col justify-center">
          <div className="p-8 text-center text-on-surface-variant font-body-base">Goal not found or access revoked.</div>
        </SheetContent>
      </Sheet>
    );
  }

  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const Icon = GOAL_ICON_MAP[goal.icon as keyof typeof GOAL_ICON_MAP] || GOAL_ICON_MAP["star"];
  const isOverWithdraw = isWithdraw && Boolean(amountValue) && amountValue > goal.savedAmount;

  return (
    <Sheet open={isContributeGoalPanelOpen} onOpenChange={handleOpenChange}>
      <SheetContent className="w-full max-w-[440px] sm:max-w-[440px] p-0 bg-surface-container-lowest border-l border-outline-variant flex flex-col">
        <SheetHeader className="px-6 py-4 border-b border-outline-variant bg-surface-container-lowest text-left space-y-3">
          <SheetTitle className="font-h2 text-h2 text-on-surface">
            {isWithdraw ? t.PANEL_TITLE_WITHDRAW : t.PANEL_TITLE}
          </SheetTitle>

          {/* Contribute / Withdraw Mode Switcher */}
          <div className="flex p-1 bg-surface-container rounded-xl border border-outline-variant/40">
            <button
              type="button"
              onClick={() => {
                setContributeGoalMode("contribute");
                setServerError(null);
              }}
              className={`flex-1 min-h-10 py-1.5 rounded-lg font-label-md transition-colors ${
                !isWithdraw
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {t.TAB_CONTRIBUTE}
            </button>
            <button
              type="button"
              onClick={() => {
                setContributeGoalMode("withdraw");
                setServerError(null);
              }}
              className={`flex-1 min-h-10 py-1.5 rounded-lg font-label-md transition-colors ${
                isWithdraw
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {t.TAB_WITHDRAW}
            </button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Target Goal Summary Card */}
          <div className="bg-surface-container-low rounded-xl p-5 border border-outline-variant/50">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-14 h-14 rounded-full bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-primary shadow-sm">
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-h3 text-h3 text-on-surface">{goal.name}</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Target Amount: {formatCurrency(goal.targetAmount)}
                </p>
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/30 flex justify-between items-center">
              <div>
                <p className="font-label-xs text-label-xs text-on-surface-variant mb-1 uppercase tracking-wider">
                  {t.LABEL_CURRENT_BALANCE}
                </p>
                <p className="font-currency text-currency text-on-surface">
                  {formatCurrency(goal.savedAmount, { showDecimals: true })}
                </p>
              </div>
              <div className="text-right">
                <p className="font-label-xs text-label-xs text-on-surface-variant mb-1 uppercase tracking-wider">
                  {t.LABEL_REMAINING}
                </p>
                <p className="font-currency text-currency text-primary">
                  {formatCurrency(remaining, { showDecimals: true })}
                </p>
              </div>
            </div>
          </div>

          <form id="contribute-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {(serverError || isOverWithdraw) && (
              <div role="alert" className="text-error text-sm font-medium">
                {serverError || t.ERR_OVER_WITHDRAWAL}
              </div>
            )}

            <div>
              <label className="block font-label-md text-label-md text-on-surface mb-2" htmlFor="amount">
                {isWithdraw ? t.LABEL_AMOUNT_TO_WITHDRAW : t.LABEL_AMOUNT_TO_ADD}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="font-currency text-currency text-on-surface-variant">₱</span>
                </div>
                <input
                  {...register("amount", {
                    setValueAs: (v) => {
                      if (v === "") return undefined;
                      const n = Number(v);
                      return isNaN(n) ? undefined : n;
                    },
                  })}
                  className={cn(
                    "block w-full pl-10 pr-4 py-4 bg-surface-container-lowest border rounded-xl font-currency text-currency text-on-surface placeholder-outline-variant focus:ring-2 focus:ring-primary focus:border-primary transition-shadow outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                    errors.amount || isOverWithdraw ? "border-error focus:ring-error" : "border-outline-variant"
                  )}
                  id="amount"
                  placeholder="0.00"
                  type="number"
                  step="any"
                />
              </div>
              {errors.amount && <p className="text-error text-xs mt-1">{errors.amount.message}</p>}
            </div>

            {isWithdraw && (
              <div>
                <label className="block font-label-md text-label-md text-on-surface mb-1.5" htmlFor="withdraw-note">
                  {t.LABEL_WITHDRAW_NOTE}
                </label>
                <input
                  id="withdraw-note"
                  type="text"
                  value={withdrawNote}
                  onChange={(e) => setWithdrawNote(e.target.value)}
                  placeholder={t.PLACEHOLDER_WITHDRAW_NOTE}
                  maxLength={120}
                  className="w-full min-h-11 px-3.5 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-on-surface"
                />
              </div>
            )}

            <div className="flex gap-3 pt-1">
              {[500, 1000, 5000].map((val) => (
                <button
                  key={val}
                  onClick={() => handleQuickAdd(val)}
                  className={cn(
                    "flex-1 py-2 px-3 rounded-lg font-label-md text-label-md transition-colors border",
                    amountValue === val
                      ? "bg-surface-container-high border-primary text-primary"
                      : "bg-surface-container-lowest border-outline-variant text-on-surface hover:bg-surface-container"
                  )}
                  type="button"
                >
                  {isWithdraw ? `-${formatCurrency(val)}` : `+${formatCurrency(val)}`}
                </button>
              ))}
            </div>
            <input type="hidden" {...register("date")} />
          </form>

          {/* Show warning when contribution would exceed available balance */}
          {!isWithdraw && amountValue > 0 && totals && amountValue > totals.remainingBalance && (
            <div className="flex items-start gap-2 p-3 bg-error-container rounded-lg border border-error/20">
              <span className="material-symbols-outlined text-error text-sm mt-0.5">warning</span>
              <p className="font-body-sm text-body-sm text-error">
                {t.WARNING_EXCEEDS_BALANCE_1}
                {formatCurrency(amountValue - totals.remainingBalance)}
                {t.WARNING_EXCEEDS_BALANCE_2}
              </p>
            </div>
          )}

          {/* Account display */}
          <div className="space-y-2 pt-3 border-t border-outline-variant/30">
            <p className="block font-label-md text-label-md text-on-surface">
              {isWithdraw ? t.LABEL_TO_ACCOUNT : t.LABEL_FROM_ACCOUNT}
            </p>
            <div className="w-full flex items-center justify-between p-3.5 bg-surface-container-lowest border border-outline-variant rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-primary">
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <p className="font-label-md text-label-md text-on-surface">{t.MAIN_SAVINGS}</p>
                  <p className="font-label-xs text-label-xs text-on-surface-variant mt-0.5">
                    {t.LABEL_AVAILABLE}: {formatCurrency(totals.remainingBalance, { showDecimals: true })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Per-Goal Contribution & Withdrawal History */}
          <div className="space-y-3 pt-4 border-t border-outline-variant/30">
            <h4 className="font-label-md text-on-surface flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              {t.HISTORY_TITLE}
            </h4>
            {!history || history.length === 0 ? (
              <p className="font-body-sm text-on-surface-variant text-xs py-2">
                {t.HISTORY_EMPTY}
              </p>
            ) : (
              <div className="divide-y divide-outline-variant/25 border border-outline-variant/40 rounded-xl overflow-hidden bg-surface-container-lowest">
                {history.map((item) => (
                  <div
                    key={String(item._id)}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-label-md text-on-surface text-xs truncate">
                        {item.kind === "withdrawal"
                          ? t.HISTORY_WITHDRAWAL
                          : t.HISTORY_CONTRIBUTION}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                      <p className="font-label-xs text-on-surface-variant text-[11px]">
                        {item.date}
                      </p>
                    </div>
                    <span
                      className={`font-label-md text-xs shrink-0 ${
                        item.kind === "withdrawal" ? "text-warning" : "text-primary"
                      }`}
                    >
                      {item.kind === "withdrawal" ? "-" : "+"}
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-outline-variant bg-surface-container-lowest mt-auto">
          <button
            form="contribute-form"
            type="submit"
            disabled={isSubmitting || !amountValue || amountValue <= 0 || isOverWithdraw}
            className="w-full bg-primary text-on-primary font-label-md text-label-md py-4 rounded-xl shadow-sm hover:bg-primary-container focus:ring-4 focus:ring-primary/20 transition-all active:scale-[0.98] flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isWithdraw ? (
              <ArrowDownLeft className="w-5 h-5" />
            ) : (
              <PlusCircle className="w-5 h-5" />
            )}
            {isSubmitting
              ? "Processing..."
              : isWithdraw
                ? t.BTN_WITHDRAW_FUNDS
                : t.BTN_ADD_CONTRIBUTION}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
