"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { CheckCircle2, FileSpreadsheet, Sparkles } from "lucide-react";
import { MOTION_TOKENS, prefersReducedMotion } from "@/lib/motion";
import type { PresetBucket, PresetDefinition } from "@/lib/budget-presets/types";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { OnboardingDraft } from "./use-onboarding-draft";

interface StepReviewProps {
  draft: OnboardingDraft;
  selectedPreset: PresetDefinition | undefined;
  activeBuckets: PresetBucket[];
  netIncome: number;
  monthlyEssentialsEstimate: number;
  isCompleted: boolean;
  errorMessage: string | null;
}

export function StepReview({
  draft,
  selectedPreset,
  activeBuckets,
  netIncome,
  monthlyEssentialsEstimate,
  isCompleted,
  errorMessage,
}: StepReviewProps) {
  const completionRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isCompleted || prefersReducedMotion() || !completionRootRef.current) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-completion-ring="true"]',
        { scale: 0.85, opacity: 0.65 },
        {
          scale: 1.35,
          opacity: 0,
          duration: 0.45,
          ease: MOTION_TOKENS.ease.out,
        }
      );
      gsap.fromTo(
        '[data-checklist-item="true"]',
        { y: 8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION_TOKENS.duration.base,
          stagger: 0.05,
          ease: MOTION_TOKENS.ease.out,
          clearProps: "transform,opacity",
        }
      );
    }, completionRootRef);

    return () => {
      ctx.revert();
    };
  }, [isCompleted]);

  if (isCompleted) {
    return (
      <div ref={completionRootRef} className="space-y-6">
        <div className="space-y-2">
          <div className="relative inline-flex items-center">
            <span
              data-completion-ring="true"
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full border border-primary/50 opacity-0"
            />
            <div className="relative inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/15 text-primary font-label-xs text-xs font-semibold">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Setup Complete
            </div>
          </div>
          <h2 className="font-h2 text-2xl font-bold text-on-surface">
            {t.DONE_TITLE}
          </h2>
          <p className="font-body-sm text-on-surface-variant">
            {t.DONE_SUBTITLE}
          </p>
        </div>

        <div className="space-y-3">
          {t.FIRST_WEEK_CHECKLIST.map((item) => (
            <div
              key={item.title}
              data-checklist-item="true"
              className="flex items-start gap-3 p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/50"
            >
              <CheckCircle2
                className="w-5 h-5 text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-label-md text-sm font-semibold text-on-surface">
                  {item.title}
                </h3>
                <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/dashboard"
            className="min-h-11 px-6 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-sm font-semibold hover:bg-primary-container transition-colors inline-flex items-center justify-center"
          >
            {t.BTN_GO_DASHBOARD}
          </Link>
          <Link
            href="/dashboard/transactions"
            className="min-h-11 px-5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-sm hover:border-primary transition-colors inline-flex items-center justify-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-primary" aria-hidden="true" />
            {t.BTN_IMPORT_STATEMENT}
          </Link>
        </div>
      </div>
    );
  }

  const enteredWallets = Object.entries(draft.walletOpeningBalances).filter(
    ([, val]) => {
      const parsed = Number.parseFloat(val);
      return Number.isFinite(parsed) && parsed >= 0 && val.trim() !== "";
    }
  );

  const parsedGoalTarget = Number.parseFloat(draft.emergencyGoalTarget);
  const effectiveGoalTarget =
    Number.isFinite(parsedGoalTarget) && parsedGoalTarget > 0
      ? parsedGoalTarget
      : Math.max(1000, Math.round(monthlyEssentialsEstimate * draft.emergencyFundMonths));

  const incomeCopy =
    t.INCOME_TYPE_COPY[draft.incomeType] ?? t.INCOME_TYPE_COPY.salaried;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-h2 text-2xl font-bold text-on-surface">
          {t.STEP6_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant max-w-2xl">
          {t.STEP6_SUBTITLE}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-error-container text-error font-body-sm text-sm"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 space-y-1">
          <div className="font-label-xs text-xs text-on-surface-variant">
            {incomeCopy.summaryIncomeLabel}
          </div>
          <div className="font-currency text-xl font-bold text-on-surface">
            ₱{Math.round(netIncome).toLocaleString()}
          </div>
          <div className="font-body-sm text-xs text-on-surface-variant capitalize">
            {draft.incomeType} · {draft.paydayCycle}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 space-y-1">
          <div className="font-label-xs text-xs text-on-surface-variant">
            {t.LABEL_SUMMARY_WALLETS}
          </div>
          <div className="font-label-md text-base font-bold text-on-surface">
            {draft.defaultPaymentMethod}
          </div>
          <div className="font-body-sm text-xs text-on-surface-variant">
            {enteredWallets.length > 0
              ? `${enteredWallets.length} starting balance(s) ready`
              : "No starting balances entered"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 space-y-2 sm:col-span-2">
          <div className="font-label-xs text-xs text-on-surface-variant">
            {t.LABEL_SUMMARY_PLAN}
          </div>
          <div className="font-label-md text-base font-bold text-on-surface">
            {selectedPreset?.name ?? "Balanced 50/30/20"}
            {draft.isPresetCustomized ? " (Customized)" : ""}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeBuckets.map((b) => (
              <span
                key={b.key}
                className="px-2.5 py-1 rounded-lg bg-surface-container-low font-label-xs text-xs text-on-surface"
              >
                {b.label}: {b.pct}%
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 space-y-1 sm:col-span-2">
          <div className="font-label-xs text-xs text-on-surface-variant">
            {t.LABEL_SUMMARY_GOAL}
          </div>
          <div className="font-label-md text-base font-bold text-on-surface">
            {draft.createEmergencyGoal
              ? `${draft.emergencyGoalName.trim() || t.DEFAULT_EF_NAME} — ₱${Math.round(effectiveGoalTarget).toLocaleString()}`
              : t.LABEL_SUMMARY_NONE}
          </div>
        </div>
      </div>
    </div>
  );
}
