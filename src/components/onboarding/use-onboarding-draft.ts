"use client";

import { useState, useCallback } from "react";
import type { BucketKind, PresetBucket } from "@/lib/budget-presets";

export type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6;
export type IncomeType = "salaried" | "freelance" | "student" | "business";
export type PriorityFocus = "emergency" | "debt" | "save_goal" | "control" | "track";

export interface OnboardingDraft {
  step: OnboardingStep;
  defaultPaymentMethod: string;
  walletOpeningBalances: Record<string, string>;
  incomeType: IncomeType;
  paydayCycle: string;
  plannedNetIncome: string;
  grossMonthlyIncome: string;
  monthlyDebtPayments: string;
  priorityFocus: PriorityFocus;
  wantsStrictReset: boolean;
  highEssentialCosts: boolean;
  supportsFamily: boolean;
  dislikesTracking: boolean;
  selectedPresetSlug: string;
  customBuckets: PresetBucket[];
  isPresetCustomized: boolean;
  categoryBucketOverrides: Record<string, BucketKind>;
  suggestedCategoriesToAdd: string[];
  createEmergencyGoal: boolean;
  emergencyFundMonths: 1 | 3 | 6;
  emergencyGoalName: string;
  emergencyGoalTarget: string;
}

export const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  step: 1,
  defaultPaymentMethod: "GCash",
  walletOpeningBalances: {},
  incomeType: "salaried",
  paydayCycle: "1st & 15th",
  plannedNetIncome: "",
  grossMonthlyIncome: "",
  monthlyDebtPayments: "",
  priorityFocus: "emergency",
  wantsStrictReset: false,
  highEssentialCosts: false,
  supportsFamily: false,
  dislikesTracking: false,
  selectedPresetSlug: "balanced-50-30-20",
  customBuckets: [],
  isPresetCustomized: false,
  categoryBucketOverrides: {},
  suggestedCategoriesToAdd: [],
  createEmergencyGoal: true,
  emergencyFundMonths: 1,
  emergencyGoalName: "Emergency Fund",
  emergencyGoalTarget: "",
};

export function getOnboardingDraftKey(userId: string): string {
  return `ipon_onboarding_draft_v2:${userId}`;
}

function readStoredDraft(userId: string | undefined): OnboardingDraft | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getOnboardingDraftKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    return {
      ...DEFAULT_ONBOARDING_DRAFT,
      ...parsed,
    };
  } catch {
    return null;
  }
}

export function useOnboardingDraft(
  userId?: string,
  initialPrefill?: Partial<OnboardingDraft>
) {
  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    const stored = readStoredDraft(userId);
    if (stored) return stored;
    return {
      ...DEFAULT_ONBOARDING_DRAFT,
      ...initialPrefill,
    };
  });

  const [hydratedUserId, setHydratedUserId] = useState<string | undefined>(userId);

  if (userId && userId !== hydratedUserId) {
    const stored = readStoredDraft(userId);
    setDraft(
      stored ?? {
        ...DEFAULT_ONBOARDING_DRAFT,
        ...initialPrefill,
      }
    );
    setHydratedUserId(userId);
  }

  const persist = useCallback(
    (next: OnboardingDraft) => {
      if (!userId || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(getOnboardingDraftKey(userId), JSON.stringify(next));
      } catch {
        return;
      }
    },
    [userId]
  );

  const updateDraft = useCallback(
    (patch: Partial<OnboardingDraft> | ((prev: OnboardingDraft) => OnboardingDraft)) => {
      setDraft((prev) => {
        const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const clearDraft = useCallback(() => {
    if (userId && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(getOnboardingDraftKey(userId));
      } catch {
        return;
      }
    }
    setDraft(DEFAULT_ONBOARDING_DRAFT);
  }, [userId]);

  const parsedNetIncome = Number.parseFloat(draft.plannedNetIncome);
  const isNetIncomeValid = Number.isFinite(parsedNetIncome) && parsedNetIncome > 0;

  const bucketPctTotal = Number(
    draft.customBuckets.reduce((sum, b) => sum + (Number.isFinite(b.pct) ? b.pct : 0), 0).toFixed(2)
  );
  const isBucketSumValid =
    draft.customBuckets.length === 0 || Math.abs(bucketPctTotal - 100) <= 0.01;

  return {
    draft,
    updateDraft,
    clearDraft,
    parsedNetIncome: isNetIncomeValid ? parsedNetIncome : 0,
    isNetIncomeValid,
    bucketPctTotal,
    isBucketSumValid,
  };
}
