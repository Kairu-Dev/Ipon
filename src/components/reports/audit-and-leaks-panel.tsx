"use client";

import { useState } from "react";
import { REPORTS_STRINGS as r } from "@/locale/reports";
import { AUDIT_FIX_PRESETS } from "@/locale/tips";
import type {
  FinancialHealthScoreResult,
  LifestyleCreepResult,
  MonthEndForecastResult,
  SahodCycleSplitResult,
} from "@/lib/finance/vitals";
import type { FinancialLeaksResult } from "@/lib/finance/leaks";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";
import { CheckCircle2, AlertTriangle, ClipboardCheck } from "lucide-react";

interface LatestAuditInfo {
  auditDate: string;
  healthScore: number;
  focusFixes: string[];
  notes?: string;
}

interface AuditAndLeaksPanelProps {
  forecast: MonthEndForecastResult | null;
  cycleSplit: SahodCycleSplitResult;
  lifestyleCreep: LifestyleCreepResult | null;
  leaks: FinancialLeaksResult;
  healthScore: FinancialHealthScoreResult;
  walletSummary: {
    totalWalletBalance: number;
    goalSavedTotal: number;
    liquidSavings: number;
  };
  latestAudit: LatestAuditInfo | null;
  onSaveAudit: (input: {
    healthScore: number;
    focusFixes: string[];
    notes?: string;
  }) => Promise<void> | void;
}

const WIZARD_STEPS = [
  "Leaks",
  "Subscriptions",
  "Lifestyle Creep",
  "Wallet Snapshot",
  "Ratios & Fixes",
] as const;

export function AuditAndLeaksPanel({
  forecast,
  cycleSplit,
  lifestyleCreep,
  leaks,
  healthScore,
  walletSummary,
  latestAudit,
  onSaveAudit,
}: AuditAndLeaksPanelProps) {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [selectedFixes, setSelectedFixes] = useState<string[]>([
    AUDIT_FIX_PRESETS[0],
  ]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const toggleFix = (fix: string) => {
    setSelectedFixes((prev) => {
      if (prev.includes(fix)) {
        return prev.length > 1 ? prev.filter((item) => item !== fix) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), fix];
      }
      return [...prev, fix];
    });
  };

  const handleSave = async () => {
    if (selectedFixes.length === 0 || saving) return;
    setSaving(true);
    try {
      await onSaveAudit({
        healthScore: healthScore.score,
        focusFixes: selectedFixes,
        notes: notes.trim() || undefined,
      });
      setWizardOpen(false);
      setStep(0);
    } finally {
      setSaving(false);
    }
  };

  const hasAnyLeaks =
    leaks.recurringSubscriptions.length > 0 ||
    leaks.smallPurchaseLeaks.count > 0 ||
    leaks.feeLeaks.count > 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {forecast && (
          <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 space-y-3">
            <div>
              <h2 className="font-h3 text-base font-bold text-on-surface">
                {r.FORECAST_TITLE}
              </h2>
              <p className="font-body-sm text-xs text-on-surface-variant">
                {r.FORECAST_SUBTITLE.replace("{elapsed}", String(forecast.daysElapsed))
                  .replace("{total}", String(forecast.daysInMonth))
                  .replace("{projected}", forecast.projectedTotalExpenses.toLocaleString("en-PH"))}
              </p>
            </div>

            {forecast.projectedOverages.length > 0 ? (
              <div className="space-y-2">
                {forecast.projectedOverages.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-xl bg-error/5 border border-error/30 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="w-4 h-4 text-error shrink-0" aria-hidden="true" />
                      <span className="font-label-md text-sm font-semibold text-on-surface truncate">
                        {item.category}
                      </span>
                    </div>
                    <span className="font-currency text-xs font-semibold text-error shrink-0 tabular-nums">
                      {r.FORECAST_OVERAGE_LABEL.replace(
                        "{amount}",
                        item.projectedOverage.toLocaleString("en-PH")
                      )}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body-sm text-xs text-primary flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{r.FORECAST_ON_PACE}</span>
              </p>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 space-y-3">
          <h2 className="font-h3 text-base font-bold text-on-surface">
            {r.SAHOD_SPLIT_TITLE}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/40">
              <p className="font-label-xs text-xs text-on-surface-variant">
                {r.SAHOD_FIRST_HALF}
              </p>
              <p className="font-currency text-lg font-bold text-on-surface tabular-nums mt-1">
                {formatCurrency(cycleSplit.firstHalfSpent)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant tabular-nums">
                {cycleSplit.firstHalfSharePct}% of spend
              </p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/40">
              <p className="font-label-xs text-xs text-on-surface-variant">
                {r.SAHOD_SECOND_HALF}
              </p>
              <p className="font-currency text-lg font-bold text-on-surface tabular-nums mt-1">
                {formatCurrency(cycleSplit.secondHalfSpent)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant tabular-nums">
                {cycleSplit.secondHalfSharePct}% of spend
              </p>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-h3 text-base font-bold text-on-surface">
              {r.LEAKS_TITLE}
            </h2>
            <p className="font-body-sm text-xs text-on-surface-variant">
              {r.LEAKS_SUBTITLE.replace(
                "{amount}",
                leaks.totalEstimatedMonthlyLeak.toLocaleString("en-PH")
              )}
            </p>
          </div>
        </div>

        {!hasAnyLeaks ? (
          <p className="font-body-sm text-sm text-on-surface-variant py-3">
            {r.LEAKS_EMPTY}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-2">
              <p className="font-label-xs text-xs font-semibold text-on-surface-variant">
                {r.LEAKS_SUBSCRIPTIONS}
              </p>
              {leaks.recurringSubscriptions.length === 0 ? (
                <p className="font-body-sm text-xs text-on-surface-variant">
                  None detected
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {leaks.recurringSubscriptions.map((sub) => (
                    <li
                      key={sub.normalizedKey}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-on-surface truncate">
                        {sub.merchant} ({sub.monthsDetected} mo)
                      </span>
                      <span className="font-currency font-semibold text-on-surface tabular-nums shrink-0">
                        {formatCurrency(sub.averageAmount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-1">
              <p className="font-label-xs text-xs font-semibold text-on-surface-variant">
                {r.LEAKS_SMALL_PURCHASES}
              </p>
              <p className="font-currency text-xl font-bold text-on-surface tabular-nums">
                {formatCurrency(leaks.smallPurchaseLeaks.total)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant tabular-nums">
                {leaks.smallPurchaseLeaks.count} purchase(s) · avg{" "}
                {formatCurrency(leaks.smallPurchaseLeaks.averageAmount)}
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-1">
              <p className="font-label-xs text-xs font-semibold text-on-surface-variant">
                {r.LEAKS_FEES}
              </p>
              <p className="font-currency text-xl font-bold text-on-surface tabular-nums">
                {formatCurrency(leaks.feeLeaks.total)}
              </p>
              <p className="font-body-sm text-xs text-on-surface-variant tabular-nums">
                {leaks.feeLeaks.count} fee charge(s)
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <h2 className="font-h3 text-base font-bold text-on-surface">
                {r.AUDIT_WIZARD_TITLE}
              </h2>
            </div>
            <p className="font-body-sm text-xs text-on-surface-variant">
              {r.AUDIT_WIZARD_SUBTITLE}
            </p>
          </div>
          {!wizardOpen && (
            <button
              type="button"
              onClick={() => {
                setWizardOpen(true);
                setStep(0);
              }}
              className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-sm font-semibold cursor-pointer"
            >
              {r.AUDIT_BTN_START}
            </button>
          )}
        </div>

        {latestAudit && !wizardOpen && (
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/40 p-3.5 space-y-1.5">
            <p className="font-label-xs text-xs font-semibold text-primary">
              {r.AUDIT_LATEST_BANNER.replace("{date}", latestAudit.auditDate).replace(
                "{score}",
                String(latestAudit.healthScore)
              )}
            </p>
            <ul className="list-disc pl-5 space-y-0.5 font-body-sm text-xs text-on-surface-variant">
              {latestAudit.focusFixes.map((fix) => (
                <li key={fix}>{fix}</li>
              ))}
            </ul>
          </div>
        )}

        {wizardOpen && (
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/50 p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5" aria-label="Audit steps">
              {WIZARD_STEPS.map((label, idx) => (
                <span
                  key={label}
                  aria-current={step === idx ? "step" : undefined}
                  className={cn(
                    "px-2.5 py-1 rounded-full font-label-xs text-xs",
                    step === idx
                      ? "bg-primary text-on-primary font-semibold"
                      : "bg-surface-container text-on-surface-variant"
                  )}
                >
                  {idx + 1}. {label}
                </span>
              ))}
            </div>

            {step === 0 && (
              <div className="space-y-2 text-sm text-on-surface">
                <p className="font-semibold">Step 1: Small & Fee Leaks (90 Days)</p>
                <p className="text-xs text-on-surface-variant">
                  Small discretionary purchases: {leaks.smallPurchaseLeaks.count} totaling{" "}
                  {formatCurrency(leaks.smallPurchaseLeaks.total)}. Transfer/ATM fees:{" "}
                  {leaks.feeLeaks.count} totaling {formatCurrency(leaks.feeLeaks.total)}.
                </p>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-2 text-sm text-on-surface">
                <p className="font-semibold">Step 2: Recurring Subscriptions</p>
                <p className="text-xs text-on-surface-variant">
                  {leaks.recurringSubscriptions.length > 0
                    ? `Detected ${leaks.recurringSubscriptions.length} recurring charge(s): ${leaks.recurringSubscriptions
                        .map((s) => `${s.merchant} (${formatCurrency(s.averageAmount)})`)
                        .join(", ")}.`
                    : "No multi-month recurring subscriptions detected."}
                </p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-2 text-sm text-on-surface">
                <p className="font-semibold">Step 3: Lifestyle Creep & Sahod Split</p>
                <p className="text-xs text-on-surface-variant">
                  {lifestyleCreep
                    ? `Income growth: ${lifestyleCreep.incomeGrowthPct}% vs Expense growth: ${lifestyleCreep.expenseGrowthPct}%.`
                    : "Compare at least two full periods with income to measure lifestyle creep."}
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-2 text-sm text-on-surface">
                <p className="font-semibold">Step 4: Wallet & Liquid Savings Snapshot</p>
                <p className="text-xs text-on-surface-variant">
                  Wallets: {formatCurrency(walletSummary.totalWalletBalance)} · Goal Savings:{" "}
                  {formatCurrency(walletSummary.goalSavedTotal)} · Total Liquid:{" "}
                  {formatCurrency(walletSummary.liquidSavings)}.
                </p>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <p className="font-semibold text-sm text-on-surface">
                  Step 5: {r.AUDIT_FIXES_LABEL}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AUDIT_FIX_PRESETS.map((fix) => {
                    const checked = selectedFixes.includes(fix);
                    return (
                      <button
                        key={fix}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleFix(fix)}
                        className={cn(
                          "min-h-11 px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer",
                          checked
                            ? "bg-primary/15 border-primary text-on-surface font-semibold"
                            : "bg-surface-container-lowest border-outline-variant/50 text-on-surface-variant"
                        )}
                      >
                        {fix}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reflection note for your next 30 days..."
                  rows={2}
                  className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 text-xs text-on-surface placeholder:text-on-surface-variant"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (step === 0) setWizardOpen(false);
                  else setStep((s) => s - 1);
                }}
                className="min-h-11 px-4 py-2 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-on-surface text-xs font-semibold cursor-pointer"
              >
                {r.AUDIT_BTN_BACK}
              </button>
              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                >
                  {r.AUDIT_BTN_NEXT}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || selectedFixes.length === 0}
                  onClick={handleSave}
                  className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {r.AUDIT_BTN_SAVE}
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
