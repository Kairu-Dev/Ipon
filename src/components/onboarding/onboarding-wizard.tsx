"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useMutation, useQuery } from "convex/react";
import { MOTION_TOKENS, prefersReducedMotion } from "@/lib/motion";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import {
  STARTER_PRESETS,
  recommendPreset,
  type PresetBucket,
  type PresetDefinition,
} from "@/lib/budget-presets";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import {
  useOnboardingDraft,
  type OnboardingStep,
} from "./use-onboarding-draft";
import { StepWallets } from "./step-wallets";
import { StepIncome } from "./step-income";
import { StepPriorities } from "./step-priorities";
import { StepPlan } from "./step-plan";
import { StepCategoriesGoal } from "./step-categories-goal";
import { StepReview } from "./step-review";

function getLocalDateParts() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  return {
    monthStr: `${year}-${month}`,
    todayStr: `${year}-${month}-${day}`,
    nextYearStr: `${year + 1}-${month}-${day}`,
  };
}

export function OnboardingWizard() {
  const router = useRouter();
  const currentUser = useQuery(api.users.getCurrentUser);
  const wallets = useQuery(api.paymentMethods.list, { includeArchived: false });
  const categories = useQuery(api.categories.list, {
    type: "expense",
    includeArchived: false,
  });
  const gallery = useQuery(api.presets.listGallery, { tab: "featured" });
  const goals = useQuery(api.goals.getGoals);

  const ensurePaymentDefaults = useMutation(api.paymentMethods.ensureDefaults);
  const ensureCategoryDefaults = useMutation(api.categories.ensureDefaults);
  const ensureStarterPresets = useMutation(api.presets.ensureStarterPresets);
  const setOpeningBalance = useMutation(api.paymentMethods.setOpeningBalance);
  const createCategory = useMutation(api.categories.create);
  const updateCategory = useMutation(api.categories.update);
  const createCustomPreset = useMutation(api.presets.createCustomPreset);
  const applyPresetToMonth = useMutation(api.presets.applyPresetToMonth);
  const createGoal = useMutation(api.goals.createGoal);
  const completeOnboarding = useMutation(api.users.completeOnboarding);

  const seededRef = useRef(false);
  useEffect(() => {
    if (!currentUser || seededRef.current) return;
    seededRef.current = true;
    void Promise.allSettled([
      ensurePaymentDefaults({}),
      ensureCategoryDefaults({}),
      ensureStarterPresets({}),
    ]);
  }, [
    currentUser,
    ensurePaymentDefaults,
    ensureCategoryDefaults,
    ensureStarterPresets,
  ]);

  const initialDefaults = useMemo(() => {
    if (!currentUser) return undefined;
    return {
      defaultPaymentMethod: currentUser.defaultPaymentMethod ?? "GCash",
      paydayCycle: currentUser.paydayCycle ?? "1st & 15th",
      incomeType: currentUser.incomeType ?? "salaried",
      plannedNetIncome:
        currentUser.plannedNetIncome !== undefined
          ? String(currentUser.plannedNetIncome)
          : "",
      grossMonthlyIncome:
        currentUser.grossMonthlyIncome !== undefined
          ? String(currentUser.grossMonthlyIncome)
          : "",
      monthlyDebtPayments:
        currentUser.monthlyDebtPayments !== undefined
          ? String(currentUser.monthlyDebtPayments)
          : "",
    };
  }, [currentUser]);

  const {
    draft,
    updateDraft,
    clearDraft,
    parsedNetIncome,
    isNetIncomeValid,
    bucketPctTotal,
    isBucketSumValid,
  } = useOnboardingDraft(currentUser?._id ? String(currentUser._id) : "", initialDefaults);

  const [showIncomeError, setShowIncomeError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createdCustomPresetIdRef = useRef<Id<"budgetPresets"> | null>(null);
  const createdGoalRef = useRef(false);
  const prevStepRef = useRef<OnboardingStep>(draft.step);
  const stepContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prevStep = prevStepRef.current;
    prevStepRef.current = draft.step;

    if (prevStep === draft.step || prefersReducedMotion()) {
      return;
    }

    const el = stepContainerRef.current;
    if (!el) return;

    const dir = draft.step > prevStep ? 1 : -1;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { x: dir * 24, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.2,
          ease: MOTION_TOKENS.ease.out,
          clearProps: "transform,opacity",
        }
      );
    }, stepContainerRef);

    return () => {
      ctx.revert();
    };
  }, [draft.step]);

  const availablePresets: PresetDefinition[] = useMemo(() => {
    if (gallery?.items && gallery.items.length > 0) {
      return gallery.items.map((p) => ({
        slug: p.slug,
        name: p.name,
        description: p.description,
        method: p.method,
        tier: p.tier === "community" ? "B" : p.tier,
        provenance: p.provenance ?? "",
        buckets: p.buckets,
        rules: p.rules ?? { basis: "net_income" as const },
      }));
    }
    return [...STARTER_PRESETS];
  }, [gallery]);

  const recommendedSlug = useMemo(
    () =>
      recommendPreset({
        incomeType: draft.incomeType,
        hasHighInterestDebt:
          draft.priorityFocus === "debt" ||
          (Number.parseFloat(draft.monthlyDebtPayments) || 0) > 0,
        wantsStrictReset: draft.wantsStrictReset,
        dislikesTracking:
          draft.dislikesTracking || draft.priorityFocus === "track",
        highEssentialCosts: draft.highEssentialCosts,
        supportsFamily: draft.supportsFamily,
        prefersSemiMonthlySplit: draft.paydayCycle === "1st & 15th",
      }),
    [
      draft.incomeType,
      draft.priorityFocus,
      draft.monthlyDebtPayments,
      draft.wantsStrictReset,
      draft.dislikesTracking,
      draft.highEssentialCosts,
      draft.supportsFamily,
      draft.paydayCycle,
    ]
  );

  const selectedPreset = useMemo(
    () =>
      availablePresets.find((p) => p.slug === draft.selectedPresetSlug) ??
      availablePresets.find((p) => p.slug === recommendedSlug) ??
      availablePresets[0],
    [availablePresets, draft.selectedPresetSlug, recommendedSlug]
  );

  const activeBuckets: PresetBucket[] = useMemo(
    () =>
      draft.customBuckets.length > 0
        ? draft.customBuckets
        : selectedPreset?.buckets ?? [],
    [draft.customBuckets, selectedPreset]
  );

  const monthlyEssentialsEstimate = useMemo(() => {
    const needPct = activeBuckets
      .filter((b) => b.kind === "need")
      .reduce((sum, b) => sum + b.pct, 0);
    const ratio = needPct > 0 ? needPct / 100 : 0.5;
    return Math.max(1000, Math.round(parsedNetIncome * ratio));
  }, [activeBuckets, parsedNetIncome]);

  const hasExistingEmergencyGoal = useMemo(
    () =>
      (goals ?? []).some((g) =>
        g.name.trim().toLowerCase().includes("emergency")
      ),
    [goals]
  );

  const handleSelectPreset = (preset: PresetDefinition) => {
    createdCustomPresetIdRef.current = null;
    updateDraft({
      selectedPresetSlug: preset.slug,
      customBuckets: preset.buckets.map((b) => ({ ...b })),
      isPresetCustomized: false,
    });
  };

  const handleUpdateBucketPct = (bucketKey: string, nextPct: number) => {
    createdCustomPresetIdRef.current = null;
    const base =
      draft.customBuckets.length > 0
        ? draft.customBuckets
        : selectedPreset?.buckets ?? [];
    const updated = base.map((b) =>
      b.key === bucketKey ? { ...b, pct: nextPct } : b
    );
    updateDraft({
      customBuckets: updated,
      isPresetCustomized: true,
    });
  };

  const handleNext = () => {
    if (draft.step === 2 && !isNetIncomeValid) {
      setShowIncomeError(true);
      return;
    }
    setShowIncomeError(false);

    if (draft.step === 3) {
      const rec =
        availablePresets.find((p) => p.slug === recommendedSlug) ??
        availablePresets[0];
      updateDraft({
        step: 4,
        ...(draft.isPresetCustomized || !rec
          ? {}
          : {
              selectedPresetSlug: rec.slug,
              customBuckets: rec.buckets.map((b) => ({ ...b })),
            }),
      });
      return;
    }

    if (draft.step === 4 && !isBucketSumValid) {
      return;
    }

    if (draft.step === 4 && hasExistingEmergencyGoal && !draft.emergencyGoalTarget) {
      updateDraft({ step: 5, createEmergencyGoal: false });
      return;
    }

    if (draft.step < 6) {
      updateDraft({ step: (draft.step + 1) as OnboardingStep });
    }
  };

  const handleBack = () => {
    setShowIncomeError(false);
    if (draft.step > 1) {
      updateDraft({ step: (draft.step - 1) as OnboardingStep });
    }
  };

  const handleSkip = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await completeOnboarding({});
      createdCustomPresetIdRef.current = null;
      createdGoalRef.current = false;
      clearDraft();
      router.push("/dashboard");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not skip setup right now. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const { monthStr, todayStr, nextYearStr } = getLocalDateParts();

      for (const [walletName, rawAmount] of Object.entries(
        draft.walletOpeningBalances
      )) {
        if (!rawAmount.trim()) continue;
        const amount = Number.parseFloat(rawAmount);
        if (!Number.isFinite(amount) || amount < 0) continue;
        const matchedWallet = (wallets ?? []).find(
          (w) => w.name.trim().toLowerCase() === walletName.trim().toLowerCase()
        );
        if (matchedWallet) {
          await setOpeningBalance({
            id: matchedWallet._id as Id<"paymentMethods">,
            openingBalance: amount,
            openingBalanceDate: todayStr,
          });
        }
      }

      const existingCatLower = new Set(
        (categories ?? []).map((c) => c.name.trim().toLowerCase())
      );
      for (const suggestedName of draft.suggestedCategoriesToAdd) {
        if (existingCatLower.has(suggestedName.trim().toLowerCase())) continue;
        const meta = t.SUGGESTED_PH_CATEGORIES.find(
          (item) => item.name === suggestedName
        );
        await createCategory({
          name: suggestedName,
          type: "expense",
          icon: meta?.icon ?? "tag",
          bucket: meta?.bucket ?? "need",
        });
      }

      for (const [catName, nextBucket] of Object.entries(
        draft.categoryBucketOverrides
      )) {
        const matchedCat = (categories ?? []).find(
          (c) => c.name.trim().toLowerCase() === catName.trim().toLowerCase()
        );
        if (matchedCat && matchedCat.bucket !== nextBucket) {
          await updateCategory({
            id: matchedCat._id as Id<"categories">,
            name: matchedCat.name,
            icon: matchedCat.icon,
            bucket: nextBucket,
          });
        }
      }

      let presetIdToApply: Id<"budgetPresets"> | undefined;
      if (draft.isPresetCustomized && activeBuckets.length > 0 && selectedPreset) {
        if (createdCustomPresetIdRef.current) {
          presetIdToApply = createdCustomPresetIdRef.current;
        } else {
          presetIdToApply = await createCustomPreset({
            name: `${selectedPreset.name.slice(0, 38)} (My Plan)`,
            description: selectedPreset.description.slice(0, 160),
            method: selectedPreset.method,
            buckets: activeBuckets,
            rules: selectedPreset.rules,
          });
          createdCustomPresetIdRef.current = presetIdToApply;
        }
      } else {
        const matchedGalleryPreset = (gallery?.items ?? []).find(
          (p) => p.slug === (selectedPreset?.slug ?? draft.selectedPresetSlug)
        );
        if (matchedGalleryPreset) {
          presetIdToApply = matchedGalleryPreset._id as Id<"budgetPresets">;
        }
      }

      if (presetIdToApply && parsedNetIncome > 0) {
        await applyPresetToMonth({
          presetId: presetIdToApply,
          month: monthStr,
          netIncomeOverride: parsedNetIncome,
        });
      }

      if (draft.createEmergencyGoal && !createdGoalRef.current) {
        const parsedTarget = Number.parseFloat(draft.emergencyGoalTarget);
        const targetAmount =
          Number.isFinite(parsedTarget) && parsedTarget > 0
            ? parsedTarget
            : Math.max(
                1000,
                Math.round(monthlyEssentialsEstimate * draft.emergencyFundMonths)
              );
        await createGoal({
          name: draft.emergencyGoalName.trim() || t.DEFAULT_EF_NAME,
          icon: "shield",
          targetAmount,
          initialDeposit: 0,
          deadline: nextYearStr,
          date: todayStr,
        });
        createdGoalRef.current = true;
      }

      const grossParsed = Number.parseFloat(draft.grossMonthlyIncome);
      const debtParsed = Number.parseFloat(draft.monthlyDebtPayments);

      await completeOnboarding({
        defaultPaymentMethod: draft.defaultPaymentMethod,
        paydayCycle: draft.paydayCycle,
        incomeType: draft.incomeType,
        plannedNetIncome: parsedNetIncome,
        ...(Number.isFinite(grossParsed) && grossParsed >= 0
          ? { grossMonthlyIncome: grossParsed }
          : {}),
        ...(Number.isFinite(debtParsed) && debtParsed >= 0
          ? { monthlyDebtPayments: debtParsed }
          : {}),
      });

      createdCustomPresetIdRef.current = null;
      createdGoalRef.current = false;
      clearDraft();
      setStatusToast(t.TOAST_PLAN_SAVED);
      setIsCompleted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Something went wrong while applying your plan. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant/40">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-full bg-primary/15 text-primary font-label-xs text-xs font-semibold shrink-0">
              {t.STEP_INDICATOR.replace("{current}", String(draft.step)).replace(
                "{total}",
                "6"
              )}
            </span>
            <h1 className="font-h3 text-base font-bold text-on-surface truncate">
              {t.WIZARD_TITLE}
            </h1>
          </div>

          {!isCompleted && (
            <button
              type="button"
              onClick={handleSkip}
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="min-h-11 px-3 rounded-xl font-label-xs text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low disabled:opacity-60 disabled:cursor-not-allowed transition-colors shrink-0 inline-flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  {t.BTN_SKIPPING}
                </>
              ) : (
                t.BTN_SKIP
              )}
            </button>
          )}
        </div>

        <nav
          aria-label="Onboarding progress"
          className="max-w-3xl mx-auto px-4 sm:px-6 pb-3"
        >
          <ol className="grid grid-cols-6 gap-1.5">
            {t.STEP_LABELS.map((label, idx) => {
              const stepNum = (idx + 1) as OnboardingStep;
              const isCurrent = draft.step === stepNum && !isCompleted;
              const isDone = draft.step > stepNum || isCompleted;
              return (
                <li
                  key={label}
                  aria-current={isCurrent ? "step" : undefined}
                  className="space-y-1"
                >
                  <div
                    data-testid={`onboarding-progress-segment-${stepNum}`}
                    className="h-1.5 rounded-full bg-outline-variant/40 overflow-hidden"
                  >
                    <div
                      className="h-full w-full rounded-full bg-primary origin-left transition-transform duration-200 ease-out motion-reduce:transition-none"
                      style={{
                        transform: `scaleX(${isDone || isCurrent ? 1 : 0})`,
                      }}
                    />
                  </div>
                  <span
                    className={`hidden sm:block font-label-xs text-[11px] truncate ${
                      isCurrent
                        ? "text-primary font-semibold"
                        : "text-on-surface-variant"
                    }`}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {statusToast && (
          <div
            role="status"
            aria-live="polite"
            data-testid="onboarding-success-toast"
            className="mb-4 p-3.5 rounded-xl bg-primary/12 border border-primary/30 text-primary font-label-md text-sm flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statusToast}</span>
          </div>
        )}
        {submitError && !isCompleted && draft.step !== 6 && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-error-container text-error font-body-sm text-sm"
          >
            {submitError}
          </div>
        )}
        <div ref={stepContainerRef}>
        {isCompleted ? (
          <StepReview
            draft={draft}
            selectedPreset={selectedPreset}
            activeBuckets={activeBuckets}
            netIncome={parsedNetIncome}
            monthlyEssentialsEstimate={monthlyEssentialsEstimate}
            isCompleted={true}
            errorMessage={submitError}
          />
        ) : (
          <>
            {draft.step === 1 && (
              <StepWallets
                draft={draft}
                wallets={(wallets ?? []).map((w) => ({
                  _id: String(w._id),
                  name: w.name,
                  openingBalance: w.openingBalance,
                }))}
                onChange={updateDraft}
              />
            )}

            {draft.step === 2 && (
              <StepIncome
                draft={draft}
                showValidationError={showIncomeError}
                onChange={(patch) => {
                  if (patch.plannedNetIncome !== undefined) {
                    setShowIncomeError(false);
                  }
                  updateDraft(patch);
                }}
              />
            )}

            {draft.step === 3 && (
              <StepPriorities draft={draft} onChange={updateDraft} />
            )}

            {draft.step === 4 && (
              <StepPlan
                draft={draft}
                presets={availablePresets}
                recommendedSlug={recommendedSlug}
                netIncome={parsedNetIncome}
                bucketPctTotal={bucketPctTotal}
                isBucketSumValid={isBucketSumValid}
                onSelectPreset={handleSelectPreset}
                onUpdateBucketPct={handleUpdateBucketPct}
              />
            )}

            {draft.step === 5 && (
              <StepCategoriesGoal
                draft={draft}
                categories={(categories ?? []).map((c) => ({
                  _id: String(c._id),
                  name: c.name,
                  icon: c.icon,
                  bucket: c.bucket,
                }))}
                monthlyEssentialsEstimate={monthlyEssentialsEstimate}
                hasExistingEmergencyGoal={hasExistingEmergencyGoal}
                onChange={updateDraft}
              />
            )}

            {draft.step === 6 && (
              <StepReview
                draft={draft}
                selectedPreset={selectedPreset}
                activeBuckets={activeBuckets}
                netIncome={parsedNetIncome}
                monthlyEssentialsEstimate={monthlyEssentialsEstimate}
                isCompleted={false}
                errorMessage={submitError}
              />
            )}
          </>
        )}
        </div>
      </main>

      {!isCompleted && (
        <footer className="sticky bottom-0 z-20 bg-surface-container-lowest/95 backdrop-blur border-t border-outline-variant/40">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            {draft.step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={isSubmitting}
                className="min-h-11 px-5 rounded-xl border border-outline-variant font-label-md text-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
              >
                {t.BTN_BACK}
              </button>
            ) : (
              <div />
            )}

            {draft.step < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={draft.step === 4 && !isBucketSumValid}
                className="min-h-11 px-6 rounded-xl bg-primary text-on-primary font-label-md text-sm font-semibold hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t.BTN_NEXT}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="min-h-11 px-6 rounded-xl bg-primary text-on-primary font-label-md text-sm font-semibold hover:bg-primary-container disabled:opacity-60 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                {isSubmitting ? t.BTN_CONFIRMING : t.BTN_CONFIRM}
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
