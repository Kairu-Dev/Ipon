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
import { useTheme } from "@/lib/theme";

function TrendIndicator({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.noComparison} side="bottom">
        <span className="font-body-sm text-body-sm text-secondary">
          {dashboardLocale.summary.noComparison}
        </span>
      </InfoTooltip>
    );
  }
  if (value > 1) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.trendUp.replace("{value}", value.toString())} side="bottom">
        <span className="font-body-sm text-body-sm text-sage flex items-center gap-1">
          <span className="material-symbols-outlined text-xs" aria-hidden="true">trending_up</span>
          +{value}% {dashboardLocale.summary.vsLastMonth}
        </span>
      </InfoTooltip>
    );
  }
  if (value < -1) {
    return (
      <InfoTooltip content={dashboardLocale.tooltips.trendDown.replace("{value}", Math.abs(value).toString())} side="bottom">
        <span className="font-body-sm text-body-sm text-error flex items-center gap-1">
          <span className="material-symbols-outlined text-xs" aria-hidden="true">trending_down</span>
          {value}% {dashboardLocale.summary.vsLastMonth}
        </span>
      </InfoTooltip>
    );
  }
  return (
    <InfoTooltip content={dashboardLocale.tooltips.trendFlat} side="bottom">
      <span className="font-body-sm text-body-sm text-secondary flex items-center gap-1">
        <span className="material-symbols-outlined text-xs" aria-hidden="true">trending_flat</span>
        {value}% {dashboardLocale.summary.vsLastMonth}
      </span>
    </InfoTooltip>
  );
}

export function DashboardSummary() {
  const { currentMonth, previousMonth } = getMonthOverMonthDates();
  const { isCharlotte } = useTheme();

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

  const { safeToSpendPerDay, daysLeft } = calculateSafeToSpendPerDay({
    totalIncome: income,
    totalExpenses: expense,
    totalSaved: saved,
    paydayCycle: currentUser?.paydayCycle,
  });
  const totalWalletBalance = walletSummary?.totalWalletBalance ?? 0;
  const activeWallets = (walletSummary?.wallets ?? []).filter(
    (w) => Math.abs(w.runningBalance) > 0.005
  );

  return (
    <div className="space-y-4">
    <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {/* Total Income */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-label-md text-label-md font-bold text-secondary">
            {dashboardLocale.summary.totalIncome}
          </h3>
          <div className="w-9 h-9 rounded-xl bg-sage/12 border border-sage/25 flex items-center justify-center text-sage">
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_downward</span>
          </div>
        </div>
        <div>
          <div className="font-display text-display font-extrabold text-on-surface mb-1 tabular-nums">
            {formatCurrency(income)}
          </div>
          <TrendIndicator value={trend?.incomeTrend} />
        </div>
      </div>

      {/* Total Expenses */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-label-md text-label-md font-bold text-secondary">
            {dashboardLocale.summary.totalExpenses}
          </h3>
          <div className="w-9 h-9 rounded-xl bg-error-container/70 border border-error/20 flex items-center justify-center text-error">
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_upward</span>
          </div>
        </div>
        <div>
          <div className="font-display text-display font-extrabold text-on-surface mb-1 tabular-nums">
            {formatCurrency(expense)}
          </div>
          <TrendIndicator value={trend?.expenseTrend} />
        </div>
      </div>

      {/* Remaining Balance / Horizon Hero Card */}
      <div
        className={`rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden transition-all ${
          remaining < 0
            ? "bg-error-container/40 border border-error/30 shadow-xs text-on-surface"
            : "bg-primary horizon-hero-card shadow-md text-on-primary"
        }`}
      >
        {/* Original vector horizon arc & starlight glint in Charlotte mode */}
        {isCharlotte && remaining >= 0 ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 320 140"
            fill="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
            preserveAspectRatio="none"
          >
            <path
              d="M-20 118 Q 145 78 340 108"
              stroke="#E8C995"
              strokeWidth="1.25"
            />
            <circle cx="268" cy="34" r="2.2" fill="#E8C995" />
            <path
              d="M268 25 L268 43 M259 34 L277 34"
              stroke="#E8C995"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </svg>
        ) : null}

        <div className="relative z-10 flex items-center justify-between mb-4">
          <InfoTooltip content={dashboardLocale.tooltips.remainingBalance} side="top">
            <h3
              className={`font-label-md text-label-md font-bold ${
                remaining < 0
                  ? "text-error"
                  : "horizon-hero-label text-primary-fixed-dim opacity-95"
              }`}
            >
              {dashboardLocale.summary.remainingBalance}
            </h3>
          </InfoTooltip>
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              remaining < 0
                ? "bg-error-container text-error"
                : "bg-white/18 text-white backdrop-blur-xs"
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              account_balance_wallet
            </span>
          </div>
        </div>

        <div className="relative z-10">
          <div
            className={`font-display text-display font-extrabold mb-2 tabular-nums ${
              remaining < 0 ? "text-error" : "horizon-hero-amount text-on-primary"
            }`}
          >
            {formatCurrency(remaining)}
          </div>
          <InfoTooltip content={dashboardLocale.tooltips.safeToSpend} side="bottom">
            {isCharlotte && remaining >= 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-xs text-xs font-bold tabular-nums shadow-2xs">
                <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                  wb_sunny
                </span>
                {dashboardLocale.summary.safeToSpend}: {formatCurrency(safeToSpendPerDay, { showDecimals: true })} · {dashboardLocale.summary.daysLeftInCycle.replace("{days}", String(daysLeft))}
              </span>
            ) : (
              <span
                className={`font-body-sm text-body-sm font-semibold tabular-nums ${
                  remaining < 0
                    ? "text-secondary"
                    : "horizon-hero-label text-primary-fixed-dim"
                }`}
              >
                {dashboardLocale.summary.safeToSpend}: {formatCurrency(safeToSpendPerDay, { showDecimals: true })} · {dashboardLocale.summary.daysLeftInCycle.replace("{days}", String(daysLeft))}
              </span>
            )}
          </InfoTooltip>
          {income === 0 && totalWalletBalance > 0 && (
            <p
              data-testid="no-monthly-income-hint"
              className={`mt-2 font-body-sm text-xs ${
                remaining < 0
                  ? "text-on-surface-variant"
                  : "horizon-hero-label text-on-primary/90"
              }`}
            >
              {dashboardLocale.summary.noMonthlyIncomeHint}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`font-label-xs text-[11px] tabular-nums ${
                remaining < 0
                  ? "text-on-surface-variant"
                  : "horizon-hero-label text-on-primary/90"
              }`}
            >
              {dashboardLocale.summary.totalWalletBalance}:{" "}
              {formatCurrency(totalWalletBalance, { showDecimals: true })}
            </span>
            <FormulaDrawer
              triggerClassName={
                remaining < 0
                  ? undefined
                  : "bg-white/15 border-white/25 text-white hover:bg-white/25 hover:text-white"
              }
              items={[
                {
                  title: f.SECTION_REMAINING,
                  formula: f.FORMULA_REMAINING,
                  liveValue: formatCurrency(remaining, { showDecimals: true }),
                  detail: `${formatCurrency(income)} − ${formatCurrency(expense)} − ${formatCurrency(saved)}`,
                },
                {
                  title: f.SECTION_SAFE_TO_SPEND,
                  formula: f.FORMULA_SAFE_TO_SPEND,
                  liveValue: `${formatCurrency(safeToSpendPerDay, { showDecimals: true })} / day`,
                  detail: `${daysLeft} day(s) left in ${currentUser?.paydayCycle || "monthly"} cycle`,
                },
                {
                  title: f.SECTION_WALLETS,
                  formula: f.FORMULA_WALLETS,
                  liveValue: formatCurrency(totalWalletBalance, { showDecimals: true }),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </section>

    <section
      aria-label={dashboardLocale.summary.walletBalancesTitle}
      data-testid="dashboard-wallet-balances"
      className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl px-5 py-4 shadow-xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              account_balance_wallet
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h3 className="font-label-md text-label-md font-bold text-on-surface">
              {dashboardLocale.summary.walletBalancesTitle}
            </h3>
            <span className="font-currency text-base font-extrabold text-primary tabular-nums">
              {formatCurrency(totalWalletBalance, { showDecimals: true })}
            </span>
          </div>
        </div>
        <Link
          href="/dashboard/settings"
          className="min-h-11 px-3 rounded-xl inline-flex items-center gap-1 font-label-xs text-xs font-semibold text-primary hover:bg-surface-container-low transition-colors"
        >
          {dashboardLocale.summary.manageWallets}
          <span className="material-symbols-outlined text-sm" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {activeWallets.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {activeWallets.map((wallet) => (
            <div
              key={wallet._id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-xs"
            >
              <span className="font-label-xs font-semibold text-on-surface-variant">
                {wallet.name}
              </span>
              <span className="font-currency font-bold text-on-surface tabular-nums">
                {formatCurrency(wallet.runningBalance, { showDecimals: true })}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="font-body-sm text-xs text-on-surface-variant">
          {dashboardLocale.summary.walletBalancesEmpty}
        </p>
      )}
    </section>
    </div>
  );
}
