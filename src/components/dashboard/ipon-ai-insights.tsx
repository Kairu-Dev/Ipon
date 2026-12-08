"use client";

import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useAction } from "convex/react";
import { api } from "@convex/_generated/api";
import { dashboardLocale } from "@/locale/dashboard";

interface InsightContent {
  alert: string;
  detail: string;
  bullets: string[];
}

const SYNC_DEBOUNCE_MS = 1200;
const pad = (n: number) => String(n).padStart(2, "0");

function getLocalTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function IponAIInsights() {
  const locale = dashboardLocale.aiInsights;

  const insightState = useQuery(api.insights.getInsight);
  const generateInsight = useAction(api.insights.generateInsight);

  const lastTriggeredFingerprintRef = useRef<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [actionError, setActionError] = useState<false | "generic" | "rate_limit">(false);

  const insight = insightState?.insight ?? null;
  const isStale = insightState?.isStale ?? false;
  const isBelowMinimum = insightState?.isBelowMinimum ?? false;
  const currentFingerprint = insightState?.currentFingerprint ?? null;

  useEffect(() => {
    if (!insightState || !isStale || isBelowMinimum || !currentFingerprint) return;
    if (lastTriggeredFingerprintRef.current === currentFingerprint) return;

    const timer = setTimeout(() => {
      lastTriggeredFingerprintRef.current = currentFingerprint;
      setIsSyncing(true);
      setActionError(false);

      generateInsight({ force: false })
        .then((res) => {
          if (res.status === "rate_limit") {
            setActionError("rate_limit");
          } else if (res.status === "error") {
            setActionError("generic");
          }
        })
        .catch(() => {
          setActionError("generic");
        })
        .finally(() => {
          setIsSyncing(false);
        });
    }, SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [insightState, isStale, isBelowMinimum, currentFingerprint, generateInsight]);

  const today = getLocalTodayYmd();
  const resetDate = insight?.manualRegenResetAt;
  const usedCount = resetDate === today ? (insight?.manualRegenCount ?? 0) : 0;
  const remainingRegens = Math.max(0, 3 - usedCount);

  const handleManualRegen = async () => {
    if (isRegenerating || remainingRegens <= 0) return;
    setIsRegenerating(true);
    setActionError(false);
    try {
      const res = await generateInsight({ force: true });
      if (res.status === "rate_limit") {
        setActionError("rate_limit");
      } else if (res.status === "error") {
        setActionError("generic");
      }
    } catch {
      setActionError("generic");
    } finally {
      setIsRegenerating(false);
    }
  };

  let parsedContent: InsightContent | null = null;
  if (insight?.content) {
    try {
      const parsed = JSON.parse(insight.content);
      if (
        parsed &&
        typeof parsed === "object" &&
        typeof parsed.alert === "string" &&
        typeof parsed.detail === "string" &&
        Array.isArray(parsed.bullets)
      ) {
        parsedContent = parsed as InsightContent;
      }
    } catch {
      parsedContent = null;
    }
  }

  const isLoading = insightState === undefined || (insight === null && isSyncing);
  const isFallback =
    !isLoading &&
    (isBelowMinimum || (insight === null && !actionError && !isStale));
  const isError =
    !isLoading &&
    !isBelowMinimum &&
    (actionError !== false || (insight !== null && !parsedContent));
  const hasInsight = !isLoading && !isBelowMinimum && parsedContent !== null;

  return (
    <div className="bg-surface-container-low border border-primary/20 rounded-xl p-[24px] shadow-sm flex flex-col relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -z-10" />

      <div className="flex items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="material-symbols-outlined text-primary shrink-0"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            smart_toy
          </span>
          <h2 className="font-h2 text-h2 text-on-surface truncate">{locale.title}</h2>
        </div>

        {isSyncing && hasInsight && (
          <span
            role="status"
            data-testid="ai-insights-syncing-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-label-xs text-[11px] font-semibold text-primary shrink-0"
          >
            <span className="material-symbols-outlined text-[13px] animate-spin" aria-hidden="true">
              sync
            </span>
            {locale.syncing}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex-1 flex flex-col gap-4">
          <div className="animate-pulse bg-surface-container rounded-lg h-24" />
          <div className="animate-pulse bg-surface-container rounded-lg h-16" />
          <p className="font-body-sm text-body-sm text-secondary text-center mt-2">
            {locale.loading}
          </p>
        </div>
      )}

      {!isLoading && isFallback && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-8">
          <span
            className="material-symbols-outlined text-4xl text-primary/40"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            insights
          </span>
          <p className="font-body-sm text-body-sm text-secondary max-w-[200px]">
            {locale.fallback}
          </p>
        </div>
      )}

      {!isLoading && isError && !hasInsight && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-8">
          <span className="material-symbols-outlined text-4xl text-error/40" aria-hidden="true">
            error_outline
          </span>
          <p className="font-body-sm text-body-sm text-secondary max-w-[200px]">
            {actionError === "rate_limit" ? locale.rateLimitError : locale.error}
          </p>
        </div>
      )}

      {hasInsight && parsedContent && (
        <>
          <div className="bg-surface-container-lowest border border-error-container rounded-lg p-4 mb-6 relative">
            <div className="absolute -top-3 left-4 bg-error text-on-error font-label-xs text-label-xs px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-[10px]" aria-hidden="true">
                warning
              </span>
              {locale.smartAlert}
            </div>
            <h3 className="font-h3 text-h3 text-on-surface mt-2 mb-2">
              {parsedContent.alert}
            </h3>
            <p className="font-body-sm text-body-sm text-secondary">
              {parsedContent.detail}
            </p>
          </div>

          {parsedContent.bullets.length > 0 && (
            <div className="space-y-4 mb-8 flex-1">
              {parsedContent.bullets.map((bullet, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-primary text-sm" aria-hidden="true">
                      {i === 0 ? "lightbulb" : "trending_up"}
                    </span>
                  </div>
                  <div>
                    <p className="font-body-sm text-body-sm text-on-surface">{bullet}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {actionError !== false && (
            <p
              role="alert"
              data-testid="ai-insights-inline-error"
              className="mt-3 rounded-lg bg-error-container/50 border border-error/30 px-3 py-2 font-body-sm text-xs text-on-error-container"
            >
              {actionError === "rate_limit" ? locale.rateLimitError : locale.error}
            </p>
          )}

          <div className="flex items-center justify-between mt-4 pt-4 border-t border-primary/20">
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    i < remainingRegens ? "bg-primary" : "bg-primary/20"
                  }`}
                />
              ))}
              <span className="font-label-xs text-label-xs text-primary font-medium ml-1">
                {locale.refreshesLeft.replace("{count}", String(remainingRegens))}
              </span>
            </div>

            <button
              type="button"
              onClick={handleManualRegen}
              disabled={isRegenerating || remainingRegens === 0}
              className="flex items-center gap-1 font-label-xs text-label-xs text-primary font-medium hover:text-primary-container transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-sm ${
                  isRegenerating ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                refresh
              </span>
              {isRegenerating ? locale.refreshing : locale.refreshButton}
            </button>
          </div>
        </>
      )}

      {!isLoading && (
        <Link
          href="/dashboard/budget"
          className="w-full bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 mt-6"
        >
          {locale.reviewBudget}
          <span className="material-symbols-outlined text-sm" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      )}
    </div>
  );
}
