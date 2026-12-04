"use client";

import { REPORTS_STRINGS as r } from "@/locale/reports";
import type { PlanVsActualResult } from "@/lib/finance/vitals";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";

interface PlanVsActualCardProps {
  planVsActual: PlanVsActualResult;
}

export function PlanVsActualCard({ planVsActual }: PlanVsActualCardProps) {
  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-h3 text-base font-bold text-on-surface">
            {r.PLAN_VS_ACTUAL_TITLE}
          </h2>
          <p className="font-body-sm text-xs text-on-surface-variant">
            {planVsActual.isBaselineFallback
              ? r.PLAN_VS_ACTUAL_BASELINE_NOTE
              : r.PLAN_VS_ACTUAL_PRESET_NOTE.replace(
                  "{preset}",
                  planVsActual.presetName
                )}
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-surface-container border border-outline-variant/50 font-label-xs text-xs text-on-surface self-start sm:self-auto">
          {planVsActual.presetName}
        </span>
      </div>

      <div className="space-y-3">
        {planVsActual.buckets.map((bucket) => {
          const isOver = bucket.kind !== "save" && bucket.variancePct > 5;
          const isSaveBehind = bucket.kind === "save" && bucket.variancePct < -3;
          const sign = bucket.variancePct > 0 ? "+" : "";

          return (
            <div
              key={bucket.key}
              className="rounded-xl bg-surface-container-low/60 border border-outline-variant/40 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label-md text-sm font-semibold text-on-surface">
                  {bucket.label}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-currency text-xs text-on-surface-variant tabular-nums">
                    {formatCurrency(bucket.actualAmount)} / {formatCurrency(bucket.targetAmount)}
                  </span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full font-label-xs text-xs font-semibold tabular-nums",
                      isOver || isSaveBehind
                        ? "bg-error/10 text-error"
                        : "bg-primary/15 text-primary"
                    )}
                  >
                    {sign}
                    {bucket.variancePct} pts
                  </span>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    isOver || isSaveBehind ? "bg-error" : "bg-primary"
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(0, bucket.actualPct))}%`,
                  }}
                />
              </div>

              <div className="flex items-center justify-between font-body-sm text-xs text-on-surface-variant tabular-nums">
                <span>
                  {r.PLAN_VS_ACTUAL_ACTUAL.replace(
                    "{pct}",
                    String(bucket.actualPct)
                  )}
                </span>
                <span>
                  {r.PLAN_VS_ACTUAL_TARGET.replace(
                    "{pct}",
                    String(bucket.targetPct)
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="font-body-sm text-xs text-on-surface-variant bg-surface-container-low/80 border border-outline-variant/40 rounded-xl px-3.5 py-2.5">
        {planVsActual.verdict}
      </p>
    </section>
  );
}
