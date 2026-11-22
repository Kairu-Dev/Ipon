"use client";

// src/app/dashboard/budget/page.tsx
// Budget page — manages monthly spending limits per category with immediate per-row persistence,
// undoable deletion, explicit "Copy last month", and a collapsible "No limit set" section.
import { useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";
import { BUDGET_ELIGIBLE_CATEGORIES } from "@/constants/budget";
import { calculateTotalBudget } from "@/lib/finance";
import {
  BudgetSummaryCard,
  IncomeAllocatedCard,
  BudgetCategoryRow,
  AddCategoryModal,
} from "@/components/budget";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { ChevronDown, ChevronRight, Copy, Plus, RotateCcw, X } from "lucide-react";

/** Pad a number to 2 digits — timezone-safe date formatting. */
const pad = (n: number) => String(n).padStart(2, "0");

interface RemovedBudgetSnapshot {
  category: string;
  monthlyLimit: number;
  icon?: string;
  description?: string;
}

export default function BudgetPage() {
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;

  // Convex queries
  const budgets = useQuery(api.budgets.getBudgets, { month: currentMonth });
  const spentMap = useQuery(api.budgets.getSpentPerCategory, { month: currentMonth });
  const totals = useQuery(api.transactions.getTotals, { month: currentMonth });
  const userCategories = useQuery(api.categories.list, {
    type: "expense",
    forPicker: true,
  });

  // Mutations
  const setBudgetLimit = useMutation(api.budgets.setBudgetLimit);
  const removeBudget = useMutation(api.budgets.removeBudget);
  const copyFromPrevMonth = useMutation(api.budgets.copyBudgetsFromPreviousMonth);
  const createCategory = useMutation(api.categories.create);

  // Local draft edits keyed by category name while typing
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string | null>>({});
  const [isUnbudgetedOpen, setIsUnbudgetedOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  // Toast / Undo state
  const [undoSnapshot, setUndoSnapshot] = useState<RemovedBudgetSnapshot | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  const handleDraftChange = useCallback((category: string, value: string) => {
    setDraftLimits((prev) => ({ ...prev, [category]: value }));
    const parsed = parseFloat(value);
    if (value.trim() !== "" && (isNaN(parsed) || parsed <= 0)) {
      setRowErrors((prev) => ({ ...prev, [category]: t.ERROR_BUDGET_ZERO }));
    } else {
      setRowErrors((prev) => ({ ...prev, [category]: null }));
    }
  }, []);

  const handleCommitLimit = useCallback(
    async (
      category: string,
      rawValue: string,
      meta: { icon?: string; description?: string; persistedLimit?: number }
    ) => {
      const trimmed = rawValue.trim();

      // If left blank on an unbudgeted row, clear draft quietly
      if (trimmed === "") {
        if (meta.persistedLimit === undefined) {
          setDraftLimits((prev) => {
            const next = { ...prev };
            delete next[category];
            return next;
          });
          setRowErrors((prev) => ({ ...prev, [category]: null }));
          return;
        }
        // Blank on an already budgeted row is invalid — ask for > 0 or use delete
        setRowErrors((prev) => ({ ...prev, [category]: t.ERROR_BUDGET_ZERO }));
        return;
      }

      const parsed = parseFloat(trimmed);
      if (isNaN(parsed) || parsed <= 0) {
        setRowErrors((prev) => ({ ...prev, [category]: t.ERROR_BUDGET_ZERO }));
        return;
      }

      setRowErrors((prev) => ({ ...prev, [category]: null }));

      // Skip mutation if unchanged from persisted value
      if (meta.persistedLimit !== undefined && parsed === meta.persistedLimit) {
        setDraftLimits((prev) => {
          const next = { ...prev };
          delete next[category];
          return next;
        });
        return;
      }

      try {
        await setBudgetLimit({
          month: currentMonth,
          category,
          monthlyLimit: parsed,
          icon: meta.icon,
          description: meta.description,
        });
        setDraftLimits((prev) => {
          const next = { ...prev };
          delete next[category];
          return next;
        });
      } catch (err) {
        setRowErrors((prev) => ({
          ...prev,
          [category]:
            err instanceof Error ? err.message : t.ERROR_BUDGET_INVALID,
        }));
      }
    },
    [currentMonth, setBudgetLimit]
  );

  const handleDeleteRow = useCallback(
    async (row: {
      _id?: Id<"budgets">;
      category: string;
      monthlyLimit: number;
      icon?: string;
      description?: string;
    }) => {
      try {
        await removeBudget({
          budgetId: row._id,
          month: currentMonth,
          category: row.category,
        });
        setDraftLimits((prev) => {
          const next = { ...prev };
          delete next[row.category];
          return next;
        });
        setRowErrors((prev) => ({ ...prev, [row.category]: null }));
        setUndoSnapshot({
          category: row.category,
          monthlyLimit: row.monthlyLimit,
          icon: row.icon,
          description: row.description,
        });
        setStatusBanner(null);
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "Failed to remove budget.",
        });
      }
    },
    [currentMonth, removeBudget]
  );

  const handleUndoRemove = useCallback(async () => {
    if (!undoSnapshot) return;
    const snap = undoSnapshot;
    setUndoSnapshot(null);
    try {
      await setBudgetLimit({
        month: currentMonth,
        category: snap.category,
        monthlyLimit: snap.monthlyLimit,
        icon: snap.icon,
        description: snap.description,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to restore budget.",
      });
    }
  }, [currentMonth, setBudgetLimit, undoSnapshot]);

  const handleCopyLastMonth = useCallback(async () => {
    setIsCopying(true);
    setStatusBanner(null);
    try {
      const res = await copyFromPrevMonth({ month: currentMonth });
      if (res.copiedCount > 0) {
        setStatusBanner({
          type: "info",
          text: t.TOAST_COPIED.replace("{count}", String(res.copiedCount)),
        });
      } else {
        setStatusBanner({
          type: "info",
          text: t.TOAST_NO_PREVIOUS_BUDGETS,
        });
      }
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to copy previous month budgets.",
      });
    } finally {
      setIsCopying(false);
    }
  }, [copyFromPrevMonth, currentMonth]);

  const handleAddCategory = useCallback(
    async (
      name: string,
      limit: number,
      icon?: string,
      description?: string
    ) => {
      const resolvedIcon = icon || "more-horizontal";
      await createCategory({
        name,
        type: "expense",
        icon: resolvedIcon,
        description,
      }).catch(() => {
        // Category may already exist in user's categories table
      });

      try {
        await setBudgetLimit({
          month: currentMonth,
          category: name,
          monthlyLimit: limit,
          icon: resolvedIcon,
          description,
        });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "Failed to save budget.",
        });
      }
    },
    [createCategory, currentMonth, setBudgetLimit]
  );

  // Loading state
  if (
    budgets === undefined ||
    spentMap === undefined ||
    totals === undefined ||
    userCategories === undefined
  ) {
    return (
      <div id="budget-page">
        <div className="flex items-center justify-center py-20">
          <p className="font-body-sm text-on-surface-variant">{t.LOADING}</p>
        </div>
      </div>
    );
  }

  // Build category catalog (user's expense categories excluding protected Savings/Uncategorized)
  const catalog =
    userCategories.length > 0
      ? userCategories.filter(
          (c) =>
            c.value.toLowerCase() !== "savings" &&
            c.value.toLowerCase() !== "uncategorized"
        )
      : BUDGET_ELIGIBLE_CATEGORIES;

  const catalogByLower = new Map(
    catalog.map((c) => [c.value.toLowerCase(), c])
  );

  // Build case-insensitive spent map lookup
  const spentByLower = new Map<string, number>();
  for (const [cat, amt] of Object.entries(spentMap)) {
    const key = cat.toLowerCase();
    spentByLower.set(key, (spentByLower.get(key) ?? 0) + amt);
  }

  // 1. Active budgeted rows for this month
  const budgetedRows = budgets.map((b) => {
    const matchedCat = catalogByLower.get(b.category.toLowerCase());
    const draft = draftLimits[b.category];
    return {
      _id: b._id,
      category: b.category,
      icon: matchedCat?.icon || b.icon || "more-horizontal",
      description:
        matchedCat && "description" in matchedCat && matchedCat.description
          ? matchedCat.description
          : b.description,
      persistedLimit: b.monthlyLimit,
      limitValue: draft !== undefined ? draft : String(b.monthlyLimit),
    };
  });

  const budgetedSet = new Set(
    budgets.map((b) => b.category.toLowerCase())
  );

  // 2. Unbudgeted categories (no budget row in currentMonth)
  const unbudgetedRows = catalog
    .filter((c) => !budgetedSet.has(c.value.toLowerCase()))
    .map((c) => ({
      category: c.value,
      icon: c.icon,
      description: "description" in c ? c.description : undefined,
      limitValue: draftLimits[c.value] ?? "",
    }));

  // Summary metrics
  const totalBudgeted = calculateTotalBudget(
    budgetedRows.map((b) => {
      const parsed = parseFloat(b.limitValue);
      return {
        category: b.category,
        monthlyLimit: !isNaN(parsed) && parsed > 0 ? parsed : b.persistedLimit,
      };
    })
  );
  const totalSpent = Object.values(spentMap).reduce((sum, v) => sum + v, 0);
  const totalIncome = totals.totalIncome;

  const allExistingNames = [
    ...budgetedRows.map((r) => r.category),
    ...unbudgetedRows.map((r) => r.category),
  ];

  return (
    <div id="budget-page" className="pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h2 className="font-h1 text-h1 text-on-surface">{t.PAGE_TITLE}</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
            {t.PAGE_SUBTITLE}
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => void handleCopyLastMonth()}
            disabled={isCopying}
            className="min-h-11 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2 flex-1 sm:flex-initial"
          >
            <Copy className="w-4 h-4" />
            {isCopying ? t.BTN_COPYING_LAST_MONTH : t.BTN_COPY_LAST_MONTH}
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="min-h-11 px-4 py-2.5 rounded-xl bg-primary text-on-primary font-label-md hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
          >
            <Plus className="w-4 h-4" />
            {t.BTN_ADD_CATEGORY}
          </button>
        </div>
      </div>

      {/* Undo / Status Toast Banner */}
      {undoSnapshot && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-inverse-surface text-inverse-on-surface shadow-md"
        >
          <span className="font-body-sm">
            {t.TOAST_REMOVED.replace("{category}", undoSnapshot.category)}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleUndoRemove()}
              className="min-h-9 px-3 py-1.5 rounded-lg bg-inverse-primary text-on-primary-fixed font-label-xs flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.BTN_UNDO}
            </button>
            <button
              type="button"
              aria-label={t.BTN_DISMISS}
              onClick={() => setUndoSnapshot(null)}
              className="min-w-9 min-h-9 flex items-center justify-center rounded-lg text-inverse-on-surface/80 hover:text-inverse-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div
          role="alert"
          className={`mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${
            statusBanner.type === "error"
              ? "bg-error-container/40 border-error text-error"
              : "bg-surface-container border-outline-variant text-on-surface"
          }`}
        >
          <span className="font-body-sm">{statusBanner.text}</span>
          <button
            type="button"
            aria-label={t.BTN_DISMISS}
            onClick={() => setStatusBanner(null)}
            className="min-w-9 min-h-9 flex items-center justify-center rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Summary Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <BudgetSummaryCard
          totalBudgeted={totalBudgeted}
          totalSpent={totalSpent}
        />
        <IncomeAllocatedCard
          totalAllocated={totalBudgeted}
          totalIncome={totalIncome}
        />
      </div>

      {/* Budgeted Categories Section */}
      <div className="space-y-6">
        <div>
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-h2 text-h2 text-on-surface">
              {t.CATEGORIES_HEADING}
            </h3>
            <span className="font-label-xs text-label-xs text-on-surface-variant uppercase tracking-wider hidden sm:inline pr-14">
              Monthly Limit
            </span>
          </div>

          <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden flex flex-col gap-[1px] bg-outline-variant/30">
            {budgetedRows.length === 0 ? (
              <div className="p-8 text-center bg-surface-container-lowest space-y-3">
                <p className="text-on-surface font-label-md">{t.NO_BUDGETS}</p>
                <p className="text-on-surface-variant font-body-sm">
                  {t.NO_BUDGETS_HINT}
                </p>
              </div>
            ) : (
              budgetedRows.map((row) => (
                <BudgetCategoryRow
                  key={row.category}
                  category={row.category}
                  icon={row.icon}
                  spent={spentByLower.get(row.category.toLowerCase()) || 0}
                  limitValue={row.limitValue}
                  description={row.description}
                  isBudgeted={true}
                  errorMessage={rowErrors[row.category]}
                  onLimitChange={(value) =>
                    handleDraftChange(row.category, value)
                  }
                  onLimitCommit={(value) =>
                    void handleCommitLimit(row.category, value, {
                      icon: row.icon,
                      description: row.description,
                      persistedLimit: row.persistedLimit,
                    })
                  }
                  onDelete={() =>
                    void handleDeleteRow({
                      _id: row._id,
                      category: row.category,
                      monthlyLimit: row.persistedLimit,
                      icon: row.icon,
                      description: row.description,
                    })
                  }
                />
              ))
            )}
          </div>
        </div>

        {/* Collapsed "No limit set" Group */}
        {unbudgetedRows.length > 0 && (
          <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsUnbudgetedOpen((prev) => !prev)}
              aria-expanded={isUnbudgetedOpen}
              className="w-full min-h-12 px-4 py-3 flex items-center justify-between text-left hover:bg-surface-container-low transition-colors"
            >
              <span className="font-label-md text-on-surface flex items-center gap-2">
                {isUnbudgetedOpen ? (
                  <ChevronDown className="w-4 h-4 text-on-surface-variant" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-on-surface-variant" />
                )}
                {t.UNBUDGETED_GROUP_LABEL.replace(
                  "{count}",
                  String(unbudgetedRows.length)
                )}
              </span>
            </button>

            {isUnbudgetedOpen && (
              <div className="border-t border-outline-variant/40 flex flex-col gap-[1px] bg-outline-variant/30">
                {unbudgetedRows.map((row) => (
                  <BudgetCategoryRow
                    key={row.category}
                    category={row.category}
                    icon={row.icon}
                    spent={spentByLower.get(row.category.toLowerCase()) || 0}
                    limitValue={row.limitValue}
                    description={row.description}
                    isBudgeted={false}
                    errorMessage={rowErrors[row.category]}
                    onLimitChange={(value) =>
                      handleDraftChange(row.category, value)
                    }
                    onLimitCommit={(value) =>
                      void handleCommitLimit(row.category, value, {
                        icon: row.icon,
                        description: row.description,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Category Modal */}
      <AddCategoryModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        existingCategories={allExistingNames}
        onAdd={(name, limit, icon, description) => {
          void handleAddCategory(name, limit, icon, description);
        }}
      />
    </div>
  );
}
