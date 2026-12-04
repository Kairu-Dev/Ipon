"use client";

import { Check } from "lucide-react";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { OnboardingDraft, PriorityFocus } from "./use-onboarding-draft";

interface StepPrioritiesProps {
  draft: OnboardingDraft;
  onChange: (patch: Partial<OnboardingDraft>) => void;
}

type SignalKey =
  | "wantsStrictReset"
  | "highEssentialCosts"
  | "supportsFamily"
  | "dislikesTracking";

export function StepPriorities({ draft, onChange }: StepPrioritiesProps) {
  const handleToggleSignal = (key: SignalKey) => {
    onChange({ [key]: !draft[key] } as Partial<OnboardingDraft>);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-h2 text-2xl font-bold text-on-surface">
          {t.STEP3_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant max-w-2xl">
          {t.STEP3_SUBTITLE}
        </p>
      </div>

      <section className="space-y-2.5" aria-labelledby="priority-focus-heading">
        <h3 id="priority-focus-heading" className="font-label-md text-on-surface">
          {t.LABEL_PRIMARY_FOCUS}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {t.PRIORITY_FOCUS_OPTIONS.map((opt) => {
            const selected = draft.priorityFocus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChange({ priorityFocus: opt.value as PriorityFocus })
                }
                className={`min-h-11 p-3.5 rounded-xl border text-left transition-colors ${
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/50"
                }`}
              >
                <div className="font-label-md text-sm font-semibold">
                  {opt.label}
                </div>
                <div className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="space-y-2.5 pt-4 border-t border-outline-variant/40"
        aria-labelledby="quiz-signals-heading"
      >
        <h3 id="quiz-signals-heading" className="font-label-md text-on-surface">
          {t.LABEL_QUIZ_SIGNALS}
        </h3>
        <div className="space-y-2">
          {t.QUIZ_SIGNALS.map((signal) => {
            const checked = Boolean(draft[signal.key]);
            return (
              <button
                key={signal.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => handleToggleSignal(signal.key)}
                className={`w-full min-h-11 px-3.5 py-2.5 rounded-xl border flex items-center gap-3 text-left transition-colors ${
                  checked
                    ? "border-primary bg-primary/10 text-on-surface"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/50"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    checked
                      ? "bg-primary border-primary text-on-primary"
                      : "border-outline-variant bg-surface"
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
                <span className="font-body-sm text-sm">{signal.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
