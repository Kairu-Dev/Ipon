"use client";

// src/components/budget/income-allocated-card.tsx
// Centered multi-color radial allocation ring showing each category's share
// of monthly income/budget in its custom color, plus unallocated funds and total remaining.
import { PieChart, Pie, Cell } from "recharts";
import { formatCurrency } from "@/lib/formatters";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { cn } from "@/lib/utils";

export interface BudgetAllocationSegment {
  category: string;
  amount: number;
  spent: number;
  color: string;
}

interface IncomeAllocatedCardProps {
  totalAllocated: number;
  totalIncome: number;
  totalSpent?: number;
  segments?: BudgetAllocationSegment[];
  activeCategory?: string | null;
  onSelectCategory?: (category: string | null) => void;
}

export function IncomeAllocatedCard({
  totalAllocated,
  totalIncome,
  totalSpent = 0,
  segments = [],
  activeCategory = null,
  onSelectCategory,
}: IncomeAllocatedCardProps) {
  const baseDenominator = Math.max(totalIncome, totalAllocated, 1);
  const percentage =
    totalIncome > 0
      ? Math.min(Math.round((totalAllocated / totalIncome) * 100), 999)
      : totalAllocated > 0
        ? 100
        : 0;
  const unallocated = Math.max(0, totalIncome - totalAllocated);
  const isOverAllocated = totalIncome > 0 && totalAllocated > totalIncome;
  const totalRemaining = totalAllocated - totalSpent;

  const activeSegments = segments.filter((s) => s.amount > 0);
  const chartData =
    activeSegments.length > 0
      ? [
          ...activeSegments.map((s) => ({
            name: s.category,
            value: s.amount,
            color: s.color,
          })),
          ...(unallocated > 0
            ? [
                {
                  name: "Unallocated",
                  value: unallocated,
                  color: "var(--color-surface-container-high)",
                },
              ]
            : []),
        ]
      : [
          {
            name: "Unallocated",
            value: 100,
            color: "var(--color-surface-container)",
          },
        ];

  const highlightedSeg = activeCategory
    ? activeSegments.find(
        (s) => s.category.toLowerCase() === activeCategory.toLowerCase()
      )
    : null;

  return (
    <div
      data-testid="budget-radial-hub"
      className="bg-surface-container-lowest rounded-2xl p-4 sm:p-6 border border-outline-variant/60 shadow-sm flex flex-col items-center justify-between text-center relative overflow-hidden"
    >
      {/* Top Header + Status Pill */}
      <div className="w-full flex items-center justify-between gap-2 mb-3">
        <h3 className="font-h3 text-base sm:text-h3 text-on-surface">
          {t.INCOME_TITLE}
        </h3>
        <span
          className={cn(
            "inline-flex items-center px-2.5 py-0.5 rounded-full font-label-xs text-xs border",
            isOverAllocated
              ? "bg-error/10 text-error border-error/20"
              : "bg-primary/10 text-primary border-primary/20"
          )}
        >
          <span
            className={cn(
              "w-1.5 h-1.5 rounded-full mr-1.5",
              isOverAllocated ? "bg-error" : "bg-primary"
            )}
          />
          {isOverAllocated ? t.INCOME_OVER_ALLOCATED : t.INCOME_ON_TRACK}
        </span>
      </div>

      {/* Multi-Color Centerpiece Radial Ring */}
      <div className="relative w-[200px] h-[200px] my-2 flex items-center justify-center">
        <PieChart width={200} height={200}>
          <Pie
            data={chartData}
            innerRadius={66}
            outerRadius={90}
            paddingAngle={activeSegments.length > 1 ? 2 : 0}
            cornerRadius={4}
            dataKey="value"
            startAngle={90}
            endAngle={-270}
            strokeWidth={0}
          >
            {chartData.map((entry, idx) => {
              const isDimmed =
                highlightedSeg &&
                entry.name.toLowerCase() !==
                  highlightedSeg.category.toLowerCase();
              return (
                <Cell
                  key={`slice-${entry.name}-${idx}`}
                  fill={entry.color}
                  opacity={isDimmed ? 0.3 : 1}
                />
              );
            })}
          </Pie>
        </PieChart>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pointer-events-none">
          {highlightedSeg ? (
            <>
              <span
                className="font-label-xs text-[11px] font-semibold truncate max-w-[115px]"
                style={{ color: highlightedSeg.color }}
              >
                {highlightedSeg.category}
              </span>
              <span className="font-currency text-xl font-bold text-on-surface mt-0.5">
                {formatCurrency(highlightedSeg.amount)}
              </span>
              <span className="font-label-xs text-[10px] text-on-surface-variant">
                {Math.round((highlightedSeg.amount / baseDenominator) * 100)}% of
                pool
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-2xl font-bold text-on-surface leading-none">
                {percentage}%
              </span>
              <span className="font-label-xs text-xs text-on-surface-variant mt-1">
                {t.INCOME_ALLOCATED}
              </span>
              <span className="font-label-xs text-[11px] text-primary font-medium mt-1">
                {formatCurrency(totalAllocated)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Interactive Multi-Color Category Legend Chips */}
      {activeSegments.length > 0 && (
        <div
          data-testid="budget-color-legend"
          className="flex flex-wrap items-center justify-center gap-1.5 my-2"
        >
          {activeSegments.map((seg) => {
            const isSelected =
              activeCategory?.toLowerCase() === seg.category.toLowerCase();
            return (
              <button
                key={seg.category}
                type="button"
                onClick={() =>
                  onSelectCategory?.(isSelected ? null : seg.category)
                }
                className={cn(
                  "min-h-8 px-2.5 py-1 rounded-full border text-[11px] font-label-xs flex items-center gap-1.5 transition-all",
                  isSelected
                    ? "bg-surface-container text-on-surface border-outline-variant shadow-2xs scale-105"
                    : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/40 hover:border-outline-variant"
                )}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate max-w-[96px]">{seg.category}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Metrics Footer (Unallocated + Total Remaining vs Spent) */}
      <div className="w-full pt-3 mt-2 border-t border-outline-variant/35 grid grid-cols-2 gap-2 text-left">
        <div className="p-2.5 rounded-xl bg-surface-container-low/60">
          <p className="font-label-xs text-[10px] text-on-surface-variant uppercase tracking-wider">
            {t.SUMMARY_TITLE}
          </p>
          <p
            className={cn(
              "font-currency text-sm font-bold mt-0.5 tabular-nums",
              totalRemaining < 0 ? "text-error" : "text-primary"
            )}
          >
            {formatCurrency(totalRemaining, { showDecimals: true })}
          </p>
          <p className="font-body-sm text-[11px] text-on-surface-variant truncate">
            {formatCurrency(totalSpent)} / {formatCurrency(totalAllocated)}
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-surface-container-low/60">
          <p className="font-label-xs text-[10px] text-on-surface-variant uppercase tracking-wider">
            Unallocated
          </p>
          <p className="font-currency text-sm font-bold text-on-surface mt-0.5 tabular-nums">
            {formatCurrency(unallocated)}
          </p>
          <p className="font-body-sm text-[11px] text-on-surface-variant truncate">
            {t.INCOME_UNALLOCATED_SUFFIX}
          </p>
        </div>
      </div>
    </div>
  );
}
