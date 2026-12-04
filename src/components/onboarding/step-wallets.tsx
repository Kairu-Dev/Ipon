"use client";

import { Wallet } from "lucide-react";
import { ONBOARDING_STRINGS as t } from "@/locale/onboarding";
import type { OnboardingDraft } from "./use-onboarding-draft";

export interface WalletOptionItem {
  name: string;
  openingBalance?: number;
}

interface StepWalletsProps {
  draft: OnboardingDraft;
  wallets: WalletOptionItem[];
  onChange: (patch: Partial<OnboardingDraft>) => void;
}

export function StepWallets({ draft, wallets, onChange }: StepWalletsProps) {
  const walletNames =
    wallets.length > 0
      ? wallets.map((w) => w.name)
      : [...t.WALLET_OPTIONS];

  const handleBalanceChange = (walletName: string, value: string) => {
    onChange({
      walletOpeningBalances: {
        ...draft.walletOpeningBalances,
        [walletName]: value,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-h2 text-2xl font-semibold text-on-surface">
          {t.STEP1_TITLE}
        </h2>
        <p className="font-body-sm text-on-surface-variant">{t.STEP1_SUBTITLE}</p>
      </div>

      <div className="space-y-2">
        <span className="font-label-md text-on-surface flex items-center gap-2">
          <Wallet className="w-4 h-4 text-primary" aria-hidden="true" />
          {t.LABEL_PRIMARY_WALLET}
        </span>
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          role="radiogroup"
          aria-label={t.LABEL_PRIMARY_WALLET}
        >
          {walletNames.map((name) => {
            const isSelected = draft.defaultPaymentMethod === name;
            return (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange({ defaultPaymentMethod: name })}
                className={`min-h-11 px-4 py-2.5 rounded-xl border text-left font-label-md transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/40"
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-outline-variant/40">
        <div>
          <h3 className="font-label-md text-on-surface">
            {t.LABEL_OPENING_BALANCES}
          </h3>
          <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
            {t.HINT_OPENING_BALANCES}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {walletNames.map((name) => {
            const inputId = `opening-balance-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
            return (
              <div
                key={name}
                className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/60 space-y-1.5"
              >
                <label
                  htmlFor={inputId}
                  className="font-label-md text-xs text-on-surface block"
                >
                  {name} (₱)
                </label>
                <input
                  id={inputId}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={draft.walletOpeningBalances[name] ?? ""}
                  onChange={(e) => handleBalanceChange(name, e.target.value)}
                  placeholder={t.PLACEHOLDER_OPENING_BALANCE}
                  className="w-full min-h-11 px-3 py-2 rounded-lg bg-surface border border-outline-variant text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
