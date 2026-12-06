"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  BUDGET_STATUS_STYLES,
  BUDGET_ELIGIBLE_CATEGORIES,
} from "@/constants/budget";
import { getBudgetStatus, getBudgetPercentage } from "@/lib/finance";
import { formatCurrency } from "@/lib/formatters";
import { ICON_MAP } from "@/constants/icons";
import { MoreHorizontal } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { dashboardLocale } from "@/locale/dashboard";

const pad = (n: number) => String(n).padStart(2, "0");

const STATUS_PRIORITY: Record<string, number> = {
  exceeded: 0,
  warning: 1,
  normal: 2,
  none: 3,
};

const DEFAULT_VISIBLE_COUNT = 4;

export function DashboardSpendingBreakdown() {
  const [isExpanded, setIsExpanded] = useState(false);
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;

  const budgets = useQuery(api.budgets.getBudgets, { month: currentMonth });
  const spentMap = useQuery(api.budgets.getSpentPerCategory, {
    month: currentMonth,
  });

  if (budgets === undefined || spentMap === undefined) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs animate-pulse h-64" />
    );
  }

  const allCategories = Array.from(
    new Set([
      ...budgets.filter((b) => b.monthlyLimit > 0).map((b) => b.category),
      ...Object.keys(spentMap).filter((cat) => spentMap[cat] > 0),
    ])
  );

  if (allCategories.length === 0) {
    return (
      <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs">
        <h2 className="font-h3 text-h3 text-on-surface mb-4">
          {dashboardLocale.spendingPulse.title}
        </h2>
        <div className="flex flex-col items-center justify-center py-6 text-center gap-4">
          <p className="font-body-base text-secondary">
            No spending or budgets this month.
          </p>
          <Link
            href="/dashboard/budget"
            className="min-h-11 px-5 rounded-xl bg-primary text-on-primary inline-flex items-center font-label-md hover:opacity-90 transition-opacity"
          >
            Create Budget
          </Link>
        </div>
      </section>
    );
  }

  const sortedItems = allCategories
    .map((category) => {
      const budget = budgets.find((b) => b.category === category);
      const limit =
        budget && budget.monthlyLimit > 0 ? budget.monthlyLimit : null;
      const spent = spentMap[category] || 0;
      const status = getBudgetStatus(spent, limit);
      return { category, budget, limit, spent, status };
    })
    .sort((a, b) => {
      const pDiff =
        (STATUS_PRIORITY[a.status] ?? 3) - (STATUS_PRIORITY[b.status] ?? 3);
      if (pDiff !== 0) return pDiff;
      return b.spent - a.spent;
    });

  const hasMore = sortedItems.length > DEFAULT_VISIBLE_COUNT;
  const visibleItems =
    hasMore && !isExpanded
      ? sortedItems.slice(0, DEFAULT_VISIBLE_COUNT)
      : sortedItems;

  return (
    <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-h3 text-h3 text-on-surface">
          {dashboardLocale.spendingPulse.title}
        </h2>
        <Link
          href="/dashboard/budget"
          className="min-h-11 px-2.5 rounded-xl inline-flex items-center gap-1 font-label-sm text-xs font-semibold text-primary hover:bg-surface-container-low transition-colors"
        >
          {dashboardLocale.nav.budget}
          <span className="material-symbols-outlined text-sm" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      <div className="space-y-4">
        {visibleItems.map(({ category, budget, limit, spent, status }) => {
          const styles = BUDGET_STATUS_STYLES[status];
          const width = getBudgetPercentage(spent, limit);

          const catDef = BUDGET_ELIGIBLE_CATEGORIES.find(
            (c) => c.value === category
          );
          const iconKey = budget?.icon || catDef?.icon || "more-horizontal";
          const Icon =
            ICON_MAP[iconKey as keyof typeof ICON_MAP] || MoreHorizontal;

          const amountSpan = (
            <span
              className={`tabular-nums ${
                status === "exceeded" ? styles.text : "text-secondary"
              }`}
            >
              {formatCurrency(spent)}
              {limit !== null && ` / ${formatCurrency(limit)}`}
            </span>
          );

          return (
            <div key={category} className="space-y-1.5">
              <div className="flex justify-between items-center font-label-md text-label-md gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${styles.iconBg}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-on-surface truncate">{category}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {styles.showPill && (
                    <span className="bg-error text-on-error px-2 py-0.5 rounded-full font-label-xs text-[10px]">
                      OVER BUDGET
                    </span>
                  )}
                  {limit !== null ? (
                    <InfoTooltip
                      content={dashboardLocale.tooltips.spendingBar
                        .replace(
                          "{percent}",
                          Math.round((spent / limit) * 100).toString()
                        )
                        .replace("{category}", category)
                        .replace("{limit}", formatCurrency(limit))}
                      side="left"
                    >
                      {amountSpan}
                    </InfoTooltip>
                  ) : (
                    amountSpan
                  )}
                </div>
              </div>
              {limit !== null && (
                <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 w-full rounded-full origin-left transition-transform duration-200 ease-out motion-reduce:transition-none ${styles.bar}`}
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0, width / 100))})`,
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full min-h-11 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 hover:bg-surface-container-low font-label-sm text-xs font-bold text-on-surface flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          {isExpanded
            ? dashboardLocale.spendingPulse.showFewer
            : dashboardLocale.spendingPulse.showAll.replace(
                "{count}",
                String(sortedItems.length)
              )}
          <span
            className="material-symbols-outlined text-base"
            aria-hidden="true"
          >
            {isExpanded ? "expand_less" : "expand_more"}
          </span>
        </button>
      )}
    </section>
  );
}
