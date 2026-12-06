"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  DashboardSummary,
  DashboardQuickActions,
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

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6 min-w-0">
          <DashboardSummary />

          <div className="lg:hidden">
            <DashboardQuickActions variant="mobile" />
          </div>

          <DashboardSpendingBreakdown />
          <DashboardGoalsPreview />
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-6 lg:self-start space-y-5 min-w-0">
          <div className="hidden lg:block">
            <DashboardQuickActions variant="rail" />
          </div>

          <IponAIInsights />
        </aside>
      </section>

      <ContributeGoalSheet />
      <CreateGoalModal />
      <DeleteGoalDialog />
    </>
  );
}
