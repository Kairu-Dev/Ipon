"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { dashboardLocale } from "@/locale/dashboard";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import { formatCurrency } from "@/lib/formatters";
import {
  getMonthOverMonthDates,
  calculateSafeToSpendPerDay,
} from "@/lib/finance";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { FormulaDrawer } from "@/components/finance/formula-drawer";
import { PaydayHorizonRing } from "@/components/dashboard/payday-horizon-ring";
import { AnimatedCurrency } from "@/components/motion/animated-currency";
import { getTimeOfDayMood, type TimeOfDayMood } from "@/lib/motion";
import { useTheme } from "@/lib/theme";
import { useUIStore } from "@/store/ui-store";

function TrendBadge({
  value,
  inverted,
}: {
  value: number | null | undefined;
  inverted?: boolean;
}) {
  const tooltipIconClass = inverted
    ? "horizon-hero-label text-on-primary/85 group-hover:text-on-primary"
    : "text-on-surface-variant/80 group-hover:text-on-surface";

  if (value === null || value === undefined) {
    return (
      <InfoTooltip
        content={dashboardLocale.tooltips.noComparison}
        side="bottom"
        iconClassName={tooltipIconClass}
      >
        <span
          className={`font-body-sm text-[11px] ${
            inverted ? "horizon-hero-label text-on-primary/85" : "text-on-surface-variant"
          }`}
        >
          —
        </span>
      </InfoTooltip>
    );
  }
  if (value > 1) {
    return (
      <InfoTooltip
        content={dashboardLocale.tooltips.trendUp.replace("{value}", value.toString())}
        side="bottom"
        iconClassName={tooltipIconClass}
      >
        <span
          className={`font-label-xs text-[11px] inline-flex items-center gap-0.5 tabular-nums ${
            inverted ? "horizon-hero-label text-on-primary/95" : "text-sage"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
            trending_up
          </span>
          +{value}%
        </span>
      </InfoTooltip>
    );
  }
  if (value < -1) {
    return (
      <InfoTooltip
        content={dashboardLocale.tooltips.trendDown.replace(
          "{value}",
          Math.abs(value).toString()
        )}
        side="bottom"
        iconClassName={tooltipIconClass}
      >
        <span
          className={`font-label-xs text-[11px] inline-flex items-center gap-0.5 tabular-nums ${
            inverted ? "horizon-hero-label text-on-primary/95" : "text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
            trending_down
          </span>
          {value}%
        </span>
      </InfoTooltip>
    );
  }
  return (
    <InfoTooltip
      content={dashboardLocale.tooltips.trendFlat}
      side="bottom"
      iconClassName={tooltipIconClass}
    >
      <span
        className={`font-label-xs text-[11px] inline-flex items-center gap-0.5 tabular-nums ${
          inverted ? "horizon-hero-label text-on-primary/90" : "text-on-surface-variant"
        }`}
      >
        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
          trending_flat
        </span>
        {value}%
      </span>
    </InfoTooltip>
  );
}

function getHeroAtmosphereGradient(
  mood: TimeOfDayMood,
  isCharlotte: boolean
): string {
  if (mood === "golden") {
    return isCharlotte
      ? "radial-gradient(ellipse 85% 75% at 85% 15%, rgba(232, 201, 149, 0.24), transparent 70%)"
      : "radial-gradient(ellipse 85% 75% at 85% 15%, rgba(255, 221, 184, 0.22), transparent 70%)";
  }
  if (mood === "night") {
    return isCharlotte
      ? "radial-gradient(ellipse 85% 75% at 80% 10%, rgba(157, 189, 212, 0.2), transparent 70%)"
      : "radial-gradient(ellipse 85% 75% at 80% 10%, rgba(127, 252, 151, 0.16), transparent 70%)";
  }
  return isCharlotte
    ? "radial-gradient(ellipse 85% 75% at 85% 15%, rgba(214, 230, 242, 0.22), transparent 70%)"
    : "radial-gradient(ellipse 85% 75% at 85% 15%, rgba(220, 255, 228, 0.2), transparent 70%)";
}

export function DashboardSummary() {
  const { currentMonth, previousMonth } = getMonthOverMonthDates();
  const { isCharlotte, isDark } = useTheme();
  const openTransactionModal = useUIStore((s) => s.openTransactionModal);

  const totals = useQuery(api.transactions.getTotals, { month: currentMonth });
  const trend = useQuery(api.transactions.getMonthOverMonthTrend, {
    currentMonth,
    previousMonth,
  });
  const currentUser = useQuery(api.users.getCurrentUser);
  const walletSummary = useQuery(api.paymentMethods.listWithBalances, {});

  const income = totals?.totalIncome || 0;
  const expense = totals?.totalExpenses || 0;
  const saved = totals?.totalSaved || 0;
  const remaining = totals?.remainingBalance || 0;
  const isNegative = remaining < 0;

  const {
    safeToSpendPerDay,
    daysLeft,
    dayOfCycle,
    totalDaysInCycle,
    cycleProgressPct,
  } = calculateSafeToSpendPerDay({
    totalIncome: income,
    totalExpenses: expense,
    totalSaved: saved,
    paydayCycle: currentUser?.paydayCycle,
  });

  const totalWalletBalance = walletSummary?.totalWalletBalance ?? 0;
  const activeWallets = (walletSummary?.wallets ?? []).filter(
    (w) => Math.abs(w.runningBalance) > 0.005
  );
  const mood = getTimeOfDayMood(undefined, isDark);

  const timelineText = dashboardLocale.summary.cycleTimeline
    .replace("{day}", String(dayOfCycle))
    .replace("{total}", String(totalDaysInCycle))
    .replace("{daysLeft}", String(daysLeft));

  const secondaryLabelClass = isNegative
    ? "text-on-surface-variant"
    : "horizon-hero-label text-on-primary/90";
  const heroTooltipIconClass = isNegative
    ? "text-error group-hover:text-on-error-container"
    : "horizon-hero-label text-on-primary/85 group-hover:text-on-primary";

  return (
    <section
      aria-label={dashboardLocale.summary.safeToSpendToday}
      className={`relative overflow-hidden -mx-4 sm:mx-0 rounded-none sm:rounded-2xl border transition-colors shadow-sm ${
        isNegative
          ? "bg-error-container text-on-error-container border-error/40"
          : isCharlotte
            ? "bg-primary text-on-primary border-primary/25"
            : "bg-primary text-on-primary border-primary/20"
      }`}
    >
      {!isNegative && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: getHeroAtmosphereGradient(mood, isCharlotte),
          }}
        />
      )}

      {!isNegative && (
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-20"
        >
          <path
            d="M0 95 Q 300 20 600 95"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      )}

      <div className="relative z-10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <PaydayHorizonRing
              progressPct={cycleProgressPct}
              daysLeft={daysLeft}
              timelineLabel={timelineText}
              daysShortLabel={
                daysLeft === 1
                  ? dashboardLocale.summary.horizonRingDayShort
                  : dashboardLocale.summary.horizonRingDaysShort
              }
              isNegative={isNegative}
            />

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <InfoTooltip
                  content={dashboardLocale.tooltips.safeToSpend}
                  side="bottom"
                  iconClassName={heroTooltipIconClass}
                >
                  <span
                    className={`font-label-md text-xs sm:text-sm font-bold uppercase tracking-wider ${secondaryLabelClass}`}
                  >
                    {dashboardLocale.summary.safeToSpendToday}
                  </span>
                </InfoTooltip>

                {isNegative && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-error text-on-error px-2.5 py-0.5 text-xs font-bold">
                    <span
                      className="material-symbols-outlined text-[14px]"
                      aria-hidden="true"
                    >
                      warning
                    </span>
                    {dashboardLocale.summary.overspentBadge}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-2.5">
                <AnimatedCurrency
                  value={safeToSpendPerDay}
                  showDecimals={false}
                  className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight"
                />
                <span className={`font-body-sm text-xs ${secondaryLabelClass}`}>
                  {dashboardLocale.summary.safeToSpend}
                </span>
              </div>

              <div
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs pt-0.5"
                data-testid="payday-cycle-timeline"
              >
                <span className={`font-label-sm font-semibold tabular-nums ${secondaryLabelClass}`}>
                  {timelineText}
                </span>
                <span aria-hidden="true" className={secondaryLabelClass}>
                  ·
                </span>
                <span className={`font-label-xs tabular-nums ${secondaryLabelClass}`}>
                  {dashboardLocale.summary.daysLeftInCycle.replace(
                    "{days}",
                    String(daysLeft)
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start">
            <FormulaDrawer
              triggerLabel={f.TRIGGER_LABEL}
              triggerClassName={
                isNegative
                  ? "bg-surface-container-lowest/90 border-error/30 text-on-surface hover:bg-surface-container-lowest"
                  : "bg-on-primary/12 border-on-primary/25 text-on-primary hover:bg-on-primary/20 hover:text-on-primary"
              }
              items={[
                {
                  title: f.SECTION_REMAINING,
                  formula: f.FORMULA_REMAINING,
                  liveValue: formatCurrency(remaining),
                  detail: `${formatCurrency(income)} − ${formatCurrency(expense)} − ${formatCurrency(saved)}`,
                },
                {
                  title: f.SECTION_SAFE_TO_SPEND,
                  formula: f.FORMULA_SAFE_TO_SPEND,
                  liveValue: `${formatCurrency(safeToSpendPerDay)}/day`,
                  detail: `${formatCurrency(Math.max(0, remaining))} ÷ ${daysLeft} day(s) · ${
                    currentUser?.paydayCycle
                      ? `Payday cycle: ${currentUser.paydayCycle}`
                      : "Cycle: remaining days in this month"
                  }`,
                },
                {
                  title: f.SECTION_WALLETS,
                  formula: f.FORMULA_WALLETS,
                  liveValue: formatCurrency(totalWalletBalance),
                  detail: `${walletSummary?.wallets.length ?? 0} active wallet(s)`,
                },
              ]}
            />
          </div>
        </div>

        {income === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-on-primary/10 border border-on-primary/20">
            <p
              data-testid="no-monthly-income-hint"
              className={`font-body-sm text-xs ${secondaryLabelClass}`}
            >
              {dashboardLocale.summary.noMonthlyIncomeHint}
            </p>
            <button
              type="button"
              onClick={() => openTransactionModal("income")}
              className={`min-h-11 px-4 rounded-xl font-label-md text-xs font-bold inline-flex items-center gap-1.5 transition-transform active:scale-[0.98] cursor-pointer ${
                isNegative
                  ? "bg-error text-on-error hover:opacity-95"
                  : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              {dashboardLocale.summary.logPaydayCta}
            </button>
          </div>
        )}

        <div
          data-testid="hero-secondary-strip"
          className={`grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t ${
            isNegative ? "border-error/20" : "border-on-primary/20"
          }`}
        >
          <div className="space-y-0.5">
            <div className="min-h-5 flex items-center gap-1.5">
              <span className={`font-label-xs text-[11px] font-semibold ${secondaryLabelClass}`}>
                {dashboardLocale.summary.incomeLabel}
              </span>
              <TrendBadge value={trend?.incomeTrend} inverted={!isNegative} />
            </div>
            <AnimatedCurrency
              value={income}
              showDecimals={false}
              className="font-currency text-base sm:text-lg font-bold block"
            />
          </div>

          <div className="space-y-0.5">
            <div className="min-h-5 flex items-center gap-1.5">
              <span className={`font-label-xs text-[11px] font-semibold ${secondaryLabelClass}`}>
                {dashboardLocale.summary.spentLabel}
              </span>
              <TrendBadge value={trend?.expenseTrend} inverted={!isNegative} />
            </div>
            <AnimatedCurrency
              value={expense}
              showDecimals={false}
              className="font-currency text-base sm:text-lg font-bold block"
            />
          </div>

          <div className="space-y-0.5">
            <div className="min-h-5 flex items-center">
              <span className={`font-label-xs text-[11px] font-semibold ${secondaryLabelClass}`}>
                {dashboardLocale.summary.savedLabel}
              </span>
            </div>
            <AnimatedCurrency
              value={saved}
              showDecimals={false}
              className="font-currency text-base sm:text-lg font-bold block"
            />
          </div>

          <div className="space-y-0.5">
            <div className="min-h-5 flex items-center">
              <InfoTooltip
                content={dashboardLocale.tooltips.remainingBalance}
                side="bottom"
                iconClassName={heroTooltipIconClass}
              >
                <span className={`font-label-xs text-[11px] font-semibold ${secondaryLabelClass}`}>
                  {dashboardLocale.summary.remainingLabel}
                </span>
              </InfoTooltip>
            </div>
            <AnimatedCurrency
              value={remaining}
              showDecimals={false}
              className="font-currency text-base sm:text-lg font-bold block"
            />
          </div>
        </div>
      </div>

      <section
        data-testid="dashboard-wallet-balances"
        aria-label={dashboardLocale.summary.walletBalancesTitle}
        className="relative z-10 bg-surface-container-lowest text-on-surface border-t border-outline-variant/40 px-4 sm:px-6 py-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-base text-primary"
              aria-hidden="true"
            >
              account_balance_wallet
            </span>
            <h3 className="font-label-md text-xs sm:text-sm font-bold text-on-surface">
              {dashboardLocale.summary.walletBalancesTitle}
            </h3>
            <span className="font-label-xs text-xs text-on-surface-variant tabular-nums">
              · {dashboardLocale.summary.totalWalletBalance}:{" "}
              <strong className="text-on-surface font-bold">
                {formatCurrency(totalWalletBalance)}
              </strong>
            </span>
          </div>

          <Link
            href="/dashboard/settings"
            className="min-h-11 px-2.5 rounded-xl inline-flex items-center gap-1 font-label-xs text-xs font-semibold text-primary hover:bg-surface-container-low transition-colors"
          >
            {dashboardLocale.summary.manageWallets}
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto snap-x scrollbar-hide pb-0.5 sm:flex-wrap sm:overflow-visible">
          {activeWallets.length > 0 ? (
            activeWallets.map((wallet) => (
              <div
                key={wallet._id}
                className="shrink-0 snap-start min-h-11 inline-flex items-center gap-2 rounded-xl border border-outline-variant/50 bg-surface-container-low/70 px-3.5 py-2"
              >
                <span className="font-label-sm text-xs font-semibold text-on-surface-variant">
                  {wallet.name}
                </span>
                <span className="font-currency text-sm font-bold text-on-surface tabular-nums">
                  {formatCurrency(wallet.runningBalance)}
                </span>
              </div>
            ))
          ) : (
            <p className="font-body-sm text-xs text-on-surface-variant py-1">
              {dashboardLocale.summary.walletBalancesEmpty}
            </p>
          )}

          <button
            type="button"
            onClick={() => openTransactionModal("transfer")}
            className="shrink-0 snap-start min-h-11 inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2 font-label-sm text-xs font-bold text-primary hover:bg-primary/15 transition-all active:scale-[0.98] cursor-pointer"
          >
            {dashboardLocale.summary.transferChip}
          </button>
        </div>
      </section>
    </section>
  );
}
