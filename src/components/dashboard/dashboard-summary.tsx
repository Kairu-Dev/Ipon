"use client";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { dashboardLocale } from "@/locale/dashboard";
import { formatCurrency } from "@/lib/formatters";
import { getMonthOverMonthDates, calculateSafeToSpend } from "@/lib/finance";
import { InfoTooltip } from "@/components/ui/info-tooltip";

// Shows a trend indicator comparing current vs previous month.
// Handles three states: positive (green up), negative (red down), flat, and N/A (no data).
function TrendIndicator({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.noComparison} side="bottom">
        <span className="font-body-sm text-body-sm text-secondary">{dashboardLocale.summary.noComparison}</span>
      </InfoTooltip>
    );
  }
  if (value > 1) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.trendUp.replace("{value}", value.toString())} side="bottom">
        <span className="font-body-sm text-body-sm text-primary flex items-center gap-1">
          <span className="material-symbols-outlined text-xs">trending_up</span>
          +{value}% {dashboardLocale.summary.vsLastMonth}
        </span>
      </InfoTooltip>
    );
  }
  if (value < -1) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.trendDown.replace("{value}", Math.abs(value).toString())} side="bottom">
        <span className="font-body-sm text-body-sm text-error flex items-center gap-1">
          <span className="material-symbols-outlined text-xs">trending_down</span>
          {value}% {dashboardLocale.summary.vsLastMonth}
        </span>
      </InfoTooltip>
    );
  }
  return (
    <InfoTooltip content={dashboardLocale.tooltips.trendFlat} side="bottom">
      <span className="font-body-sm text-body-sm text-secondary flex items-center gap-1">
        <span className="material-symbols-outlined text-xs">trending_flat</span>
        {value}% {dashboardLocale.summary.vsLastMonth}
      </span>
    </InfoTooltip>
  );
}

export function DashboardSummary() {
  const { currentMonth, previousMonth } = getMonthOverMonthDates();

  const totals = useQuery(api.transactions.getTotals, { month: currentMonth });
  const trend = useQuery(api.transactions.getMonthOverMonthTrend, {
    currentMonth,
    previousMonth,
  });

  // If loading, show 0 as fallback or keep empty
  const income = totals?.totalIncome || 0;
  const expense = totals?.totalExpenses || 0;
  const remaining = totals?.remainingBalance || 0;

  // Calculate safe to spend this week — client-side only, no extra query needed
  const safeToSpend = calculateSafeToSpend(remaining);

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {/* Total Income */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-label-md text-label-md font-bold text-secondary">{dashboardLocale.summary.totalIncome}</h3>
          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-base">arrow_downward</span>
          </div>
        </div>
        <div>
          <div className="font-display text-display font-extrabold text-on-surface mb-1 tabular-nums">{formatCurrency(income)}</div>
          <TrendIndicator value={trend?.incomeTrend} />
        </div>
      </div>

      {/* Total Expenses */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-label-md text-label-md font-bold text-secondary">{dashboardLocale.summary.totalExpenses}</h3>
          <div className="w-9 h-9 rounded-xl bg-error-container/70 border border-error/20 flex items-center justify-center text-error">
            <span className="material-symbols-outlined text-base">arrow_upward</span>
          </div>
        </div>
        <div>
          <div className="font-display text-display font-extrabold text-on-surface mb-1 tabular-nums">{formatCurrency(expense)}</div>
          <TrendIndicator value={trend?.expenseTrend} />
        </div>
      </div>

      {/* Remaining Balance */}
      <div
        className={`rounded-2xl p-6 flex flex-col justify-between transition-all ${
          remaining < 0
            ? "bg-error-container/40 border border-error/30 shadow-xs text-on-surface"
            : "bg-primary shadow-md text-on-primary"
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <InfoTooltip content={dashboardLocale.tooltips.remainingBalance} side="top">
            <h3
              className={`font-label-md text-label-md font-bold ${
                remaining < 0 ? "text-error" : "text-primary-fixed-dim opacity-95"
              }`}
            >
              {dashboardLocale.summary.remainingBalance}
            </h3>
          </InfoTooltip>
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              remaining < 0
                ? "bg-error-container text-error"
                : "bg-white/20 text-on-primary backdrop-blur-sm"
            }`}
          >
            <span className="material-symbols-outlined text-base">account_balance_wallet</span>
          </div>
        </div>
        <div>
          <div
            className={`font-display text-display font-extrabold mb-1 tabular-nums ${
              remaining < 0 ? "text-error" : "text-on-primary"
            }`}
          >
            {formatCurrency(remaining)}
          </div>
          <InfoTooltip content={dashboardLocale.tooltips.safeToSpend} side="bottom">
            <span
              className={`font-body-sm text-body-sm font-semibold tabular-nums ${
                remaining < 0 ? "text-secondary" : "text-primary-fixed-dim opacity-95"
              }`}
            >
              {dashboardLocale.summary.safeToSpend}: {formatCurrency(safeToSpend)}
            </span>
          </InfoTooltip>
        </div>
      </div>
    </section>
  );
}
