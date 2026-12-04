"use client";

// src/components/budget/income-allocated-card.tsx
// Apple-inspired centerpiece radial allocation ring with interactive hover/tap slice
// inspection, bold tabular currency metrics, and multi-color category legend chips.
import { useState } from "react";
import Link from "next/link";
import { PieChart, Pie, Cell } from "recharts";
import { formatCurrency } from "@/lib/formatters";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import { FormulaDrawer } from "@/components/finance/formula-drawer";
import { cn } from "@/lib/utils";
import { playUiSound } from "@/lib/sound-effects";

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
  basisSource?: "planned" | "logged";
  segments?: BudgetAllocationSegment[];
  activeCategory?: string | null;
  onSelectCategory?: (category: string | null) => void;
}

export function IncomeAllocatedCard({
  totalAllocated,
  totalIncome,
  totalSpent = 0,
  basisSource = "logged",
  segments = [],
  activeCategory = null,
  onSelectCategory,
}: IncomeAllocatedCardProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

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
            spent: s.spent,
            color: s.color,
            isUnallocated: false,
          })),
          ...(unallocated > 0
            ? [
                {
                  name: "Unallocated",
                  value: unallocated,
                  spent: 0,
                  color: "var(--color-surface-container-high)",
                  isUnallocated: true,
                },
              ]
            : []),
        ]
      : [
          {
            name: "Unallocated",
            value: 100,
            spent: 0,
            color: "var(--color-surface-container)",
            isUnallocated: true,
          },
        ];

  const inspectedCategoryName = hoveredCategory ?? activeCategory;
  const highlightedSeg = inspectedCategoryName
    ? activeSegments.find(
        (s) => s.category.toLowerCase() === inspectedCategoryName.toLowerCase()
      ) ?? null
    : null;
  const isInspectingUnallocated =
    inspectedCategoryName?.toLowerCase() === "unallocated" && unallocated > 0;

  return (
    <div
      data-testid="budget-radial-hub"
      className="bg-surface-container-lowest rounded-3xl p-5 sm:p-7 border border-outline-variant/60 shadow-md flex flex-col items-center justify-between text-center relative overflow-hidden"
    >
      {/* Top Header + Status Pill */}
      <div className="w-full flex items-center justify-between gap-2 mb-2">
        <div className="text-left">
          <h3 className="font-h3 text-lg sm:text-h3 font-bold text-on-surface tracking-tight">
            {t.INCOME_TITLE}
          </h3>
          <p className="font-label-xs text-[11px] text-on-surface-variant">
            Hover or tap any slice to inspect
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center px-3 py-1 rounded-full font-label-xs text-xs font-semibold border shrink-0",
            isOverAllocated
              ? "bg-error/10 text-error border-error/25"
              : "bg-primary/10 text-primary border-primary/25"
          )}
        >
          <span
            className={cn(
              "w-2 h-2 rounded-full mr-1.5",
              isOverAllocated ? "bg-error" : "bg-primary"
            )}
          />
          {isOverAllocated ? t.INCOME_OVER_ALLOCATED : t.INCOME_ON_TRACK}
        </span>
      </div>

      {/* Prominent Multi-Color Centerpiece Radial Ring (260x260) */}
      <div
        className="relative w-[260px] h-[260px] my-2 flex items-center justify-center select-none"
        onMouseLeave={() => setHoveredCategory(null)}
      >
        <PieChart width={260} height={260}>
          <Pie
            data={chartData}
            innerRadius={86}
            outerRadius={118}
            paddingAngle={chartData.length > 1 ? 2.5 : 0}
            cornerRadius={6}
            dataKey="value"
            startAngle={90}
            endAngle={-270}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {chartData.map((entry, idx) => {
              const isHighlighted =
                (highlightedSeg &&
                  entry.name.toLowerCase() ===
                    highlightedSeg.category.toLowerCase()) ||
                (isInspectingUnallocated && entry.isUnallocated);
              const isDimmed =
                Boolean(highlightedSeg || isInspectingUnallocated) &&
                !isHighlighted;

              return (
                <Cell
                  key={`slice-${entry.name}-${idx}`}
                  fill={entry.color}
                  opacity={isDimmed ? 0.25 : 1}
                  style={{
                    cursor: "pointer",
                    transition: "opacity 150ms ease, transform 150ms ease",
                  }}
                  onMouseEnter={() => {
                    setHoveredCategory(entry.name);
                    playUiSound("tick");
                  }}
                  onClick={() => {
                    playUiSound("pop");
                    if (entry.isUnallocated) {
                      onSelectCategory?.(
                        activeCategory?.toLowerCase() === "unallocated"
                          ? null
                          : "Unallocated"
                      );
                      return;
                    }
                    const isAlreadySelected =
                      activeCategory?.toLowerCase() ===
                      entry.name.toLowerCase();
                    onSelectCategory?.(isAlreadySelected ? null : entry.name);
                  }}
                />
              );
            })}
          </Pie>
        </PieChart>

        {/* Interactive Center Readout */}
        <div
          data-testid="budget-ring-center-readout"
          className="absolute inset-0 flex flex-col items-center justify-center px-6 pointer-events-none"
        >
          {highlightedSeg ? (
            <>
              <span
                className="font-label-xs text-xs font-bold uppercase tracking-wider truncate max-w-[150px]"
                style={{ color: highlightedSeg.color }}
              >
                {highlightedSeg.category}
              </span>
              <span className="font-currency text-2xl sm:text-[26px] font-extrabold text-on-surface mt-1 tabular-nums leading-none">
                {formatCurrency(highlightedSeg.amount)}
              </span>
              <span className="font-label-xs text-xs font-semibold text-on-surface-variant mt-1.5 tabular-nums">
                Spent {formatCurrency(highlightedSeg.spent)} ·{" "}
                {Math.round(
                  (highlightedSeg.spent / Math.max(highlightedSeg.amount, 1)) *
                    100
                )}
                % used
              </span>
              <span className="font-label-xs text-[11px] text-on-surface-variant/85 mt-0.5 tabular-nums">
                {Math.round((highlightedSeg.amount / baseDenominator) * 100)}% of
                monthly pool
              </span>
            </>
          ) : isInspectingUnallocated ? (
            <>
              <span className="font-label-xs text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Unallocated Pool
              </span>
              <span className="font-currency text-2xl sm:text-[26px] font-extrabold text-on-surface mt-1 tabular-nums leading-none">
                {formatCurrency(unallocated)}
              </span>
              <span className="font-label-xs text-xs font-semibold text-on-surface-variant mt-1.5 tabular-nums">
                {Math.round((unallocated / baseDenominator) * 100)}% available to
                assign
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-4xl font-extrabold text-on-surface leading-none tabular-nums">
                {percentage}%
              </span>
              <span className="font-label-xs text-xs font-bold text-on-surface-variant mt-1.5 uppercase tracking-wider">
                {t.INCOME_ALLOCATED}
              </span>
              <span className="font-currency text-base font-extrabold text-primary mt-1 tabular-nums">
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
              (hoveredCategory ?? activeCategory)?.toLowerCase() ===
              seg.category.toLowerCase();
            return (
              <button
                key={seg.category}
                type="button"
                onMouseEnter={() => setHoveredCategory(seg.category)}
                onMouseLeave={() => setHoveredCategory(null)}
                onClick={() => {
                  const currentlyPinned =
                    activeCategory?.toLowerCase() ===
                    seg.category.toLowerCase();
                  onSelectCategory?.(currentlyPinned ? null : seg.category);
                }}
                className={cn(
                  "min-h-8 px-2.5 py-1 rounded-full border text-xs font-label-xs font-semibold flex items-center gap-1.5 transition-all",
                  isSelected
                    ? "bg-surface-container text-on-surface border-outline-variant shadow-xs scale-105"
                    : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:border-outline-variant"
                )}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate max-w-[110px]">{seg.category}</span>
                <span className="font-currency text-[11px] font-bold text-on-surface tabular-nums">
                  {Math.round((seg.amount / baseDenominator) * 100)}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* High-Contrast Metrics Footer (Total Remaining vs Unallocated) */}
      <div className="w-full pt-3.5 mt-2 border-t border-outline-variant/40 grid grid-cols-2 gap-2.5 text-left">
        <div className="p-3 rounded-2xl bg-surface-container-low/75 border border-outline-variant/30">
          <p className="font-label-xs text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
            {t.SUMMARY_TITLE}
          </p>
          <p
            className={cn(
              "font-currency text-base sm:text-lg font-extrabold mt-0.5 tabular-nums",
              totalRemaining < 0 ? "text-error" : "text-primary"
            )}
          >
            {formatCurrency(totalRemaining, { showDecimals: true })}
          </p>
          <p className="font-body-sm text-xs font-semibold text-on-surface-variant truncate tabular-nums">
            {formatCurrency(totalSpent)} / {formatCurrency(totalAllocated)}
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-surface-container-low/75 border border-outline-variant/30">
          <p className="font-label-xs text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
            Unallocated
          </p>
          <p className="font-currency text-base sm:text-lg font-extrabold text-on-surface mt-0.5 tabular-nums">
            {formatCurrency(unallocated)}
          </p>
          <p className="font-body-sm text-xs font-semibold text-on-surface-variant truncate">
            {t.INCOME_UNALLOCATED_SUFFIX}
          </p>
        </div>
      </div>

      <div className="w-full pt-3 mt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2">
        <span className="font-label-xs text-[11px] text-on-surface-variant">
          {basisSource === "planned" ? t.INCOME_BASIS_PLANNED : t.INCOME_BASIS_LOGGED}
          {basisSource === "logged" && (
            <>
              {" · "}
              <Link href="/dashboard/settings" className="text-primary hover:underline">
                {t.INCOME_SET_PLANNED_HINT}
              </Link>
            </>
          )}
        </span>
        <FormulaDrawer
          items={[
            {
              title: f.SECTION_ALLOCATION,
              formula: f.FORMULA_ALLOCATION,
              liveValue: `${percentage}%`,
              detail: `${formatCurrency(totalAllocated)} ÷ ${formatCurrency(totalIncome)}`,
            },
          ]}
        />
      </div>
    </div>
  );
}
