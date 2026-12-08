"use client";

// src/app/dashboard/budget/page.tsx
// Budget page — centers the multi-color radial allocation ring in the middle,
// flanked on the left and right by customizable category budget cards with per-category colors.
import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";
import {
  BUDGET_ELIGIBLE_CATEGORIES,
  resolveBudgetColor,
} from "@/constants/budget";
import { calculateTotalBudget } from "@/lib/finance";
import { formatCurrency } from "@/lib/formatters";
import { SurfaceCard } from "@/components/ui/surface-card";
import {
  IncomeAllocatedCard,
  BudgetCategoryRow,
  AddCategoryModal,
} from "@/components/budget";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { playUiSound } from "@/lib/sound-effects";
import { ChevronDown, ChevronRight, Copy, Plus, RotateCcw, Sparkles, X } from "lucide-react";

/** Pad a number to 2 digits — timezone-safe date formatting. */
const pad = (n: number) => String(n).padStart(2, "0");

interface RemovedBudgetSnapshot {
  category: string;
  monthlyLimit: number;
  icon?: string;
  color?: string;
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
  const reorderBudgetsMutation = useMutation(api.budgets.reorderBudgets);
  const createCategory = useMutation(api.categories.create);

  // Local draft edits keyed by category name while typing
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [customColors, setCustomColors] = useState<Record<string, string>>({});
  const [orderedCategories, setOrderedCategories] = useState<string[] | null>(null);
  const [draggingCategory, setDraggingCategory] = useState<string | null>(null);
  const [slideDirections, setSlideDirections] = useState<
    Record<string, "up" | "down">
  >({});
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDragSwapAtRef = useRef<number>(0);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string | null>>({});
  const [isUnbudgetedOpen, setIsUnbudgetedOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const currentUser = useQuery(api.users.getCurrentUser);
  const activePreset = useQuery(api.presets.getActivePreset);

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
      meta: {
        icon?: string;
        color?: string;
        description?: string;
        persistedLimit?: number;
      }
    ) => {
      const trimmed = rawValue.trim();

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
        setRowErrors((prev) => ({ ...prev, [category]: t.ERROR_BUDGET_ZERO }));
        return;
      }

      const parsed = parseFloat(trimmed);
      if (isNaN(parsed) || parsed <= 0) {
        setRowErrors((prev) => ({ ...prev, [category]: t.ERROR_BUDGET_ZERO }));
        return;
      }

      setRowErrors((prev) => ({ ...prev, [category]: null }));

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
          color: meta.color,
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

  const handleColorChange = useCallback(
    async (
      category: string,
      hexColor: string,
      meta: { icon?: string; description?: string; persistedLimit?: number }
    ) => {
      setCustomColors((prev) => ({ ...prev, [category]: hexColor }));
      if (meta.persistedLimit && meta.persistedLimit > 0) {
        try {
          await setBudgetLimit({
            month: currentMonth,
            category,
            monthlyLimit: meta.persistedLimit,
            icon: meta.icon,
            color: hexColor,
            description: meta.description,
          });
        } catch {
          // Local color still updates smoothly even if network save fails
        }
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
      color?: string;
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
          color: row.color,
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
        color: snap.color,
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
        // Category may already exist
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

  // Build category catalog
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

  // Case-insensitive spent map lookup
  const spentByLower = new Map<string, number>();
  for (const [cat, amt] of Object.entries(spentMap)) {
    const key = cat.toLowerCase();
    spentByLower.set(key, (spentByLower.get(key) ?? 0) + amt);
  }

  // 1. Active budgeted rows for this month
  const rawBudgetedRows = budgets.map((b, idx) => {
    const matchedCat = catalogByLower.get(b.category.toLowerCase());
    const draft = draftLimits[b.category];
    const resolvedColor = resolveBudgetColor(
      b.category,
      customColors[b.category] ?? ("color" in b ? (b.color as string | undefined) : undefined),
      idx
    );
    return {
      _id: b._id,
      category: b.category,
      icon: matchedCat?.icon || b.icon || "more-horizontal",
      color: resolvedColor,
      description:
        matchedCat && "description" in matchedCat && matchedCat.description
          ? matchedCat.description
          : b.description,
      persistedLimit: b.monthlyLimit,
      limitValue: draft !== undefined ? draft : String(b.monthlyLimit),
    };
  });

  const budgetedRows = orderedCategories
    ? [...rawBudgetedRows].sort((a, b) => {
        const idxA = orderedCategories.findIndex(
          (c) => c.toLowerCase() === a.category.toLowerCase()
        );
        const idxB = orderedCategories.findIndex(
          (c) => c.toLowerCase() === b.category.toLowerCase()
        );
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      })
    : rawBudgetedRows;

  const handleReorderCategory = async (
    sourceCategory: string,
    targetCategory: string,
    persistNow = true
  ) => {
    if (sourceCategory.toLowerCase() === targetCategory.toLowerCase()) return;
    const currentOrder = budgetedRows.map((r) => r.category);
    const fromIdx = currentOrder.findIndex(
      (c) => c.toLowerCase() === sourceCategory.toLowerCase()
    );
    const toIdx = currentOrder.findIndex(
      (c) => c.toLowerCase() === targetCategory.toLowerCase()
    );
    if (fromIdx === -1 || toIdx === -1) return;

    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    setOrderedCategories(nextOrder);

    // Record which direction each displaced card slid ("up" or "down") so it visibly animates into place
    const nextSlides: Record<string, "up" | "down"> = {};
    nextOrder.forEach((cat, newIdx) => {
      const oldIdx = currentOrder.indexOf(cat);
      if (oldIdx !== -1 && oldIdx !== newIdx) {
        nextSlides[cat] = newIdx < oldIdx ? "up" : "down";
      }
    });
    setSlideDirections(nextSlides);
    if (slideTimerRef.current) {
      clearTimeout(slideTimerRef.current);
    }
    slideTimerRef.current = setTimeout(() => {
      setSlideDirections({});
    }, 650);

    if (!persistNow) return;

    try {
      await reorderBudgetsMutation({
        month: currentMonth,
        orderedCategories: nextOrder,
      });
    } catch {
      // Local order remains responsive even if mutation is mocked or offline
    }
  };

  const handlePersistCurrentOrder = async () => {
    const finalOrder = budgetedRows.map((r) => r.category);
    try {
      await reorderBudgetsMutation({
        month: currentMonth,
        orderedCategories: finalOrder,
      });
    } catch {
      // ignore if mocked or offline
    }
  };

  const budgetedSet = new Set(
    budgets.map((b) => b.category.toLowerCase())
  );

  // 2. Unbudgeted categories (no budget row in currentMonth)
  const unbudgetedRows = catalog
    .filter((c) => !budgetedSet.has(c.value.toLowerCase()))
    .map((c, idx) => ({
      category: c.value,
      icon: c.icon,
      color: resolveBudgetColor(
        c.value,
        customColors[c.value],
        budgetedRows.length + idx
      ),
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
  const plannedNetIncome = currentUser?.plannedNetIncome ?? 0;
  const totalIncome = plannedNetIncome > 0 ? plannedNetIncome : totals.totalIncome;
  const incomeBasisSource: "planned" | "logged" =
    plannedNetIncome > 0 ? "planned" : "logged";

  const allocationSegments = budgetedRows.map((b) => {
    const parsed = parseFloat(b.limitValue);
    const effectiveLimit =
      !isNaN(parsed) && parsed > 0 ? parsed : b.persistedLimit;
    return {
      category: b.category,
      amount: effectiveLimit,
      spent: spentByLower.get(b.category.toLowerCase()) || 0,
      color: b.color,
    };
  });

  const allExistingNames = [
    ...budgetedRows.map((r) => r.category),
    ...unbudgetedRows.map((r) => r.category),
  ];

  const totalBudgetRemaining = totalBudgeted - totalSpent;
  const allocatedPct =
    totalIncome > 0
      ? Math.min(Math.round((totalBudgeted / totalIncome) * 100), 999)
      : totalBudgeted > 0
        ? 100
        : 0;
  const mobileRingRadius = 11;
  const mobileRingCircumference = 2 * Math.PI * mobileRingRadius;
  const mobileRingOffset =
    mobileRingCircumference * (1 - Math.min(allocatedPct, 100) / 100);

  const renderBudgetRow = (row: (typeof budgetedRows)[number]) => {
    const rowIdx = budgetedRows.findIndex(
      (r) => r.category.toLowerCase() === row.category.toLowerCase()
    );
    return (
      <BudgetCategoryRow
        key={row.category}
        category={row.category}
        icon={row.icon}
        color={row.color}
        spent={spentByLower.get(row.category.toLowerCase()) || 0}
        limitValue={row.limitValue}
        description={row.description}
        isBudgeted={true}
        isHighlighted={
          activeCategory?.toLowerCase() === row.category.toLowerCase()
        }
        isBeingDragged={
          draggingCategory?.toLowerCase() === row.category.toLowerCase()
        }
        slideDirection={slideDirections[row.category] ?? null}
        errorMessage={rowErrors[row.category]}
        onHoverChange={(hovering) =>
          setActiveCategory(hovering ? row.category : null)
        }
        draggable={budgetedRows.length > 1}
        onDragStart={() => {
          lastDragSwapAtRef.current = 0;
          setDraggingCategory(row.category);
        }}
        onDragEnter={() => {
          // Smooth, unhurried automatic slide as user drags across another card (with 420ms anti-jitter cooldown)
          if (
            draggingCategory &&
            draggingCategory.toLowerCase() !== row.category.toLowerCase()
          ) {
            const now = Date.now();
            if (now - lastDragSwapAtRef.current < 420) return;
            lastDragSwapAtRef.current = now;
            playUiSound("tick");
            void handleReorderCategory(draggingCategory, row.category, false);
          }
        }}
        onDragEnd={() => {
          if (draggingCategory) {
            setDraggingCategory(null);
            void handlePersistCurrentOrder();
          }
        }}
        onDrop={() => {
          if (draggingCategory) {
            if (
              draggingCategory.toLowerCase() !== row.category.toLowerCase()
            ) {
              void handleReorderCategory(draggingCategory, row.category, true);
            } else {
              void handlePersistCurrentOrder();
            }
            setDraggingCategory(null);
          }
        }}
        canMoveUp={rowIdx > 0}
        canMoveDown={rowIdx < budgetedRows.length - 1}
        onMoveUp={() => {
          if (rowIdx > 0) {
            void handleReorderCategory(
              row.category,
              budgetedRows[rowIdx - 1].category,
              true
            );
          }
        }}
        onMoveDown={() => {
          if (rowIdx < budgetedRows.length - 1) {
            void handleReorderCategory(
              row.category,
              budgetedRows[rowIdx + 1].category,
              true
            );
          }
        }}
        onLimitChange={(value) => handleDraftChange(row.category, value)}
        onLimitCommit={(value) =>
          void handleCommitLimit(row.category, value, {
            icon: row.icon,
            color: row.color,
            description: row.description,
            persistedLimit: row.persistedLimit,
          })
        }
        onColorChange={(hex) =>
          void handleColorChange(row.category, hex, {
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
            color: row.color,
            description: row.description,
          })
        }
      />
    );
  };

  return (
    <div id="budget-page" className="pb-12 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-h1 text-h1 text-on-surface">{t.PAGE_TITLE}</h2>
            {activePreset && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed/70 text-on-surface font-label-xs text-xs">
                <Sparkles className="w-3 h-3 text-primary" />
                {t.ACTIVE_PRESET_LABEL}: {activePreset.name}
              </span>
            )}
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
            {t.PAGE_SUBTITLE}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            href="/dashboard/budget/presets"
            className="min-h-11 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2 flex-1 sm:flex-initial"
          >
            <Sparkles className="w-4 h-4 text-primary" />
            {t.BTN_BROWSE_PRESETS}
          </Link>
          <Link
            href="/onboarding"
            className="min-h-11 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2 flex-1 sm:flex-initial"
          >
            Run Setup Wizard
          </Link>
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

      {/* Floating Bottom-Right Undo Toast Banner */}
      {undoSnapshot && (
        <div
          role="status"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-3 right-[4.75rem] md:left-auto md:right-8 z-50 min-h-12 flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl bg-inverse-surface text-inverse-on-surface shadow-xl border border-white/10 md:max-w-sm"
        >
          <span className="font-body-sm text-xs sm:text-sm truncate">
            {t.TOAST_REMOVED.replace("{category}", undoSnapshot.category)}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleUndoRemove()}
              className="min-h-9 px-3 py-1 rounded-xl bg-inverse-primary text-on-primary-fixed font-label-xs text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.BTN_UNDO}
            </button>
            <button
              type="button"
              aria-label={t.BTN_DISMISS}
              onClick={() => setUndoSnapshot(null)}
              className="min-w-9 min-h-9 flex items-center justify-center rounded-xl text-inverse-on-surface/80 hover:text-inverse-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${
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

      {/* Mobile Sticky Allocation Mini-Bar */}
      <div
        data-testid="budget-mobile-sticky-bar"
        className="lg:hidden sticky top-2 z-30 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant/60 shadow-sm"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            viewBox="0 0 28 28"
            className={`w-7 h-7 -rotate-90 shrink-0 ${
              totalIncome > 0 && totalBudgeted > totalIncome ? "text-error" : "text-primary"
            }`}
            aria-hidden="true"
          >
            <circle
              cx="14"
              cy="14"
              r={mobileRingRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              className="opacity-20"
            />
            <circle
              cx="14"
              cy="14"
              r={mobileRingRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={mobileRingCircumference}
              strokeDashoffset={mobileRingOffset}
            />
          </svg>
          <div className="min-w-0">
            <p className="font-label-xs text-xs font-bold text-on-surface tabular-nums truncate">
              {allocatedPct}% {t.INCOME_ALLOCATED} · {formatCurrency(totalBudgeted)}
            </p>
            <p className="font-label-xs text-[11px] text-on-surface-variant tabular-nums truncate">
              {t.LABEL_SPENT} {formatCurrency(totalSpent)} · {t.COL_REMAINING}{" "}
              {formatCurrency(totalBudgetRemaining)}
            </p>
          </div>
        </div>
        <span className="font-label-xs text-[11px] font-semibold text-on-surface-variant shrink-0 tabular-nums">
          {budgetedRows.length} cat
        </span>
      </div>

      {/* 2-Column Monarch Layout: Left Draggable Inline-Editable Table + Right Sticky Radial Hub */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Draggable Inline-Editable Budget Table */}
        <div className="order-2 lg:order-1 lg:col-span-8 space-y-3 min-w-0">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h3 className="font-h2 text-h2 text-on-surface">
              {t.CATEGORIES_HEADING}
            </h3>
            {budgetedRows.length > 1 && (
              <span className="font-label-xs text-xs text-on-surface-variant">
                {t.REORDER_HINT}
              </span>
            )}
          </div>

          <SurfaceCard data-testid="budget-table" className="overflow-hidden p-0">
            {budgetedRows.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-on-surface font-label-md text-sm">
                  {t.NO_BUDGETS}
                </p>
                <p className="text-on-surface-variant font-body-sm text-xs">
                  {t.NO_BUDGETS_HINT}
                </p>
              </div>
            ) : (
              <div>
                <div className="hidden md:grid md:grid-cols-[minmax(0,1.7fr)_120px_96px_104px_minmax(110px,0.9fr)_36px] items-center gap-2.5 px-4 py-2.5 bg-surface-container-low/65 border-b border-outline-variant/40 text-on-surface-variant font-label-xs text-[11px] uppercase tracking-wider select-none">
                  <div>{t.COL_CATEGORY}</div>
                  <div className="text-right">{t.COL_BUDGETED}</div>
                  <div className="text-right">{t.COL_ACTUAL}</div>
                  <div className="text-right">{t.COL_REMAINING}</div>
                  <div>{t.COL_PROGRESS}</div>
                  <div aria-hidden="true" />
                </div>

                <div className="flex flex-col">
                  {budgetedRows.map(renderBudgetRow)}
                </div>
              </div>
            )}
          </SurfaceCard>
        </div>

        {/* Right: Sticky Radial Allocation Hub */}
        <aside
          data-testid="budget-center-circle"
          className="order-1 lg:order-2 lg:col-span-4 lg:sticky lg:top-4 self-start min-w-0"
        >
          <IncomeAllocatedCard
            totalAllocated={totalBudgeted}
            totalIncome={totalIncome}
            totalSpent={totalSpent}
            basisSource={incomeBasisSource}
            segments={allocationSegments}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />
        </aside>
      </section>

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
            <div className="p-3 border-t border-outline-variant/40 grid grid-cols-1 md:grid-cols-2 gap-3">
              {unbudgetedRows.map((row) => (
                <BudgetCategoryRow
                  key={row.category}
                  category={row.category}
                  icon={row.icon}
                  color={row.color}
                  spent={spentByLower.get(row.category.toLowerCase()) || 0}
                  limitValue={row.limitValue}
                  description={row.description}
                  isBudgeted={false}
                  layout="card"
                  errorMessage={rowErrors[row.category]}
                  onLimitChange={(value) =>
                    handleDraftChange(row.category, value)
                  }
                  onLimitCommit={(value) =>
                    void handleCommitLimit(row.category, value, {
                      icon: row.icon,
                      color: row.color,
                      description: row.description,
                    })
                  }
                  onColorChange={(hex) =>
                    void handleColorChange(row.category, hex, {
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
