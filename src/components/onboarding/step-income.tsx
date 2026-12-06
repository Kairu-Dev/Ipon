"use client";

import { useState } from "react";
import { Calculator, ChevronDown, ChevronUp } from "lucide-react";
import { estimatePhNetIncome } from "@/lib/finance/ph-deductions";
import { AnimatedCurrency } from "@/components/motion/animated-currency";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { IncomeType, OnboardingDraft } from "./use-onboarding-draft";

interface StepIncomeProps {
  draft: OnboardingDraft;
  showValidationError: boolean;
  onChange: (patch: Partial<OnboardingDraft>) => void;
}

export function StepIncome({
  draft,
  showValidationError,
  onChange,
}: StepIncomeProps) {
  const [helperOpen, setHelperOpen] = useState(false);
  const [taxInput, setTaxInput] = useState("");
  const incomeCopy = t.INCOME_TYPE_COPY[draft.incomeType] ?? t.INCOME_TYPE_COPY.salaried;

  const grossValue = Number.parseFloat(draft.grossMonthlyIncome);
  const taxValue = Number.parseFloat(taxInput);
  const phEstimate = estimatePhNetIncome(
    Number.isFinite(grossValue) ? grossValue : 0,
    Number.isFinite(taxValue) ? taxValue : 0
  );

  const netIncomeNum = Number.parseFloat(draft.plannedNetIncome);
  const netInvalid =
    showValidationError && (!Number.isFinite(netIncomeNum) || netIncomeNum <= 0);

  const handleSelectIncomeType = (nextType: IncomeType) => {
    const nextCopy = t.INCOME_TYPE_COPY[nextType];
    if (!nextCopy.showPhHelper) {
      setHelperOpen(false);
    }
    onChange({
      incomeType: nextType,
      paydayCycle: nextCopy.defaultCycle,
      ...(!nextCopy.showPhHelper ? { grossMonthlyIncome: "" } : {}),
    });
  };

  const handleApplyEstimatedNet = () => {
    if (phEstimate.estimatedNetMonthly <= 0) return;
    onChange({
      plannedNetIncome: String(Math.round(phEstimate.estimatedNetMonthly)),
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-h2 text-2xl font-semibold text-on-surface">
          {t.STEP2_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant">{incomeCopy.subtitle}</p>
      </div>

      <div className="space-y-2">
        <span className="font-label-md text-on-surface block">
          {t.LABEL_INCOME_TYPE}
        </span>
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          role="radiogroup"
          aria-label={t.LABEL_INCOME_TYPE}
        >
          {t.INCOME_TYPE_OPTIONS.map((opt) => {
            const isSelected = draft.incomeType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectIncomeType(opt.value as IncomeType)}
                className={`min-h-11 p-3 rounded-xl border text-left transition-all active:scale-[0.98] ${
                  isSelected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/40"
                }`}
              >
                <div className="font-label-md text-sm">{opt.label}</div>
                <div className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="onboarding-payday-cycle"
            className="font-label-md text-on-surface block"
          >
            {incomeCopy.cycleLabel}
          </label>
          <select
            id="onboarding-payday-cycle"
            value={draft.paydayCycle}
            onChange={(e) => onChange({ paydayCycle: e.target.value })}
            className="w-full min-h-11 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {t.PAYDAY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onboarding-monthly-debt"
            className="font-label-md text-on-surface block"
          >
            {incomeCopy.debtLabel}
          </label>
          <input
            id="onboarding-monthly-debt"
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={draft.monthlyDebtPayments}
            onChange={(e) => onChange({ monthlyDebtPayments: e.target.value })}
            placeholder={incomeCopy.debtPlaceholder}
            className="w-full min-h-11 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="onboarding-net-income"
          className="font-label-md text-on-surface block"
        >
          {incomeCopy.netLabel}
        </label>
        <input
          id="onboarding-net-income"
          type="number"
          min="1"
          step="1"
          inputMode="decimal"
          value={draft.plannedNetIncome}
          onChange={(e) => onChange({ plannedNetIncome: e.target.value })}
          placeholder={incomeCopy.netPlaceholder}
          aria-invalid={netInvalid}
          className={`w-full min-h-11 px-3 py-2 rounded-xl bg-surface-container-lowest border font-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 ${
            netInvalid ? "border-error" : "border-outline-variant"
          }`}
        />
        <p className="font-body-sm text-xs text-on-surface-variant">
          {incomeCopy.netHint}
        </p>
        {netInvalid && (
          <p role="alert" className="font-body-sm text-xs text-error font-medium">
            {t.ERR_NET_INCOME_REQUIRED}
          </p>
        )}
      </div>

      {incomeCopy.showPhHelper && (
      <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low overflow-hidden">
        <button
          type="button"
          onClick={() => setHelperOpen((prev) => !prev)}
          aria-expanded={helperOpen}
          className="w-full min-h-11 px-4 py-3 flex items-center justify-between gap-2 text-left font-label-md text-sm text-on-surface hover:bg-surface-container"
        >
          <span className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            {t.TOGGLE_PH_HELPER}
          </span>
          {helperOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {helperOpen && (
          <div className="px-4 pb-4 pt-2 space-y-3 border-t border-outline-variant/40">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="onboarding-gross-salary"
                  className="font-label-md text-xs text-on-surface block"
                >
                  {t.LABEL_GROSS_SALARY}
                </label>
                <input
                  id="onboarding-gross-salary"
                  type="number"
                  min="0"
                  inputMode="decimal"
                  value={draft.grossMonthlyIncome}
                  onChange={(e) =>
                    onChange({ grossMonthlyIncome: e.target.value })
                  }
                  placeholder={t.PLACEHOLDER_GROSS_SALARY}
                  className="w-full min-h-11 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="onboarding-withholding-tax"
                  className="font-label-md text-xs text-on-surface block"
                >
                  {t.LABEL_WITHHOLDING_TAX}
                </label>
                <input
                  id="onboarding-withholding-tax"
                  type="number"
                  min="0"
                  inputMode="decimal"
                  value={taxInput}
                  onChange={(e) => setTaxInput(e.target.value)}
                  placeholder={t.PLACEHOLDER_WITHHOLDING_TAX}
                  className="w-full min-h-11 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-sm text-on-surface"
                />
              </div>
            </div>

            {phEstimate.grossMonthly > 0 && (
              <div className="p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 space-y-2">
                <div className="grid grid-cols-3 gap-2 text-xs text-on-surface-variant">
                  <div>
                    <span className="block">SSS</span>
                    <strong className="text-on-surface">
                      ₱{phEstimate.sssEmployee.toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block">PhilHealth</span>
                    <strong className="text-on-surface">
                      ₱{phEstimate.philHealthEmployee.toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block">Pag-IBIG</span>
                    <strong className="text-on-surface">
                      ₱{phEstimate.pagIbigEmployee.toLocaleString()}
                    </strong>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-outline-variant/40">
                  <div className="text-sm">
                    <span className="text-on-surface-variant">
                      {t.LABEL_ESTIMATED_NET}:{" "}
                    </span>
                    <strong className="text-primary font-bold">
                      <AnimatedCurrency
                        value={Math.round(phEstimate.estimatedNetMonthly)}
                        showDecimals={false}
                      />
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyEstimatedNet}
                    className="min-h-11 px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-xs hover:bg-primary-container transition-colors"
                  >
                    {t.BTN_USE_ESTIMATED_NET}
                  </button>
                </div>
              </div>
            )}

            <p className="text-xs text-on-surface-variant">
              {t.PH_HELPER_DISCLAIMER}
            </p>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
