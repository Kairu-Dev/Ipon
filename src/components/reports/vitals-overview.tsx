"use client";

import { REPORTS_STRINGS as r } from "@/locale/reports";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import type {
  FinancialHealthScoreResult,
  VitalSignsResult,
} from "@/lib/finance/vitals";
import { FormulaDrawer, type FormulaItem } from "@/components/finance/formula-drawer";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";
import { Activity, ShieldCheck, Target, Scale } from "lucide-react";

interface VitalsOverviewProps {
  healthScore: FinancialHealthScoreResult;
  vitals: VitalSignsResult;
  formulaItems: FormulaItem[];
}

function bandBadgeClass(band: FinancialHealthScoreResult["band"]): string {
  if (band === "Strong") {
    return "bg-primary/15 text-primary border-primary/30";
  }
  if (band === "Steady") {
    return "bg-tertiary-fixed/40 text-on-surface border-outline-variant/50";
  }
  if (band === "Building") {
    return "bg-surface-container text-on-surface border-outline-variant/60";
  }
  return "bg-error/10 text-error border-error/30";
}

export function VitalsOverview({
  healthScore,
  vitals,
  formulaItems,
}: VitalsOverviewProps) {
  const vitalCards = [
    {
      key: "savings-rate",
      label: r.VITALS_SAVINGS_RATE,
      value: `${vitals.savingsRatePct}%`,
      sub: r.VITALS_SAVINGS_TARGET.replace(
        "{target}",
        String(vitals.savingsRateTargetPct)
      ),
      icon: Activity,
      formulaTitle: f.SECTION_SAVINGS_RATE,
      formula: f.FORMULA_SAVINGS_RATE,
      liveValue: `${vitals.savingsRatePct}%`,
    },
    {
      key: "runway",
      label: r.VITALS_RUNWAY,
      value:
        vitals.emergencyRunwayMonths !== null
          ? r.VITALS_RUNWAY_VALUE.replace(
              "{months}",
              String(vitals.emergencyRunwayMonths)
            )
          : "—",
      sub:
        vitals.emergencyRunwayMonths !== null
          ? r.VITALS_RUNWAY_TARGET.replace(
              "{target}",
              String(vitals.emergencyRunwayTargetMonths)
            )
          : r.VITALS_RUNWAY_EMPTY,
      icon: ShieldCheck,
      formulaTitle: f.SECTION_RUNWAY,
      formula: f.FORMULA_RUNWAY,
      liveValue:
        vitals.emergencyRunwayMonths !== null
          ? `${formatCurrency(vitals.liquidSavings)} ÷ ${formatCurrency(vitals.monthlyEssentialSpend)}`
          : formatCurrency(vitals.liquidSavings),
    },
    {
      key: "adherence",
      label: r.VITALS_ADHERENCE,
      value:
        vitals.budgetAdherencePct !== null ? `${vitals.budgetAdherencePct}%` : "—",
      sub:
        vitals.budgetAdherencePct !== null
          ? r.VITALS_ADHERENCE_SUB.replace(
              "{within}",
              String(vitals.budgetsWithinLimit)
            ).replace("{total}", String(vitals.totalBudgets))
          : r.VITALS_ADHERENCE_EMPTY,
      icon: Target,
      formulaTitle: f.SECTION_ADHERENCE,
      formula: f.FORMULA_ADHERENCE,
      liveValue:
        vitals.budgetAdherencePct !== null
          ? `${vitals.budgetsWithinLimit}/${vitals.totalBudgets}`
          : "No budgets",
    },
    {
      key: "dti",
      label: r.VITALS_DTI,
      value: vitals.dtiPct !== null ? `${vitals.dtiPct}%` : "—",
      sub:
        vitals.dtiPct !== null && vitals.monthlyDebtPayments !== null
          ? `${formatCurrency(vitals.monthlyDebtPayments)}/mo debt`
          : r.VITALS_DTI_EMPTY,
      icon: Scale,
      formulaTitle: f.SECTION_DTI,
      formula: f.FORMULA_DTI,
      liveValue: vitals.dtiPct !== null ? `${vitals.dtiPct}%` : "Optional",
    },
  ];

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-h3 text-base font-bold text-on-surface">
              {r.HEALTH_SCORE_TITLE}
            </h2>
            <p className="font-body-sm text-xs text-on-surface-variant">
              {r.HEALTH_SCORE_SUBTITLE}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <p className="font-currency text-3xl font-bold text-on-surface tabular-nums">
                {healthScore.score}
                <span className="text-sm font-medium text-on-surface-variant">
                  /100
                </span>
              </p>
              <p className="font-label-xs text-xs text-on-surface-variant tabular-nums">
                {healthScore.scoreOutOf10} / 10
              </p>
            </div>
            <span
              className={cn(
                "px-3 py-1.5 rounded-full border font-label-xs text-xs font-semibold",
                bandBadgeClass(healthScore.band)
              )}
            >
              {healthScore.band}
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.min(100, Math.max(0, healthScore.score))}%` }}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="font-body-sm text-xs text-on-surface-variant">
            {r.HEALTH_SCORE_RENT_FAIR}
          </p>
          <FormulaDrawer items={formulaItems} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {vitalCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <p className="font-label-xs text-xs text-on-surface-variant">
                    {card.label}
                  </p>
                  <p className="font-currency text-2xl font-bold text-on-surface tabular-nums">
                    {card.value}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-surface-container flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-body-sm text-xs text-on-surface-variant">
                  {card.sub}
                </p>
                <FormulaDrawer
                  triggerLabel={r.VITALS_TAP_HINT}
                  triggerClassName="w-full justify-center"
                  items={[
                    {
                      title: card.formulaTitle,
                      formula: card.formula,
                      liveValue: card.liveValue,
                    },
                  ]}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
