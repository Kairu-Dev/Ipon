"use client";

import { useState, useRef, useEffect } from "react";
import { useUIStore } from "@/store/ui-store";
import { Doc } from "@convex/_generated/dataModel";
import { GOAL_ICON_MAP } from "@/constants/goals";
import { calculateGoalProgress } from "@/lib/finance";
import { formatCurrency, formatGoalDate } from "@/lib/formatters";
import {
  Check,
  Calendar,
  MoreHorizontal,
  Pencil,
  PlusCircle,
  ArrowDownLeft,
  Trash2,
} from "lucide-react";
import { GOALS_STRINGS as t } from "@/locale/goals";
import { dashboardLocale } from "@/locale/dashboard";

const QUICK_DEPOSIT_AMOUNTS = [100, 500] as const;

export function GoalCard({
  goal,
  showQuickDepositChips = false,
}: {
  goal: Doc<"goals">;
  showQuickDepositChips?: boolean;
}) {
  const setContributeGoalPanelOpen = useUIStore((s) => s.setContributeGoalPanelOpen);
  const setContributeGoalMode = useUIStore((s) => s.setContributeGoalMode);
  const setContributeGoalPresetAmount = useUIStore(
    (s) => s.setContributeGoalPresetAmount
  );
  const setSelectedGoalId = useUIStore((s) => s.setSelectedGoalId);
  const setEditingGoalId = useUIStore((s) => s.setEditingGoalId);
  const setCreateGoalModalOpen = useUIStore((s) => s.setCreateGoalModalOpen);
  const setDeletingGoalId = useUIStore((s) => s.setDeletingGoalId);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const handleCardClick = () => {
    setSelectedGoalId(goal._id);
    setContributeGoalMode("contribute");
    setContributeGoalPanelOpen(true);
  };

  const percentage = calculateGoalProgress(goal.savedAmount, goal.targetAmount);
  const isCompletedState = goal.isCompleted;

  const Icon =
    GOAL_ICON_MAP[goal.icon as keyof typeof GOAL_ICON_MAP] ||
    GOAL_ICON_MAP["star"];

  const displayDateStr =
    isCompletedState && goal.completedAt ? goal.completedAt : goal.deadline;
  const formattedDate = formatGoalDate(displayDateStr);

  return (
    <div
      onClick={handleCardClick}
      className={`bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-xs relative flex flex-col group hover:shadow-md transition-all cursor-pointer ${
        isCompletedState
          ? "border border-primary/40 keepsake-goal-completed"
          : "border border-outline-variant/60"
      }`}
    >
      {/* Top right status badge + actions menu */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5">
        {isCompletedState ? (
          <div className="bg-tertiary-fixed text-on-tertiary-fixed px-3 py-1 rounded-full font-label-xs text-label-xs flex items-center gap-1 shadow-2xs">
            {t.LABEL_COMPLETED} <Check className="w-3.5 h-3.5" />
          </div>
        ) : (
          <div className="bg-primary-container text-on-primary-container px-3 py-1 rounded-full font-label-xs text-label-xs tabular-nums">
            {percentage}%
          </div>
        )}

        <div
          ref={menuRef}
          className="relative"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label={t.MENU_ARIA_LABEL.replace("{name}", goal.name)}
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            className="min-w-11 min-h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 mt-1 w-44 rounded-xl bg-surface-container-lowest border border-outline-variant/60 shadow-lg py-1.5 z-30"
            >
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  setEditingGoalId(goal._id);
                  setCreateGoalModalOpen(true);
                }}
                className="w-full min-h-11 px-3.5 py-2 text-left font-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-2.5"
              >
                <Pencil className="w-4 h-4 text-on-surface-variant" />
                {t.MENU_EDIT}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  setSelectedGoalId(goal._id);
                  setContributeGoalMode("contribute");
                  setContributeGoalPanelOpen(true);
                }}
                className="w-full min-h-11 px-3.5 py-2 text-left font-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-2.5"
              >
                <PlusCircle className="w-4 h-4 text-primary" />
                {t.MENU_CONTRIBUTE}
              </button>
              {goal.savedAmount > 0 && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                    setSelectedGoalId(goal._id);
                    setContributeGoalMode("withdraw");
                    setContributeGoalPanelOpen(true);
                  }}
                  className="w-full min-h-11 px-3.5 py-2 text-left font-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-2.5"
                >
                  <ArrowDownLeft className="w-4 h-4 text-warning" />
                  {t.MENU_WITHDRAW}
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  setDeletingGoalId(goal._id);
                }}
                className="w-full min-h-11 px-3.5 py-2 text-left font-label-md text-error hover:bg-error-container/30 flex items-center gap-2.5"
              >
                <Trash2 className="w-4 h-4" />
                {t.MENU_DELETE}
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl mb-4 ${
          isCompletedState
            ? "bg-tertiary-fixed/40 text-tertiary"
            : "bg-surface-container text-on-surface"
        }`}
      >
        <Icon className="w-6 h-6" />
      </div>

      <h3 className="font-h3 keepsake-serif text-h3 text-on-surface mb-1 pr-20">
        {goal.name}
      </h3>
      <p className="font-body-sm text-body-sm text-on-surface-variant mb-4 flex items-center gap-1">
        <Calendar className="w-4 h-4" />
        {isCompletedState
          ? `${t.LABEL_ACHIEVED} ${formattedDate}`
          : formattedDate}
      </p>

      <div className="mt-auto">
        <div className="flex justify-between items-end mb-2">
          <span className="font-body-sm text-body-sm font-semibold text-on-surface-variant">
            {t.LABEL_SAVED}
          </span>
          <div className="text-right tabular-nums">
            <span className="font-currency text-currency font-extrabold text-primary">
              {formatCurrency(goal.savedAmount)}
            </span>
            <span className="font-body-sm text-body-sm font-semibold text-on-surface-variant">
              {" "}
              / {formatCurrency(goal.targetAmount)}
            </span>
          </div>
        </div>
        <div className="w-full bg-primary/12 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-primary h-full w-full rounded-full origin-left transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{
              transform: `scaleX(${Math.min(1, Math.max(0, percentage / 100))})`,
            }}
          />
        </div>

        {showQuickDepositChips && !isCompletedState && (
          <div
            className="mt-3 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {QUICK_DEPOSIT_AMOUNTS.map((amount) => (
              <button
                key={amount}
                type="button"
                aria-label={dashboardLocale.goals.quickDepositAria
                  .replace("{amount}", String(amount))
                  .replace("{name}", goal.name)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedGoalId(goal._id);
                  setContributeGoalMode("contribute");
                  setContributeGoalPresetAmount(amount);
                  setContributeGoalPanelOpen(true);
                }}
                className="flex-1 min-h-11 rounded-xl border border-primary/30 bg-primary/8 hover:bg-primary/15 font-label-sm text-xs font-bold text-primary tabular-nums transition-all active:scale-[0.98] cursor-pointer"
              >
                +₱{amount}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
