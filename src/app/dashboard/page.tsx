"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  DashboardSummary,
  DashboardSpendingBreakdown,
  DashboardGoalsPreview,
  IponAIInsights,
} from "@/components/dashboard";
import {
  ContributeGoalSheet,
  CreateGoalModal,
  DeleteGoalDialog,
} from "@/components/goals";
import { dashboardLocale } from "@/locale/dashboard";
import { useTheme } from "@/lib/theme";

export default function DashboardPage() {
  const currentUser = useQuery(api.users.getCurrentUser);
  const { isCharlotte } = useTheme();

  const trimmedName = currentUser?.name?.trim();
  const firstName =
    trimmedName && trimmedName.length > 0
      ? trimmedName.split(/\s+/)[0]
      : dashboardLocale.header.fallbackName;

  return (
    <>
      {/* Header Section */}
      <section className="space-y-1.5">
        <h1 className="font-h1 text-h1 text-on-surface">
          {dashboardLocale.header.greeting.replace("{name}", firstName)}
        </h1>
        <p
          className={`text-body-base text-secondary ${
            isCharlotte ? "keepsake-serif italic text-[17px]" : "font-body-base"
          }`}
        >
          {isCharlotte
            ? dashboardLocale.header.horizonSubtitle
            : dashboardLocale.header.subtitle}
        </p>
      </section>

      {/* Summary Cards */}
      <DashboardSummary />

      {/* Main Dashboard Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-8">
          <DashboardGoalsPreview />
          <DashboardSpendingBreakdown />
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <IponAIInsights />
        </div>
      </section>

      {/* Goal Sheets & Modals for Dashboard Preview actions */}
      <ContributeGoalSheet />
      <CreateGoalModal />
      <DeleteGoalDialog />
    </>
  );
}
