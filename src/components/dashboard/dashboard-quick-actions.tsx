"use client";

import { useUIStore, type TransactionModalInitialMode } from "@/store/ui-store";
import { dashboardLocale } from "@/locale/dashboard";
import { SurfaceCard } from "@/components/ui/surface-card";

interface DashboardQuickActionsProps {
  variant?: "rail" | "mobile";
}

const ACTIONS: ReadonlyArray<{
  mode: TransactionModalInitialMode;
  icon: string;
  labelKey: keyof typeof dashboardLocale.quickActions;
  accentClass: string;
}> = [
  {
    mode: "expense",
    icon: "remove_circle_outline",
    labelKey: "logExpense",
    accentClass: "text-error bg-error-container/50 border-error/20",
  },
  {
    mode: "income",
    icon: "add_circle_outline",
    labelKey: "logIncome",
    accentClass: "text-primary bg-primary/10 border-primary/25",
  },
  {
    mode: "transfer",
    icon: "swap_horiz",
    labelKey: "transfer",
    accentClass: "text-secondary bg-surface-container border-outline-variant/60",
  },
  {
    mode: "import",
    icon: "upload_file",
    labelKey: "importStatement",
    accentClass: "text-tertiary bg-tertiary-fixed/40 border-tertiary/25",
  },
];

export function DashboardQuickActions({
  variant = "rail",
}: DashboardQuickActionsProps) {
  const openTransactionModal = useUIStore((s) => s.openTransactionModal);

  if (variant === "mobile") {
    return (
      <section
        aria-label={dashboardLocale.quickActions.title}
        className="grid grid-cols-4 gap-2"
      >
        {ACTIONS.map((action) => (
          <button
            key={action.mode}
            type="button"
            onClick={() => openTransactionModal(action.mode)}
            className="min-h-11 px-2 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 flex flex-col items-center justify-center gap-1 text-center hover:bg-surface-container-low transition-all active:scale-[0.98] cursor-pointer"
          >
            <span
              className={`w-7 h-7 rounded-lg border flex items-center justify-center ${action.accentClass}`}
            >
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                {action.icon}
              </span>
            </span>
            <span className="font-label-xs text-[11px] font-semibold text-on-surface leading-tight line-clamp-1">
              {dashboardLocale.quickActions[action.labelKey]}
            </span>
          </button>
        ))}
      </section>
    );
  }

  return (
    <SurfaceCard
      role="region"
      elevation="raised"
      padding="md"
      className="p-5 space-y-3"
      aria-label={dashboardLocale.quickActions.title}
    >
      <h2 className="font-label-md text-xs font-bold uppercase tracking-wider text-on-surface-variant">
        {dashboardLocale.quickActions.title}
      </h2>
      <div className="grid grid-cols-2 gap-2.5">
        {ACTIONS.map((action) => (
          <button
            key={action.mode}
            type="button"
            onClick={() => openTransactionModal(action.mode)}
            className="min-h-11 px-3 py-2.5 rounded-xl border border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low text-left flex items-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer"
          >
            <span
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${action.accentClass}`}
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                {action.icon}
              </span>
            </span>
            <span className="font-label-sm text-xs font-bold text-on-surface leading-tight">
              {dashboardLocale.quickActions[action.labelKey]}
            </span>
          </button>
        ))}
      </div>
    </SurfaceCard>
  );
}
