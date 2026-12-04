"use client";

import { useState, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { REPORTS_STRINGS as r } from "@/locale/reports";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import { formatReportTransactionsCsv } from "@/lib/finance/reports";
import { FormulaDrawer } from "@/components/finance/formula-drawer";
import { VitalsOverview } from "@/components/reports/vitals-overview";
import { PlanVsActualCard } from "@/components/reports/plan-vs-actual-card";
import { SmartTipsStrip } from "@/components/reports/smart-tips-strip";
import { AuditAndLeaksPanel } from "@/components/reports/audit-and-leaks-panel";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import {
  Download,
  TrendingUp,
  TrendingDown,
  Sparkles,
  ChevronRight,
  X,
} from "lucide-react";

type PeriodKey = "this_month" | "last_month" | "3m" | "6m" | "year";
type ReportTab = "spending" | "trends" | "audit_leaks" | "goals";

function computePeriodDates(period: PeriodKey): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const pad = (n: number) => String(n).padStart(2, "0");

  const endOfCurrentMonth = new Date(y, m, 0).getDate();
  const currentTo = `${y}-${pad(m)}-${pad(endOfCurrentMonth)}`;

  if (period === "this_month") {
    return {
      from: `${y}-${pad(m)}-01`,
      to: currentTo,
    };
  }

  if (period === "last_month") {
    const prevYear = m === 1 ? y - 1 : y;
    const prevMonth = m === 1 ? 12 : m - 1;
    const lastDayPrev = new Date(prevYear, prevMonth, 0).getDate();
    return {
      from: `${prevYear}-${pad(prevMonth)}-01`,
      to: `${prevYear}-${pad(prevMonth)}-${pad(lastDayPrev)}`,
    };
  }

  if (period === "3m" || period === "6m") {
    const monthsBack = period === "3m" ? 2 : 5;
    const startObj = new Date(y, m - 1 - monthsBack, 1);
    return {
      from: `${startObj.getFullYear()}-${pad(startObj.getMonth() + 1)}-01`,
      to: currentTo,
    };
  }

  // "year"
  return {
    from: `${y}-01-01`,
    to: currentTo,
  };
}

const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: "this_month", label: r.PERIOD_THIS_MONTH },
  { key: "last_month", label: r.PERIOD_LAST_MONTH },
  { key: "3m", label: r.PERIOD_3M },
  { key: "6m", label: r.PERIOD_6M },
  { key: "year", label: r.PERIOD_YEAR },
];

export default function ReportsPage() {
  const [period, setPeriod] = useState<PeriodKey>("this_month");
  const [activeTab, setActiveTab] = useState<ReportTab>("spending");
  const [drilldownCategory, setDrilldownCategory] = useState<string | null>(
    null
  );

  const { from, to } = useMemo(() => computePeriodDates(period), [period]);
  const report = useQuery(api.reports.getReport, { from, to });
  const rawReportVitals = useQuery(api.reports.getReportVitals, { from, to });
  const reportVitals =
    rawReportVitals && "healthScore" in rawReportVitals ? rawReportVitals : null;
  const dismissTipMutation = useMutation(api.reports.dismissTip);
  const saveAuditMutation = useMutation(api.reports.saveAuditSnapshot);

  const handleExportCsv = () => {
    if (!report || report.transactions.length === 0) return;
    const csvContent = formatReportTransactionsCsv(report.transactions);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ipon-report-${from}-to-${to}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const drilldownTransactions = useMemo(() => {
    if (!report || !drilldownCategory) return [];
    return report.transactions.filter(
      (tx) =>
        tx.type === "expense" &&
        tx.category.toLowerCase() === drilldownCategory.toLowerCase()
    );
  }, [report, drilldownCategory]);

  if (!report) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-52 bg-surface-container rounded-lg animate-pulse" />
        <div className="h-40 bg-surface-container-lowest border border-outline-variant/30 rounded-2xl animate-pulse" />
      </div>
    );
  }

  const { summary } = report;

  return (
    <div className="space-y-6 pb-8">
      {/* Header & CSV Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-h1 text-2xl sm:text-3xl font-bold text-on-surface">
            {r.PAGE_TITLE}
          </h1>
          <p className="font-body-sm text-sm text-on-surface-variant">
            {r.PAGE_SUBTITLE}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={report.transactions.length === 0}
          className="min-h-11 px-4 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-label-md text-sm flex items-center justify-center gap-2 hover:bg-surface-container-low transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-primary" />
          {r.BTN_EXPORT_CSV}
        </button>
      </div>

      {/* Period Filter Chips (44px touch targets) */}
      <div className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((opt) => {
          const isSelected = period === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setPeriod(opt.key);
                setDrilldownCategory(null);
              }}
              className={cn(
                "min-h-11 px-3.5 py-2 rounded-xl font-label-xs text-xs transition-all",
                isSelected
                  ? "bg-primary text-on-primary shadow-xs"
                  : "bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Hero Summary Card (Fits above the fold on a 360px phone) */}
      <section
        aria-label="Period Financial Summary"
        className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {summary.isCurrentCycle && summary.safeToSpendPerDay !== null ? (
            <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/25">
              <p className="font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
                {r.SUMMARY_SAFE_TO_SPEND}
              </p>
              <p className="font-currency text-2xl sm:text-3xl font-bold text-primary mt-1">
                {formatCurrency(summary.safeToSpendPerDay)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                {r.SUMMARY_DAYS_LEFT.replace("{days}", String(summary.daysLeft))}
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/40">
              <p className="font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
                {r.SUMMARY_AVG_DAILY_SPEND}
              </p>
              <p className="font-currency text-2xl sm:text-3xl font-bold text-on-surface mt-1">
                {formatCurrency(
                  Math.round(
                    (summary.totalExpenses / Math.max(1, summary.daysLeft)) * 100
                  ) / 100
                )}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                {r.SUMMARY_PERIOD_DAYS.replace("{days}", String(summary.daysLeft))}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/40">
              <p className="font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
                {r.SUMMARY_SAVINGS_RATE}
              </p>
              <p className="font-currency text-xl sm:text-2xl font-bold text-on-surface mt-1">
                {summary.savingsRate}%
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                {r.SUMMARY_SAVED}: {formatCurrency(summary.totalSaved)} ·{" "}
                {r.SUMMARY_NET_SURPLUS_RATE.replace(
                  "{rate}",
                  String(summary.netSurplusRate ?? 0)
                )}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/40">
              <p className="font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
                {r.SUMMARY_NET_PERIOD}
              </p>
              <p
                className={cn(
                  "font-currency text-xl sm:text-2xl font-bold mt-1",
                  summary.netBalance >= 0 ? "text-primary" : "text-error"
                )}
              >
                {formatCurrency(summary.netBalance)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                {r.SUMMARY_INCOME} {formatCurrency(summary.totalIncome)} ·{" "}
                {r.SUMMARY_SPENDING} {formatCurrency(summary.totalExpenses)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <FormulaDrawer
            items={[
              {
                title: f.SECTION_SAVINGS_RATE,
                formula: f.FORMULA_SAVINGS_RATE,
                liveValue: `${summary.savingsRate}% saved · ${summary.netSurplusRate ?? 0}% surplus`,
                detail: `${formatCurrency(summary.totalSaved)} saved ÷ ${formatCurrency(summary.totalIncome)} earned`,
              },
              ...(summary.isCurrentCycle && summary.safeToSpendPerDay !== null
                ? [
                    {
                      title: f.SECTION_SAFE_TO_SPEND,
                      formula: f.FORMULA_SAFE_TO_SPEND,
                      liveValue: `${formatCurrency(summary.safeToSpendPerDay)} / day`,
                      detail: `${summary.daysLeft} day(s) left in cycle`,
                    },
                  ]
                : []),
              {
                title: f.SECTION_REMAINING,
                formula: f.FORMULA_REMAINING,
                liveValue: formatCurrency(summary.netBalance),
              },
              ...(reportVitals
                ? [
                    {
                      title: f.SECTION_HEALTH_SCORE,
                      formula: f.FORMULA_HEALTH_SCORE,
                      liveValue: `${reportVitals.healthScore.score}/100 (${reportVitals.healthScore.band})`,
                    },
                    {
                      title: f.SECTION_RUNWAY,
                      formula: f.FORMULA_RUNWAY,
                      liveValue:
                        reportVitals.vitals.emergencyRunwayMonths !== null
                          ? `${reportVitals.vitals.emergencyRunwayMonths} mo`
                          : "—",
                    },
                    {
                      title: f.SECTION_ADHERENCE,
                      formula: f.FORMULA_ADHERENCE,
                      liveValue:
                        reportVitals.vitals.budgetAdherencePct !== null
                          ? `${reportVitals.vitals.budgetAdherencePct}%`
                          : "—",
                    },
                    {
                      title: f.SECTION_DTI,
                      formula: f.FORMULA_DTI,
                      liveValue:
                        reportVitals.vitals.dtiPct !== null
                          ? `${reportVitals.vitals.dtiPct}%`
                          : "Optional",
                    },
                    {
                      title: f.SECTION_PLAN_VS_ACTUAL,
                      formula: f.FORMULA_PLAN_VS_ACTUAL,
                      liveValue: reportVitals.planVsActual.presetName,
                    },
                  ]
                : []),
            ]}
          />
        </div>

        {/* Rule-based Insights Strip (fallback when vitals not yet loaded) */}
        {!reportVitals && (
          <div className="pt-2 border-t border-outline-variant/30">
            {report.insights.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-label-xs text-xs text-primary">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{r.INSIGHTS_HEADING}</span>
                </div>
                <ul className="space-y-1 text-xs sm:text-sm text-on-surface">
                  {report.insights.map((text, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-primary font-bold">•</span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-surface-container-low/50 text-xs text-on-surface-variant">
                <p className="font-label-md text-on-surface">
                  {r.INSIGHTS_EMPTY_TITLE}
                </p>
                <p>{r.INSIGHTS_EMPTY_DESC}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {reportVitals && (
        <>
          <VitalsOverview
            healthScore={reportVitals.healthScore}
            vitals={reportVitals.vitals}
            formulaItems={[
              {
                title: f.SECTION_HEALTH_SCORE,
                formula: f.FORMULA_HEALTH_SCORE,
                liveValue: `${reportVitals.healthScore.score}/100`,
              },
              {
                title: f.SECTION_SAVINGS_RATE,
                formula: f.FORMULA_SAVINGS_RATE,
                liveValue: `${reportVitals.vitals.savingsRatePct}%`,
              },
              {
                title: f.SECTION_RUNWAY,
                formula: f.FORMULA_RUNWAY,
                liveValue:
                  reportVitals.vitals.emergencyRunwayMonths !== null
                    ? `${reportVitals.vitals.emergencyRunwayMonths} mo`
                    : "—",
              },
              {
                title: f.SECTION_ADHERENCE,
                formula: f.FORMULA_ADHERENCE,
                liveValue:
                  reportVitals.vitals.budgetAdherencePct !== null
                    ? `${reportVitals.vitals.budgetAdherencePct}%`
                    : "—",
              },
              {
                title: f.SECTION_DTI,
                formula: f.FORMULA_DTI,
                liveValue:
                  reportVitals.vitals.dtiPct !== null
                    ? `${reportVitals.vitals.dtiPct}%`
                    : "Optional",
              },
            ]}
          />

          <PlanVsActualCard planVsActual={reportVitals.planVsActual} />

          <SmartTipsStrip
            tips={reportVitals.tips}
            onDismiss={(ruleId, cooldownDays) => {
              void dismissTipMutation({ ruleId, cooldownDays });
            }}
          />
        </>
      )}

      {/* Progressive Disclosure Tabs (Spending | Trends | Audit & Leaks | Goals) */}
      <div
        role="tablist"
        aria-label="Report Sections"
        className="flex flex-wrap sm:flex-nowrap p-1 bg-surface-container rounded-xl border border-outline-variant/40 gap-1"
      >
        {(
          [
            { key: "spending", label: r.TAB_SPENDING },
            { key: "trends", label: r.TAB_TRENDS },
            { key: "audit_leaks", label: r.TAB_AUDIT_LEAKS },
            { key: "goals", label: r.TAB_GOALS },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "flex-1 min-h-11 py-2 rounded-lg font-label-md text-sm transition-all",
                active
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SPENDING */}
      {activeTab === "spending" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Spending by Category */}
          <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4">
            <div>
              <h2 className="font-h3 text-lg font-semibold text-on-surface">
                {r.SECTION_BY_CATEGORY}
              </h2>
              <p className="font-body-sm text-xs text-on-surface-variant">
                {r.SECTION_BY_CATEGORY_SUB}
              </p>
            </div>

            {report.categories.length === 0 ? (
              <p className="font-body-sm text-sm text-on-surface-variant py-4">
                {r.EMPTY_CATEGORIES}
              </p>
            ) : (
              <div className="space-y-2.5">
                {report.categories.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    aria-label={`Inspect ${cat.category}`}
                    onClick={() =>
                      setDrilldownCategory((prev) =>
                        prev === cat.category ? null : cat.category
                      )
                    }
                    className="w-full min-h-11 p-3 rounded-xl border border-outline-variant/50 hover:border-primary/50 hover:bg-surface-container-low/40 transition-all text-left space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-label-md text-sm text-on-surface truncate">
                          {cat.category}
                        </span>
                        <span className="font-label-xs text-xs text-on-surface-variant">
                          ({cat.sharePct}%)
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {cat.deltaPct !== null && cat.deltaPct !== 0 && (
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full font-label-xs text-[11px] flex items-center gap-0.5",
                              cat.deltaPct > 0
                                ? "bg-tertiary-fixed text-on-tertiary-fixed"
                                : "bg-primary/15 text-primary"
                            )}
                          >
                            {cat.deltaPct > 0 ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : (
                              <TrendingDown className="w-3 h-3" />
                            )}
                            {cat.deltaPct > 0
                              ? `+${cat.deltaPct}%`
                              : `${cat.deltaPct}%`}
                          </span>
                        )}
                        <span className="font-currency text-sm font-bold text-on-surface">
                          {formatCurrency(cat.spent)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-on-surface-variant" />
                      </div>
                    </div>

                    <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, cat.sharePct)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Category Drilldown List */}
            {drilldownCategory && (
              <div className="mt-4 p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-label-md text-sm text-on-surface">
                    {r.DRILLDOWN_TITLE.replace("{category}", drilldownCategory)}
                  </h3>
                  <button
                    type="button"
                    aria-label={r.BTN_CLOSE_DRILLDOWN}
                    onClick={() => setDrilldownCategory(null)}
                    className="min-h-9 px-2.5 py-1 rounded-lg text-xs font-label-xs text-on-surface-variant hover:bg-surface-container flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    {r.BTN_CLOSE_DRILLDOWN}
                  </button>
                </div>

                <ul className="divide-y divide-outline-variant/30 text-xs">
                  {drilldownTransactions.map((tx) => (
                    <li
                      key={tx._id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-label-md text-on-surface truncate">
                          {tx.title}
                        </p>
                        <p className="text-on-surface-variant">
                          {tx.date} · {tx.paymentMethod}
                        </p>
                      </div>
                      <span className="font-currency font-bold text-on-surface shrink-0">
                        {formatCurrency(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Budget vs Actual */}
          <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4">
            <h2 className="font-h3 text-lg font-semibold text-on-surface">
              {r.SECTION_BUDGET_VS_ACTUAL}
            </h2>

            {report.budgetComparison.length === 0 ? (
              <p className="font-body-sm text-sm text-on-surface-variant py-4">
                {r.EMPTY_BUDGETS}
              </p>
            ) : (
              <div className="space-y-3">
                {report.budgetComparison.map((b) => (
                  <div
                    key={b.category}
                    className="p-3 rounded-xl border border-outline-variant/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label-md text-sm text-on-surface">
                        {b.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full font-label-xs text-[11px]",
                            b.status === "exceeded"
                              ? "bg-error-container text-on-error-container font-bold"
                              : b.status === "warning"
                                ? "bg-tertiary-fixed text-on-tertiary-fixed font-semibold"
                                : "bg-primary/15 text-primary"
                          )}
                        >
                          {b.status === "exceeded"
                            ? r.BADGE_OVER_BUDGET
                            : b.status === "warning"
                              ? r.BADGE_NEAR_LIMIT
                              : r.BADGE_ON_TRACK}
                        </span>
                        <span className="font-label-xs text-xs text-on-surface-variant">
                          {b.pct}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-on-surface-variant">
                      <span>
                        {formatCurrency(b.spent)} of {formatCurrency(b.limit)}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          b.status === "exceeded"
                            ? "bg-error"
                            : b.status === "warning"
                              ? "bg-warning"
                              : "bg-primary"
                        )}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TRENDS */}
      {activeTab === "trends" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Cash Flow Over Time */}
            <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4">
              <h2 className="font-h3 text-lg font-semibold text-on-surface">
                {r.SECTION_CASH_FLOW}
              </h2>
              {report.cashFlowBuckets.length === 0 ? (
                <p className="font-body-sm text-sm text-on-surface-variant">
                  {r.EMPTY_TRENDS}
                </p>
              ) : (
                <>
                  <div className="h-52 w-full" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.cashFlowBuckets}>
                        <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "var(--theme-on-surface-variant)" }} />
                        <YAxis tick={{ fontSize: 11, fill: "var(--theme-on-surface-variant)" }} />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "var(--theme-surface-container-lowest)",
                            borderColor: "var(--theme-outline-variant)",
                            color: "var(--theme-on-surface)",
                            borderRadius: "12px",
                          }}
                        />
                        <Bar
                          dataKey="income"
                          fill="var(--theme-sage)"
                          name="Income"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="expenses"
                          fill="var(--theme-error)"
                          name="Spending"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  {/* Screen-reader accessible text equivalent */}
                  <ul className="divide-y divide-outline-variant/30 text-xs">
                    {report.cashFlowBuckets.map((b) => (
                      <li
                        key={b.bucket}
                        className="py-1.5 flex items-center justify-between"
                      >
                        <span className="font-label-xs text-on-surface">
                          {b.bucket}
                        </span>
                        <span className="text-on-surface-variant">
                          +{formatCurrency(b.income)} / -{formatCurrency(b.expenses)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {/* Spending by Weekday */}
            <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4">
              <h2 className="font-h3 text-lg font-semibold text-on-surface">
                {r.SECTION_WEEKDAY}
              </h2>
              <div className="h-52 w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.weekdayBreakdown}>
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--theme-on-surface-variant)" }} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--theme-on-surface-variant)" }} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--theme-surface-container-lowest)",
                        borderColor: "var(--theme-outline-variant)",
                        color: "var(--theme-on-surface)",
                        borderRadius: "12px",
                      }}
                    />
                    <Bar
                      dataKey="spent"
                      fill="var(--theme-primary)"
                      name="Spent"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {report.weekdayBreakdown.map((w) => (
                  <li
                    key={w.day}
                    className="p-2 rounded-lg bg-surface-container-low flex items-center justify-between"
                  >
                    <span className="font-label-xs text-on-surface">
                      {w.day}
                    </span>
                    <span className="font-currency text-on-surface-variant">
                      {formatCurrency(w.spent)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Method Split */}
            <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-3">
              <h2 className="font-h3 text-lg font-semibold text-on-surface">
                {r.SECTION_PAYMENT_METHODS}
              </h2>
              {report.paymentMethods.length === 0 ? (
                <p className="font-body-sm text-sm text-on-surface-variant">
                  {r.EMPTY_TRENDS}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.paymentMethods.map((pm) => (
                    <li
                      key={pm.paymentMethod}
                      className="p-3 rounded-xl border border-outline-variant/50 flex items-center justify-between"
                    >
                      <span className="font-label-md text-sm text-on-surface">
                        {pm.paymentMethod}
                      </span>
                      <span className="font-currency text-sm font-bold text-on-surface">
                        {formatCurrency(pm.spent)} ({pm.sharePct}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Top Merchants */}
            <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-3">
              <h2 className="font-h3 text-lg font-semibold text-on-surface">
                {r.SECTION_TOP_MERCHANTS}
              </h2>
              {report.topMerchants.length === 0 ? (
                <p className="font-body-sm text-sm text-on-surface-variant">
                  {r.EMPTY_TRENDS}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {report.topMerchants.map((m) => (
                    <li
                      key={m.merchant}
                      className="p-3 rounded-xl border border-outline-variant/50 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-label-md text-sm text-on-surface">
                          {m.merchant}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {m.count} transaction(s)
                        </p>
                      </div>
                      <span className="font-currency text-sm font-bold text-on-surface">
                        {formatCurrency(m.spent)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT & LEAKS */}
      {activeTab === "audit_leaks" && reportVitals && (
        <AuditAndLeaksPanel
          forecast={reportVitals.forecast}
          cycleSplit={reportVitals.cycleSplit}
          lifestyleCreep={reportVitals.lifestyleCreep}
          leaks={reportVitals.leaks}
          healthScore={reportVitals.healthScore}
          walletSummary={reportVitals.walletSummary}
          latestAudit={reportVitals.latestAudit}
          onSaveAudit={async (input) => {
            await saveAuditMutation(input);
          }}
        />
      )}

      {/* TAB 4: GOALS */}
      {activeTab === "goals" && (
        <section className="p-4 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xs space-y-4">
          <h2 className="font-h3 text-lg font-semibold text-on-surface">
            {r.SECTION_GOAL_PACE}
          </h2>
          {report.goalPace.length === 0 ? (
            <p className="font-body-sm text-sm text-on-surface-variant">
              {r.EMPTY_GOALS}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.goalPace.map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-xl border border-outline-variant/50 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-on-surface">
                      {g.name}
                    </span>
                    <span className="font-label-xs text-xs text-primary font-bold">
                      {g.progressPct}%
                    </span>
                  </div>

                  <p className="font-currency text-sm text-on-surface">
                    {formatCurrency(g.savedAmount)} / {formatCurrency(g.targetAmount)}
                  </p>

                  <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${Math.min(100, g.progressPct)}%` }}
                    />
                  </div>

                  <p className="font-body-sm text-xs text-on-surface-variant">
                    {g.requiredPerMonth > 0
                      ? r.GOAL_PACE_NEEDED.replace(
                          "{amount}",
                          g.requiredPerMonth.toLocaleString("en-PH")
                        ).replace("{deadline}", g.deadline)
                      : r.GOAL_COMPLETED_LABEL}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
