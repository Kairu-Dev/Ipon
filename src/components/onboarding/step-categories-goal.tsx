"use client";

import { Plus, ShieldCheck } from "lucide-react";
import { getDefaultBucketForCategory } from "@/lib/budget-presets/starter-presets";
import type { BucketKind } from "@/lib/budget-presets/types";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { OnboardingDraft } from "./use-onboarding-draft";

export interface OnboardingCategoryItem {
  _id: string;
  name: string;
  icon: string;
  bucket?: BucketKind;
}

interface StepCategoriesGoalProps {
  draft: OnboardingDraft;
  categories: OnboardingCategoryItem[];
  monthlyEssentialsEstimate: number;
  hasExistingEmergencyGoal: boolean;
  onChange: (patch: Partial<OnboardingDraft>) => void;
}

export function StepCategoriesGoal({
  draft,
  categories,
  monthlyEssentialsEstimate,
  hasExistingEmergencyGoal,
  onChange,
}: StepCategoriesGoalProps) {
  const existingNamesLower = new Set(
    categories.map((c) => c.name.trim().toLowerCase())
  );

  const handleToggleSuggestedCategory = (name: string) => {
    const exists = draft.suggestedCategoriesToAdd.includes(name);
    const next = exists
      ? draft.suggestedCategoriesToAdd.filter((item) => item !== name)
      : [...draft.suggestedCategoriesToAdd, name];
    onChange({ suggestedCategoriesToAdd: next });
  };

  const handleBucketChange = (categoryName: string, bucket: BucketKind) => {
    onChange({
      categoryBucketOverrides: {
        ...draft.categoryBucketOverrides,
        [categoryName]: bucket,
      },
    });
  };

  const handleSelectMonths = (months: 1 | 3 | 6) => {
    const target = Math.max(1000, Math.round(monthlyEssentialsEstimate * months));
    onChange({
      emergencyFundMonths: months,
      emergencyGoalTarget: String(target),
      createEmergencyGoal: true,
    });
  };

  const effectiveGoalTarget =
    draft.emergencyGoalTarget ||
    String(Math.max(1000, Math.round(monthlyEssentialsEstimate * draft.emergencyFundMonths)));

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-h2 text-2xl font-bold text-on-surface">
          {t.STEP5_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant max-w-2xl">
          {t.STEP5_SUBTITLE}
        </p>
      </div>

      <section className="space-y-2.5" aria-labelledby="suggested-ph-cats-heading">
        <h3 id="suggested-ph-cats-heading" className="font-label-md text-on-surface">
          {t.LABEL_SUGGESTED_PH_CATS}
        </h3>
        <div className="flex flex-wrap gap-2">
          {t.SUGGESTED_PH_CATEGORIES.map((cat) => {
            const alreadyInAccount = existingNamesLower.has(
              cat.name.trim().toLowerCase()
            );
            const selected = draft.suggestedCategoriesToAdd.includes(cat.name);
            return (
              <button
                key={cat.name}
                type="button"
                disabled={alreadyInAccount}
                aria-pressed={selected || alreadyInAccount}
                onClick={() => handleToggleSuggestedCategory(cat.name)}
                className={`min-h-11 px-3.5 py-2 rounded-xl border font-label-md text-xs flex items-center gap-1.5 transition-colors ${
                  alreadyInAccount
                    ? "border-outline-variant/40 bg-surface-container-low text-on-surface-variant opacity-70 cursor-not-allowed"
                    : selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/50"
                }`}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="space-y-2.5 pt-4 border-t border-outline-variant/40"
        aria-labelledby="category-buckets-heading"
      >
        <h3 id="category-buckets-heading" className="font-label-md text-on-surface">
          {t.LABEL_CATEGORY_BUCKETS}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {categories
            .filter(
              (c) =>
                c.name.trim().toLowerCase() !== "savings" &&
                c.name.trim().toLowerCase() !== "uncategorized"
            )
            .map((cat) => {
              const effectiveBucket =
                draft.categoryBucketOverrides[cat.name] ??
                cat.bucket ??
                getDefaultBucketForCategory(cat.name);
              const selectId = `bucket-select-${cat._id}`;
              return (
                <div
                  key={cat._id}
                  className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/60 flex items-center justify-between gap-3"
                >
                  <label
                    htmlFor={selectId}
                    className="font-label-md text-sm text-on-surface truncate"
                  >
                    {cat.name}
                  </label>
                  <select
                    id={selectId}
                    value={effectiveBucket}
                    onChange={(e) =>
                      handleBucketChange(cat.name, e.target.value as BucketKind)
                    }
                    className="min-h-11 px-2.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-label-xs text-xs text-on-surface shrink-0"
                  >
                    {t.BUCKET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
        </div>
      </section>

      <section
        className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/60 space-y-4"
        aria-labelledby="emergency-goal-heading"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="emergency-goal-heading"
              className="font-label-md text-on-surface flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
              {t.LABEL_EMERGENCY_GOAL}
            </h3>
            <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
              {hasExistingEmergencyGoal
                ? t.LABEL_EXISTING_EF_NOTE
                : t.HINT_EMERGENCY_GOAL}
            </p>
          </div>
          <label className="min-h-11 inline-flex items-center gap-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={draft.createEmergencyGoal}
              onChange={(e) =>
                onChange({ createEmergencyGoal: e.target.checked })
              }
              className="w-5 h-5 accent-primary"
            />
            <span className="font-label-xs text-xs text-on-surface">
              {t.LABEL_CREATE_EF_GOAL}
            </span>
          </label>
        </div>

        {draft.createEmergencyGoal && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {t.EF_MONTH_OPTIONS.map((months) => {
                const active = draft.emergencyFundMonths === months;
                return (
                  <button
                    key={months}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectMonths(months)}
                    className={`min-h-11 px-3.5 py-2 rounded-xl border font-label-md text-xs transition-colors ${
                      active
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/50"
                    }`}
                  >
                    {months} {months === 1 ? "month" : "months"} essentials
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="onboarding-ef-name"
                  className="font-label-xs text-xs text-on-surface block"
                >
                  Goal Name
                </label>
                <input
                  id="onboarding-ef-name"
                  type="text"
                  value={draft.emergencyGoalName}
                  onChange={(e) =>
                    onChange({ emergencyGoalName: e.target.value })
                  }
                  className="w-full min-h-11 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="onboarding-ef-target"
                  className="font-label-xs text-xs text-on-surface block"
                >
                  Target Amount (₱)
                </label>
                <input
                  id="onboarding-ef-target"
                  type="number"
                  min="0"
                  step="100"
                  inputMode="decimal"
                  value={effectiveGoalTarget}
                  onChange={(e) =>
                    onChange({ emergencyGoalTarget: e.target.value })
                  }
                  className="w-full min-h-11 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface"
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
