"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import { CheckCircle2, Sparkles, Wallet, Target } from "lucide-react";

export function OnboardingSheet() {
  const currentUser = useQuery(api.users.getCurrentUser);
  const completeOnboarding = useMutation(api.users.completeOnboarding);
  const setBudgetLimit = useMutation(api.budgets.setBudgetLimit);
  const createGoal = useMutation(api.goals.createGoal);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paydayCycle, setPaydayCycle] = useState<string>("1st & 15th");
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<string>("GCash");
  const [starterBudget, setStarterBudget] = useState<string>("");
  const [starterGoalName, setStarterGoalName] = useState<string>("");
  const [starterGoalAmount, setStarterGoalAmount] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Only show onboarding to brand-new sign-ups whose onboardingStatus is explicitly "pending"
  if (!currentUser || currentUser.onboardingStatus !== "pending") {
    return null;
  }

  const handleSkip = async () => {
    setIsSubmitting(true);
    try {
      await completeOnboarding({});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    try {
      const today = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const currentMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
      const todayStr = `${currentMonth}-${pad(today.getDate())}`;
      const nextYearStr = `${today.getFullYear() + 1}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

      const budgetVal = parseFloat(starterBudget);
      if (!isNaN(budgetVal) && budgetVal > 0 && setBudgetLimit) {
        await setBudgetLimit({
          month: currentMonth,
          category: "Food & Dining",
          monthlyLimit: budgetVal,
          icon: "utensils",
        }).catch(() => {});
      }

      const goalVal = parseFloat(starterGoalAmount);
      if (starterGoalName.trim() && !isNaN(goalVal) && goalVal > 0 && createGoal) {
        await createGoal({
          name: starterGoalName.trim(),
          icon: "star",
          targetAmount: goalVal,
          initialDeposit: 0,
          deadline: nextYearStr,
          date: todayStr,
        }).catch(() => {});
      }

      await completeOnboarding({
        paydayCycle,
        defaultPaymentMethod,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={(open) => { if (!open) void handleSkip(); }}>
      <DialogContent className="sm:max-w-md bg-surface p-0 overflow-hidden border-outline-variant/30 flex flex-col max-h-[90dvh] rounded-2xl gap-0">
        <DialogHeader className="px-5 py-4 border-b border-outline-variant/40 flex flex-row justify-between items-center bg-surface-container-lowest">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-label-xs">
              {t.STEP_Indicator.replace("{current}", String(step))}
            </span>
            <DialogTitle className="font-h3 text-base text-on-surface">
              {step === 1 ? t.STEP1_TITLE : step === 2 ? t.STEP2_TITLE : t.STEP3_TITLE}
            </DialogTitle>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            disabled={isSubmitting}
            className="min-h-11 px-2 font-label-xs text-on-surface-variant hover:text-on-surface"
          >
            {t.BTN_SKIP}
          </button>
        </DialogHeader>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <p className="font-body-sm text-on-surface-variant">
            {step === 1 ? t.STEP1_SUBTITLE : step === 2 ? t.STEP2_SUBTITLE : t.STEP3_SUBTITLE}
          </p>

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="font-label-md text-on-surface flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-primary" />
                  {t.LABEL_DEFAULT_WALLET}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {t.WALLET_OPTIONS.map((wallet) => (
                    <button
                      key={wallet}
                      type="button"
                      onClick={() => setDefaultPaymentMethod(wallet)}
                      className={`min-h-11 px-3 py-2 rounded-xl border font-label-md text-left transition-all ${
                        defaultPaymentMethod === wallet
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/40"
                      }`}
                    >
                      {wallet}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="onboarding-payday" className="font-label-md text-on-surface block">
                  {t.LABEL_PAYDAY_CYCLE}
                </label>
                <select
                  id="onboarding-payday"
                  value={paydayCycle}
                  onChange={(e) => setPaydayCycle(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-on-surface"
                >
                  {t.PAYDAY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="font-label-md text-on-surface flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-primary" />
                  {t.LABEL_STARTER_BUDGET}
                </label>
                <input
                  type="number"
                  min="0"
                  value={starterBudget}
                  onChange={(e) => setStarterBudget(e.target.value)}
                  placeholder={t.PLACEHOLDER_STARTER_BUDGET}
                  className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-on-surface"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-outline-variant/30">
                <div className="space-y-1">
                  <label className="font-label-md text-on-surface block">
                    {t.LABEL_STARTER_GOAL_NAME}
                  </label>
                  <input
                    type="text"
                    value={starterGoalName}
                    onChange={(e) => setStarterGoalName(e.target.value)}
                    placeholder={t.PLACEHOLDER_STARTER_GOAL_NAME}
                    className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-on-surface"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-label-md text-on-surface block">
                    {t.LABEL_STARTER_GOAL_AMOUNT}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={starterGoalAmount}
                    onChange={(e) => setStarterGoalAmount(e.target.value)}
                    placeholder={t.PLACEHOLDER_STARTER_GOAL_AMOUNT}
                    className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-on-surface"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              {t.ORIENTATION_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/30"
                >
                  <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-label-md text-on-surface">{item.title}</h4>
                    <p className="font-body-sm text-on-surface-variant text-xs mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-outline-variant/40 bg-surface-container-lowest flex justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-11 px-4 rounded-xl border border-outline-variant font-label-md text-on-surface-variant hover:bg-surface-container-low"
            >
              {t.BTN_BACK}
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-11 px-6 rounded-xl bg-primary text-on-primary font-label-md hover:bg-primary-container transition-colors"
            >
              {t.BTN_NEXT}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={isSubmitting}
              className="min-h-11 px-6 rounded-xl bg-primary text-on-primary font-label-md hover:bg-primary-container transition-colors flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {t.BTN_FINISH}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
