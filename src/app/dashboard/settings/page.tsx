"use client";

import { UserProfile } from "@clerk/nextjs";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { CategoryPaymentManager } from "@/components/settings/category-payment-manager";
import { ActivityHistoryTab } from "@/components/settings/activity-history-tab";
import { ThemeAppearanceCard } from "@/components/settings/theme-appearance-card";
import { SETTINGS_STRINGS as t } from "@/locale/settings";

interface UserPreferences {
  currency?: string;
  defaultPaymentMethod?: string;
  paydayCycle?: string;
  plannedNetIncome?: number;
  grossMonthlyIncome?: number;
  monthlyDebtPayments?: number;
}

function FinancialPreferencesForm({
  initialPreferences,
}: {
  initialPreferences?: UserPreferences;
}) {
  const updatePreferences = useMutation(api.users.updatePreferences);
  const [currency, setCurrency] = useState(initialPreferences?.currency ?? "PHP");
  const [defaultPayment, setDefaultPayment] = useState(initialPreferences?.defaultPaymentMethod ?? "GCash");
  const [paydayCycle, setPaydayCycle] = useState(initialPreferences?.paydayCycle ?? "1st & 15th");
  const [plannedNetIncome, setPlannedNetIncome] = useState(
    initialPreferences?.plannedNetIncome !== undefined
      ? String(initialPreferences.plannedNetIncome)
      : ""
  );
  const [grossMonthlyIncome, setGrossMonthlyIncome] = useState(
    initialPreferences?.grossMonthlyIncome !== undefined
      ? String(initialPreferences.grossMonthlyIncome)
      : ""
  );
  const [monthlyDebtPayments, setMonthlyDebtPayments] = useState(
    initialPreferences?.monthlyDebtPayments !== undefined
      ? String(initialPreferences.monthlyDebtPayments)
      : ""
  );
  const [showAdvancedIncome, setShowAdvancedIncome] = useState(
    Boolean(initialPreferences?.grossMonthlyIncome || initialPreferences?.monthlyDebtPayments)
  );
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const parseOptionalAmount = (raw: string): number | undefined => {
        const trimmed = raw.trim();
        if (!trimmed) return undefined;
        const parsed = parseFloat(trimmed);
        return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
      };

      await updatePreferences({
        currency,
        defaultPaymentMethod: defaultPayment,
        paydayCycle,
        plannedNetIncome: parseOptionalAmount(plannedNetIncome),
        grossMonthlyIncome: parseOptionalAmount(grossMonthlyIncome),
        monthlyDebtPayments: parseOptionalAmount(monthlyDebtPayments),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to save preferences:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSavePreferences} className="space-y-6">
      <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-h2 text-lg font-bold text-on-surface mb-1">Financial Defaults</h2>
            <p className="text-secondary text-sm">
              Tailor how Ipon calculates and displays your monthly transactions and budgets.
            </p>
          </div>
          <Link
            href="/onboarding"
            className="min-h-11 px-4 py-2 rounded-xl border border-outline-variant bg-surface-container-low text-on-surface font-label-md text-sm hover:border-primary transition-colors inline-flex items-center justify-center shrink-0"
          >
            Run Setup Wizard
          </Link>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-primary/10 border border-primary/30 rounded-lg text-primary text-sm">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">check_circle</span>
            Preferences saved successfully.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="pref-currency" className="text-sm font-semibold text-on-surface">
              Primary Currency
            </label>
            <select
              id="pref-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full min-h-11 px-4 py-2.5 bg-surface-container-low border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary"
            >
              <option value="PHP">Philippine Peso (PHP ₱)</option>
              <option value="USD">US Dollar (USD $)</option>
              <option value="EUR">Euro (EUR €)</option>
            </select>
            <p className="text-xs text-secondary">Default currency used across goals and transactions.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="pref-payment" className="text-sm font-semibold text-on-surface">
              Default Payment Method
            </label>
            <select
              id="pref-payment"
              value={defaultPayment}
              onChange={(e) => setDefaultPayment(e.target.value)}
              className="w-full min-h-11 px-4 py-2.5 bg-surface-container-low border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary"
            >
              <option value="GCash">GCash</option>
              <option value="Maya">Maya</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Credit Card">Credit Card</option>
            </select>
            <p className="text-xs text-secondary">Pre-selected payment method when logging new expenses.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="pref-payday" className="text-sm font-semibold text-on-surface">
              Payday Cycle
            </label>
            <select
              id="pref-payday"
              value={paydayCycle}
              onChange={(e) => setPaydayCycle(e.target.value)}
              className="w-full min-h-11 px-4 py-2.5 bg-surface-container-low border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary"
            >
              <option value="1st & 15th">Bimonthly (15th & 30th / 1st & 15th)</option>
              <option value="Monthly">Monthly (End of month)</option>
              <option value="Weekly">Weekly</option>
            </select>
            <p className="text-xs text-secondary">Used for cash-flow projection and reminders.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="pref-planned-net" className="text-sm font-semibold text-on-surface">
              {t.PREF_NET_INCOME_LABEL}
            </label>
            <input
              id="pref-planned-net"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={plannedNetIncome}
              onChange={(e) => setPlannedNetIncome(e.target.value)}
              placeholder="e.g. 40000"
              className="w-full min-h-11 px-4 py-2.5 bg-surface-container-low border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary tabular-nums"
            />
            <p className="text-xs text-secondary">{t.PREF_NET_INCOME_HINT}</p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowAdvancedIncome((v) => !v)}
            className="min-h-11 text-xs font-label-md text-primary hover:underline flex items-center gap-1"
          >
            {t.PREF_ADVANCED_INCOME_TOGGLE}
          </button>

          {showAdvancedIncome && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl bg-surface-container-low/60 border border-outline-variant/40">
              <div className="space-y-2">
                <label htmlFor="pref-gross-income" className="text-sm font-semibold text-on-surface">
                  {t.PREF_GROSS_INCOME_LABEL}
                </label>
                <input
                  id="pref-gross-income"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={grossMonthlyIncome}
                  onChange={(e) => setGrossMonthlyIncome(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-11 px-4 py-2.5 bg-surface-container-lowest border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary tabular-nums"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="pref-debt-payments" className="text-sm font-semibold text-on-surface">
                  {t.PREF_DEBT_PAYMENTS_LABEL}
                </label>
                <input
                  id="pref-debt-payments"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={monthlyDebtPayments}
                  onChange={(e) => setMonthlyDebtPayments(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-11 px-4 py-2.5 bg-surface-container-lowest border border-outline-variant/50 rounded-lg text-on-surface outline-none focus:border-primary tabular-nums"
                />
                <p className="text-xs text-secondary">{t.PREF_DEBT_PAYMENTS_HINT}</p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-outline-variant/25 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 px-6 py-2.5 bg-primary text-on-primary font-semibold text-sm rounded-xl hover:bg-primary-container transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const currentUser = useQuery(api.users.getCurrentUser);
  const updatePreferences = useMutation(api.users.updatePreferences);
  const [activeTab, setActiveTab] = useState<
    "account" | "appearance" | "preferences" | "categories" | "ai" | "history"
  >("appearance");

  const aiSuggestions = currentUser?.aiSuggestions ?? true;

  return (
    <div className="space-y-8 w-full pb-16">
      <section className="space-y-1">
        <h1 className="font-h1 text-h1 text-on-surface">Settings</h1>
        <p className="font-body-base text-body-base text-secondary">
          Manage your appearance theme, account credentials, categories, wallets, preferences, and activity history.
        </p>
      </section>

      {/* Tabs */}
      <div role="tablist" aria-label="Settings sections" className="flex border-b border-outline-variant/35 gap-6 overflow-x-auto">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "appearance"}
          onClick={() => setActiveTab("appearance")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "appearance"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">palette</span>
          {t.TAB_APPEARANCE}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "account"}
          onClick={() => setActiveTab("account")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "account"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">person</span>
          {t.TAB_ACCOUNT}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "preferences"}
          onClick={() => setActiveTab("preferences")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "preferences"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">tune</span>
          {t.TAB_PREFERENCES}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "categories"}
          onClick={() => setActiveTab("categories")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "categories"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">category</span>
          {t.TAB_CATEGORIES}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ai"}
          onClick={() => setActiveTab("ai")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "ai"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">smart_toy</span>
          {t.TAB_AI}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          className={`min-h-11 pb-3 font-label-md text-label-md whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "history"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-secondary hover:text-on-surface"
          }`}
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">history</span>
          {t.TAB_HISTORY}
        </button>
      </div>

      {/* Tab: Appearance & Theme Studio */}
      {activeTab === "appearance" && <ThemeAppearanceCard />}

      {/* Tab: Account & Security */}
      {activeTab === "account" && (
        <div className="space-y-6">
          <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6">
            <h2 className="font-h2 text-lg font-bold text-on-surface mb-2">Clerk Account Profile</h2>
            <p className="text-secondary text-sm mb-6">
              Update your personal information, linked social accounts (Google, Apple), and multi-factor authentication.
            </p>
            <div className="flex justify-center w-full">
              <UserProfile
                routing="hash"
                appearance={{
                  elements: {
                    card: "shadow-none border border-outline-variant/30 bg-transparent w-full",
                    rootBox: "w-full",
                  },
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab: Financial Preferences */}
      {activeTab === "preferences" && (
        <FinancialPreferencesForm
          key={currentUser?._id ?? "loading"}
          initialPreferences={currentUser ?? undefined}
        />
      )}

      {/* Tab: Categories & Wallets */}
      {activeTab === "categories" && <CategoryPaymentManager />}

      {/* Tab: Activity History */}
      {activeTab === "history" && <ActivityHistoryTab />}

      {/* Tab: AI Advisor */}
      {activeTab === "ai" && (
        <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 space-y-6">
          <div>
            <h2 className="font-h2 text-lg font-bold text-on-surface mb-1">Gemini AI Spending Advisor</h2>
            <p className="text-secondary text-sm">
              Configure how automated spending insights and budgeting recommendations are delivered.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-surface-container-low/50 rounded-xl border border-outline-variant/30">
              <div className="space-y-1">
                <label htmlFor="pref-ai-suggestions" className="font-semibold text-sm text-on-surface cursor-pointer">
                  Autonomous Financial Insights
                </label>
                <p className="text-xs text-secondary">
                  Analyze transaction history and highlight discretionary spending trends automatically.
                </p>
              </div>
              <input
                id="pref-ai-suggestions"
                type="checkbox"
                checked={aiSuggestions}
                onChange={async (e) => {
                  const val = e.target.checked;
                  try {
                    await updatePreferences({ aiSuggestions: val });
                  } catch (err) {
                    console.error("Failed to update AI preference:", err);
                  }
                }}
                className="w-5 h-5 accent-primary cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
