"use client";

import { Sparkles } from "lucide-react";
import { allocateBucketAmounts } from "@/lib/budget-presets/engine";
import { AnimatedCurrency } from "@/components/motion/animated-currency";
import type { PresetBucket, PresetDefinition } from "@/lib/budget-presets/types";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { OnboardingDraft } from "./use-onboarding-draft";

interface StepPlanProps {
  draft: OnboardingDraft;
  presets: PresetDefinition[];
  recommendedSlug: string;
  netIncome: number;
  bucketPctTotal: number;
  isBucketSumValid: boolean;
  onSelectPreset: (preset: PresetDefinition) => void;
  onUpdateBucketPct: (bucketKey: string, nextPct: number) => void;
}

export function StepPlan({
  draft,
  presets,
  recommendedSlug,
  netIncome,
  bucketPctTotal,
  isBucketSumValid,
  onSelectPreset,
  onUpdateBucketPct,
}: StepPlanProps) {
  const recommendedPreset =
    presets.find((p) => p.slug === recommendedSlug) ?? presets[0];
  const selectedPreset =
    presets.find((p) => p.slug === draft.selectedPresetSlug) ?? recommendedPreset;
  const activeBuckets: PresetBucket[] =
    draft.customBuckets.length > 0
      ? draft.customBuckets
      : selectedPreset?.buckets ?? [];

  const liveAmounts = allocateBucketAmounts(
    netIncome,
    activeBuckets.map((b) => b.pct)
  );
  const pctDiff = Math.round((100 - bucketPctTotal) * 100) / 100;

  const otherPresets = presets.filter((p) => p.slug !== recommendedPreset?.slug);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-h2 text-2xl font-bold text-on-surface">
          {t.STEP4_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant max-w-2xl">
          {t.STEP4_SUBTITLE}
        </p>
      </div>

      {recommendedPreset && (
        <div
          className={`p-4 rounded-2xl border-2 transition-colors ${
            selectedPreset?.slug === recommendedPreset.slug
              ? "border-primary bg-primary/5"
              : "border-outline-variant bg-surface-container-lowest"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-label-xs text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {t.BADGE_RECOMMENDED}
              </span>
              <h3 className="font-h3 text-lg font-bold text-on-surface">
                {recommendedPreset.name}
              </h3>
              <p className="font-body-sm text-xs text-on-surface-variant">
                {recommendedPreset.description}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={selectedPreset?.slug === recommendedPreset.slug}
              onClick={() => onSelectPreset(recommendedPreset)}
              className={`min-h-11 px-4 rounded-xl font-label-md text-sm transition-all active:scale-[0.98] ${
                selectedPreset?.slug === recommendedPreset.slug
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary"
              }`}
            >
              {selectedPreset?.slug === recommendedPreset.slug
                ? "Selected"
                : "Select Plan"}
            </button>
          </div>
        </div>
      )}

      <section className="space-y-2.5" aria-labelledby="other-plans-heading">
        <h3 id="other-plans-heading" className="font-label-md text-on-surface">
          {t.LABEL_OTHER_PLANS}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {otherPresets.slice(0, 6).map((preset) => {
            const isSelected = selectedPreset?.slug === preset.slug;
            return (
              <button
                key={preset.slug}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPreset(preset)}
                className={`min-h-11 p-3.5 rounded-xl border text-left transition-all active:scale-[0.98] ${
                  isSelected
                    ? "border-primary bg-primary/10 text-on-surface"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/50"
                }`}
              >
                <div className="font-label-md text-sm font-semibold">
                  {preset.name}
                </div>
                <div className="font-body-sm text-xs text-on-surface-variant mt-0.5 line-clamp-2">
                  {preset.description}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {preset.buckets.map((b) => (
                    <span
                      key={b.key}
                      className="px-2 py-0.5 rounded-md bg-surface-container-low font-label-xs text-[11px] text-on-surface-variant"
                    >
                      {b.label} {b.pct}%
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {selectedPreset && activeBuckets.length > 0 && (
        <section
          className="p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/60 space-y-4"
          aria-labelledby="customize-buckets-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="customize-buckets-heading"
                className="font-label-md text-on-surface font-semibold"
              >
                {t.LABEL_CUSTOMIZE_BUCKETS} — {selectedPreset.name}
              </h3>
              <p className="font-body-sm text-xs text-on-surface-variant">
                {t.LABEL_LIVE_PREVIEW.replace(
                  "{income}",
                  Math.round(netIncome).toLocaleString()
                )}
              </p>
            </div>
            <div
              aria-live="polite"
              className={`px-3 py-1 rounded-full font-label-xs text-xs font-bold ${
                isBucketSumValid
                  ? "bg-primary/15 text-primary"
                  : "bg-error-container text-error"
              }`}
            >
              {t.LABEL_PCT_TOTAL}: {bucketPctTotal}%
            </div>
          </div>

          <div className="space-y-3">
            {activeBuckets.map((bucket, idx) => {
              const sliderId = `bucket-slider-${bucket.key}`;
              const amount = liveAmounts[idx] ?? 0;
              return (
                <div key={bucket.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={sliderId}
                      className="font-label-md text-sm text-on-surface flex items-center gap-2"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: bucket.color }}
                        aria-hidden="true"
                      />
                      {bucket.label}
                    </label>
                    <div className="flex items-center gap-3">
                      <AnimatedCurrency
                        value={amount}
                        showDecimals={false}
                        className="font-currency text-sm font-bold text-on-surface"
                      />
                      <span className="font-label-xs text-xs font-semibold text-on-surface-variant w-10 text-right tabular-nums">
                        {bucket.pct}%
                      </span>
                    </div>
                  </div>
                  <input
                    id={sliderId}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={bucket.pct}
                    aria-label={`${bucket.label} percentage`}
                    onChange={(e) =>
                      onUpdateBucketPct(bucket.key, Number(e.target.value))
                    }
                    className="w-full min-h-11 accent-primary cursor-pointer"
                  />
                </div>
              );
            })}
          </div>

          {!isBucketSumValid && (
            <p role="alert" className="font-label-xs text-xs text-error">
              {t.ERR_PCT_NOT_100.replace(
                "{diff}",
                `${pctDiff > 0 ? "+" : ""}${pctDiff}%`
              )}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
