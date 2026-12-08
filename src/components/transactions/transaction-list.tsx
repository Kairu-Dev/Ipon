"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { usePaginatedQuery, useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Doc, Id } from "@convex/_generated/dataModel";
import { EmptyTransactionState } from "./empty-transaction-state";
import { TransactionRow, type InlineTransactionPatch } from "./transaction-row";
import { groupByDate } from "@/lib/finance";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/constants/transactions";
import { useUIStore } from "@/store/ui-store";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { SurfaceCard } from "@/components/ui/surface-card";
import { cn } from "@/lib/utils";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  X,
  Trash2,
  ArrowUpDown,
  Tag,
  Wallet,
  Calendar,
  Loader2,
} from "lucide-react";

const FALLBACK_ALL_CATEGORIES = Array.from(
  new Map([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((c) => [c.value, c])).values()
);

type SortOption = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

interface DeletedTransactionSnapshot {
  type: "income" | "expense";
  title: string;
  amount: number;
  category: string;
  paymentMethod: string;
  date: string;
  note?: string;
}

export function TransactionList() {
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All Categories");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>("All Wallets");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(true);

  const [selectedIds, setSelectedIds] = useState<Set<Id<"transactions">>>(new Set());
  const [undoSnapshots, setUndoSnapshots] = useState<DeletedTransactionSnapshot[] | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);

  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const setEditingTransaction = useUIStore((s) => s.setEditingTransaction);

  const userCategories = useQuery(api.categories.list, { includeArchived: true });
  const userPaymentMethods = useQuery(api.paymentMethods.list, { includeArchived: true });
  const deleteTransaction = useMutation(api.transactions.deleteTransaction);
  const bulkDeleteTransactions = useMutation(api.transactions.bulkDeleteTransactions);
  const addTransaction = useMutation(api.transactions.addTransaction);
  const updateTransaction = useMutation(api.transactions.updateTransaction);

  const customIconMap = useMemo(() => {
    return new Map(userCategories?.map((c) => [c.value, c.icon]) ?? []);
  }, [userCategories]);

  const queryArgs: {
    type?: "income" | "expense";
    category?: string;
    paymentMethod?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: SortOption;
  } = {};
  if (typeFilter !== "all") queryArgs.type = typeFilter;
  if (categoryFilter !== "All Categories") queryArgs.category = categoryFilter;
  if (paymentMethodFilter !== "All Wallets") queryArgs.paymentMethod = paymentMethodFilter;
  if (searchQuery.trim()) queryArgs.search = searchQuery.trim();
  if (startDate) queryArgs.startDate = startDate;
  if (endDate) queryArgs.endDate = endDate;
  if (sortBy !== "date_desc") queryArgs.sortBy = sortBy;

  const { results, status, loadMore } = usePaginatedQuery(
    api.transactions.getTransactions,
    queryArgs,
    { initialNumItems: 15 }
  );

  // Automatic scroll-to-load-more via IntersectionObserver
  useEffect(() => {
    if (status !== "CanLoadMore") return;
    const node = loadMoreSentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore(15);
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [status, loadMore]);

  const groupedTransactions = groupByDate(results);

  const selectableTransactions = useMemo(
    () => results.filter((tx) => !tx.goalId),
    [results]
  );

  const validSelectedIds = useMemo(() => {
    const visibleSet = new Set(selectableTransactions.map((tx) => tx._id));
    return Array.from(selectedIds).filter((id) => visibleSet.has(id));
  }, [selectableTransactions, selectedIds]);

  const allSelected =
    selectableTransactions.length > 0 &&
    validSelectedIds.length === selectableTransactions.length;
  const someSelected =
    validSelectedIds.length > 0 &&
    validSelectedIds.length < selectableTransactions.length;

  const displayedCategories = useMemo(() => {
    if (userCategories && userCategories.length > 0) {
      const filtered =
        typeFilter === "all"
          ? userCategories
          : userCategories.filter((c) => c.type === typeFilter);
      return Array.from(new Map(filtered.map((c) => [c.value, c])).values());
    }
    return typeFilter === "income"
      ? INCOME_CATEGORIES
      : typeFilter === "expense"
        ? EXPENSE_CATEGORIES
        : FALLBACK_ALL_CATEGORIES;
  }, [userCategories, typeFilter]);

  const displayedWallets = useMemo(() => {
    if (userPaymentMethods && userPaymentMethods.length > 0) {
      return Array.from(new Set(userPaymentMethods.map((m) => m.name)));
    }
    return [...PAYMENT_METHODS];
  }, [userPaymentMethods]);

  const categoryOptionsByType = useMemo(() => {
    const expenseList =
      userCategories && userCategories.length > 0
        ? userCategories.filter((c) => c.type === "expense").map((c) => c.value)
        : EXPENSE_CATEGORIES.map((c) => c.value);
    const incomeList =
      userCategories && userCategories.length > 0
        ? userCategories.filter((c) => c.type === "income").map((c) => c.value)
        : INCOME_CATEGORIES.map((c) => c.value);

    return {
      expense: Array.from(new Set(expenseList.length > 0 ? expenseList : EXPENSE_CATEGORIES.map((c) => c.value))),
      income: Array.from(new Set(incomeList.length > 0 ? incomeList : INCOME_CATEGORIES.map((c) => c.value))),
    };
  }, [userCategories]);

  const handleInlineUpdate = useCallback(
    async (tx: Doc<"transactions">, patch: InlineTransactionPatch) => {
      setActionError(null);
      await updateTransaction({
        id: tx._id,
        type: tx.type,
        title: patch.title ?? tx.title,
        amount: patch.amount ?? tx.amount,
        category: patch.category ?? tx.category,
        paymentMethod: patch.paymentMethod ?? tx.paymentMethod,
        date: tx.date,
        note: tx.note,
      });
    },
    [updateTransaction]
  );

  const handleToggleSelect = useCallback((tx: Doc<"transactions">) => {
    if (tx.goalId) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tx._id)) {
        next.delete(tx._id);
      } else {
        next.add(tx._id);
      }
      return next;
    });
  }, []);

  const handleSelectAllVisible = useCallback(() => {
    if (validSelectedIds.length === selectableTransactions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableTransactions.map((tx) => tx._id)));
    }
  }, [selectableTransactions, validSelectedIds.length]);

  const handleClearFilters = useCallback(() => {
    setTypeFilter("all");
    setCategoryFilter("All Categories");
    setPaymentMethodFilter("All Wallets");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
    setSortBy("date_desc");
  }, []);

  const handleEdit = useCallback(
    (tx: Doc<"transactions">) => {
      setEditingTransaction({
        _id: tx._id,
        type: tx.type,
        title: tx.title,
        amount: tx.amount,
        category: tx.category,
        paymentMethod: tx.paymentMethod,
        date: tx.date,
        note: tx.note,
      });
      setAddTransactionModalOpen(true);
    },
    [setAddTransactionModalOpen, setEditingTransaction]
  );

  const handleDelete = useCallback(
    async (tx: Doc<"transactions">) => {
      setActionError(null);
      try {
        await deleteTransaction({ id: tx._id });
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(tx._id);
          return next;
        });
        setUndoSnapshots([
          {
            type: tx.type,
            title: tx.title,
            amount: tx.amount,
            category: tx.category,
            paymentMethod: tx.paymentMethod,
            date: tx.date,
            note: tx.note,
          },
        ]);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to delete transaction."
        );
      }
    },
    [deleteTransaction]
  );

  const handleBulkDelete = useCallback(async () => {
    if (validSelectedIds.length === 0) return;
    setActionError(null);
    setIsBulkDeleting(true);
    try {
      const targetTxs = selectableTransactions.filter((tx) =>
        selectedIds.has(tx._id)
      );
      const res = await bulkDeleteTransactions({ ids: validSelectedIds });
      const snapshots =
        res?.deletedSnapshots && res.deletedSnapshots.length > 0
          ? res.deletedSnapshots
          : targetTxs.map((tx) => ({
              type: tx.type,
              title: tx.title,
              amount: tx.amount,
              category: tx.category,
              paymentMethod: tx.paymentMethod,
              date: tx.date,
              note: tx.note,
            }));
      setSelectedIds(new Set());
      setUndoSnapshots(snapshots);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete transactions."
      );
    } finally {
      setIsBulkDeleting(false);
    }
  }, [bulkDeleteTransactions, selectableTransactions, selectedIds, validSelectedIds]);

  const handleUndoDelete = useCallback(async () => {
    if (!undoSnapshots || undoSnapshots.length === 0) return;
    const snaps = undoSnapshots;
    setUndoSnapshots(null);
    setActionError(null);
    try {
      for (const snap of snaps) {
        await addTransaction({
          type: snap.type,
          title: snap.title,
          amount: snap.amount,
          category: snap.category,
          paymentMethod: snap.paymentMethod,
          date: snap.date,
          note: snap.note,
        });
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to restore transaction."
      );
    }
  }, [addTransaction, undoSnapshots]);

  const hasActiveAdvancedFilters =
    typeFilter !== "all" ||
    Boolean(searchQuery.trim()) ||
    categoryFilter !== "All Categories" ||
    paymentMethodFilter !== "All Wallets" ||
    Boolean(startDate) ||
    Boolean(endDate) ||
    sortBy !== "date_desc";

  const activeFilterCount = [
    categoryFilter !== "All Categories",
    paymentMethodFilter !== "All Wallets",
    Boolean(startDate),
    Boolean(endDate),
    sortBy !== "date_desc",
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-3 relative">
      {/* Floating Bottom-Right Undo / Error Snackbar (Zero layout shift at top, clears mobile Quick-Add FAB) */}
      {undoSnapshots && undoSnapshots.length > 0 && (
        <div
          role="status"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-3 right-[4.75rem] md:left-auto md:right-8 z-50 min-h-12 flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl bg-inverse-surface text-inverse-on-surface shadow-xl border border-white/10 md:max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-150"
        >
          <span className="font-body-sm text-xs sm:text-sm truncate">
            {undoSnapshots.length === 1
              ? t.TOAST_DELETED_TX.replace("{title}", undoSnapshots[0].title)
              : t.TOAST_BULK_DELETED_TX.replace(
                  "{count}",
                  String(undoSnapshots.length)
                )}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => void handleUndoDelete()}
              className="min-h-8 h-8 px-3 rounded-lg bg-inverse-primary text-on-primary-fixed font-label-xs text-xs hover:bg-inverse-primary/90"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.BTN_UNDO}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.BTN_DISMISS}
              onClick={() => setUndoSnapshots(null)}
              className="text-inverse-on-surface/80 hover:text-inverse-on-surface hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-3 right-[4.75rem] md:left-auto md:right-8 z-50 min-h-12 flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl bg-error-container border border-error text-on-error-container shadow-xl md:max-w-sm"
        >
          <span className="font-body-sm text-xs sm:text-sm">{actionError}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t.BTN_DISMISS}
            onClick={() => setActionError(null)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Notion-Style Database View Container */}
      <SurfaceCard padding="none" radius="xl" className="shadow-2xs overflow-hidden">
        {/* Top Database View Bar: View Tabs (All | Income | Expense) + Search + Filter Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5 border-b border-outline-variant/40 bg-surface-container-lowest">
          {/* Notion View Tabs */}
          <div className="flex items-center gap-1" role="tablist" aria-label="Transaction view tabs">
            {(["all", "income", "expense"] as const).map((type) => {
              const isActive = typeFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setTypeFilter(type);
                    setCategoryFilter("All Categories");
                  }}
                  className={cn(
                    "min-h-9 px-3 py-1.5 rounded-md font-label-md text-xs transition-all flex items-center gap-1.5",
                    isActive
                      ? "bg-surface-container text-on-surface font-semibold shadow-2xs"
                      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  )}
                >
                  <span>
                    {type === "all" ? "All" : type === "income" ? "Income" : "Expense"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Toolbar: Search + Filters Button */}
          <div className="flex items-center gap-2 flex-1 sm:max-w-sm justify-end">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-on-surface-variant/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.SEARCH_PLACEHOLDER}
                aria-label={t.SEARCH_PLACEHOLDER}
                className="min-h-9 h-9 pl-8 pr-3 bg-surface-container-low/60 border-outline-variant/50 rounded-md font-body-sm text-xs text-on-surface focus-visible:ring-primary/20 focus-visible:border-primary"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              aria-expanded={isFiltersOpen}
              className={cn(
                "min-h-9 h-9 px-3 rounded-md font-label-xs text-xs flex items-center gap-1.5 border transition-colors",
                isFiltersOpen || activeFilterCount > 0
                  ? "bg-primary/10 text-primary border-primary/35 hover:bg-primary/15 hover:text-primary"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.BTN_FILTERS_TOGGLE}</span>
              {activeFilterCount > 0 && (
                <Badge
                  variant="default"
                  className="h-4 min-w-4 px-1 rounded-full text-[10px] bg-primary text-on-primary"
                >
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          </div>
        </div>

        {/* Cohesive Notion Property Filter Pill Strip */}
        {isFiltersOpen && (
          <div className="flex flex-wrap items-center gap-2 px-3 sm:px-4 py-2.5 bg-surface-container-low/45 border-b border-outline-variant/35">
            {/* Category Pill Filter */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md border text-xs transition-colors flex-1 sm:flex-initial min-w-[138px] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary",
                categoryFilter !== "All Categories"
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:border-outline-variant"
              )}
            >
              <Tag className="w-3 h-3 shrink-0 opacity-70" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Category filter"
                className="w-full bg-transparent font-label-xs text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer pr-1 text-current"
              >
                <option value="All Categories">All Categories</option>
                {displayedCategories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.value}
                  </option>
                ))}
              </select>
            </div>

            {/* Wallet Pill Filter */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md border text-xs transition-colors flex-1 sm:flex-initial min-w-[130px] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary",
                paymentMethodFilter !== "All Wallets"
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:border-outline-variant"
              )}
            >
              <Wallet className="w-3 h-3 shrink-0 opacity-70" />
              <select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value)}
                aria-label="Payment method filter"
                className="w-full bg-transparent font-label-xs text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer pr-1 text-current"
              >
                <option value="All Wallets">{t.ALL_PAYMENT_METHODS}</option>
                {displayedWallets.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {/* From Date Pill */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md border text-xs transition-colors flex-1 sm:flex-initial min-w-[148px] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary",
                startDate
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant"
              )}
            >
              <Calendar className="w-3 h-3 shrink-0 opacity-70" />
              <span className="text-[11px] opacity-75 shrink-0">{t.LABEL_START_DATE}:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label={t.LABEL_START_DATE}
                className="w-full min-w-0 bg-transparent font-label-xs text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer text-current"
              />
            </div>

            {/* To Date Pill */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md border text-xs transition-colors flex-1 sm:flex-initial min-w-[148px] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary",
                endDate
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant"
              )}
            >
              <Calendar className="w-3 h-3 shrink-0 opacity-70" />
              <span className="text-[11px] opacity-75 shrink-0">{t.LABEL_END_DATE}:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label={t.LABEL_END_DATE}
                className="w-full min-w-0 bg-transparent font-label-xs text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer text-current"
              />
            </div>

            {/* Sort Pill */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md border text-xs transition-colors flex-1 sm:flex-initial min-w-[140px] focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary",
                sortBy !== "date_desc"
                  ? "bg-primary/10 border-primary/30 text-primary font-medium"
                  : "bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant"
              )}
            >
              <ArrowUpDown className="w-3 h-3 shrink-0 opacity-70" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={t.LABEL_SORT_BY}
                className="w-full bg-transparent font-label-xs text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer pr-1 text-current"
              >
                <option value="date_desc">{t.SORT_DATE_DESC}</option>
                <option value="date_asc">{t.SORT_DATE_ASC}</option>
                <option value="amount_desc">{t.SORT_AMOUNT_DESC}</option>
                <option value="amount_asc">{t.SORT_AMOUNT_ASC}</option>
              </select>
            </div>

            {hasActiveAdvancedFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="min-h-9 sm:min-h-8 h-9 sm:h-8 px-2.5 rounded-md font-label-xs text-xs text-on-surface-variant hover:text-primary ml-auto"
              >
                <X className="w-3 h-3 mr-1" />
                {t.BTN_CLEAR_FILTERS}
              </Button>
            )}
          </div>
        )}

        {/* Database Table Header & Rows */}
        {status === "LoadingFirstPage" ? (
          <div className="p-10 text-center text-secondary flex items-center justify-center gap-2 font-body-sm text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>Loading...</span>
          </div>
        ) : results.length === 0 ? (
          <div className="p-6">
            <EmptyTransactionState />
          </div>
        ) : (
          <div>
            {/* Notion Database Column Header Row (Integrated Master Select-All Checkbox + Column Titles + Inline Bulk Action Pill) */}
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(120px,0.7fr)_88px] items-center gap-2 md:gap-3 px-3 sm:px-4 py-2 bg-surface-container-low/65 border-b border-outline-variant/40 text-on-surface-variant font-label-xs text-[11px] uppercase tracking-wider select-none">
              <div className="flex flex-wrap items-center justify-between md:justify-start gap-2 min-w-0">
                <div className="flex items-center gap-2">
                  {selectableTransactions.length > 0 && (
                    <label className="w-9 h-9 md:h-7 flex items-center justify-center cursor-pointer rounded-md hover:bg-surface-container/80 shrink-0">
                      <Checkbox
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={handleSelectAllVisible}
                        aria-label={t.BTN_SELECT_ALL_TX.replace(
                          "{count}",
                          String(selectableTransactions.length)
                        )}
                      />
                    </label>
                  )}
                  <span className="truncate">
                    {validSelectedIds.length > 0
                      ? t.LabelSelectedCount.replace(
                          "{count}",
                          String(validSelectedIds.length)
                        )
                      : t.COL_TRANSACTION}
                  </span>
                </div>

                {/* Inline contextual bulk-action toolbar inside header when rows are checked */}
                {validSelectedIds.length > 0 && (
                  <div className="flex items-center gap-1.5 normal-case tracking-normal ml-auto md:ml-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setSelectedIds(new Set())}
                      className="min-h-8 md:min-h-7 h-8 md:h-7 px-2 text-xs text-on-surface-variant hover:text-on-surface"
                    >
                      {t.BTN_CLEAR_SELECTION_TX}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={isBulkDeleting}
                      onClick={() => void handleBulkDelete()}
                      className="min-h-8 md:min-h-7 h-8 md:h-7 px-2.5 rounded-md bg-error text-on-error hover:bg-error/90 font-label-xs text-xs flex items-center gap-1 shadow-2xs"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>
                        {t.BTN_BULK_DELETE_TX.replace(
                          "{count}",
                          String(validSelectedIds.length)
                        )}
                      </span>
                    </Button>
                  </div>
                )}
              </div>

              <div className="hidden md:block">{t.COL_CATEGORY}</div>
              <div className="hidden md:block">{t.COL_WALLET}</div>
              <div className="hidden md:block text-right">{t.COL_AMOUNT}</div>
              <div className="hidden md:block text-right pr-1" aria-hidden="true" />
            </div>

            {/* Grouped Rows */}
            {groupedTransactions.map((group) => (
              <div key={group.date} className="border-b border-outline-variant/30 last:border-b-0">
                <div className="px-4 py-1.5 bg-surface-container-low/35 border-b border-outline-variant/25 flex items-center justify-between">
                  <span className="font-label-xs text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                    {group.dateLabel}
                  </span>
                  <span className="font-label-xs text-[11px] text-on-surface-variant/70">
                    {group.transactions.length}{" "}
                    {group.transactions.length === 1 ? "entry" : "entries"}
                  </span>
                </div>
                <div className="flex flex-col">
                  {group.transactions.map((tx) => (
                    <TransactionRow
                      key={tx._id}
                      transaction={tx}
                      customIcon={customIconMap.get(tx.category)}
                      selected={selectedIds.has(tx._id)}
                      categoryOptions={categoryOptionsByType[tx.type]}
                      walletOptions={displayedWallets}
                      onToggleSelect={handleToggleSelect}
                      onInlineUpdate={handleInlineUpdate}
                      onEdit={handleEdit}
                      onDelete={(item) => void handleDelete(item)}
                    />
                  ))}
                </div>
              </div>
            ))}

            {/* Scroll-to-Load-More Sentinel & Loading Indicator */}
            {(status === "CanLoadMore" || status === "LoadingMore") && (
              <div
                ref={loadMoreSentinelRef}
                data-testid="infinite-scroll-sentinel"
                className="py-3.5 px-4 border-t border-outline-variant/25 bg-surface-container-low/20 flex items-center justify-center gap-2 text-xs text-on-surface-variant"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span className="font-label-xs">{t.SCROLL_LOADING_MORE}</span>
              </div>
            )}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
