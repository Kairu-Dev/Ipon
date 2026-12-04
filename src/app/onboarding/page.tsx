"use client";

import { useEnsureUser } from "@/hooks/use-ensure-user";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";

export default function OnboardingPage() {
  const { isReady, isLoading, error, retry } = useEnsureUser();

  if (error && !isLoading) {
    return (
      <div className="min-h-dvh bg-surface flex items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-sm w-full p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/60 shadow-sm text-center space-y-4"
        >
          <p className="font-h3 text-lg font-semibold text-on-surface">
            {t.ERR_LOAD_TITLE}
          </p>
          <p className="font-body-sm text-sm text-on-surface-variant">
            {t.ERR_LOAD_DESC}
          </p>
          <button
            type="button"
            onClick={retry}
            className="min-h-11 px-5 rounded-xl bg-primary text-on-primary font-label-md text-sm font-semibold hover:bg-primary-container transition-colors cursor-pointer"
          >
            {t.BTN_RETRY}
          </button>
        </div>
      </div>
    );
  }

  if (!isReady) {
    return (
      <div className="min-h-dvh bg-surface flex flex-col items-center justify-center gap-3 p-6">
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading onboarding"
          className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"
        />
        <p className="font-body-sm text-sm text-on-surface-variant">
          {t.LOADING_SETUP}
        </p>
      </div>
    );
  }

  return <OnboardingWizard />;
}
