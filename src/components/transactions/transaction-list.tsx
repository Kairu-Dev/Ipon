"use client";

import { useState, useMemo, useCallback } from "react";
import { usePaginatedQuery, useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Doc, Id } from "@convex/_generated/dataModel";
import { EmptyTransactionState } from "./empty-transaction-state";
import { TransactionRow } from "./transaction-row";
import { groupByDate } from "@/lib/finance";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/constants/transactions";
import { useUIStore } from "@/store/ui-store";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Search, SlidersHorizontal, RotateCcw, X, Trash2 } from "lucide-react";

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

  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const setEditingTransaction = useUIStore((s) => s.setEditingTransaction);

  const userCategories = useQuery(api.categories.list, { includeArchived: true });
  const userPaymentMethods = useQuery(api.paymentMethods.list, { includeArchived: true });
  const deleteTransaction = useMutation(api.transactions.deleteTransaction);
  const bulkDeleteTransactions = useMutation(api.transactions.bulkDeleteTransactions);
  const addTransaction = useMutation(api.transactions.addTransaction);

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
    { initialNumItems: 10 }
  );

  const groupedTransactions = groupByDate(results);

  const selectableTransactions = useMemo(
    () => results.filter((tx) => !tx.goalId),
    [results]
  );

  const validSelectedIds = useMemo(() => {
    const visibleSet = new Set(selectableTransactions.map((tx) => tx._id));
    return Array.from(selectedIds).filter((id) => visibleSet.has(id));
  }, [selectableTransactions, selectedIds]);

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
    <div className="flex flex-col gap-6">
      {/* Undo / Error Banner */}
      {undoSnapshots && undoSnapshots.length > 0 && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-inverse-surface text-inverse-on-surface shadow-md"
        >
          <span className="font-body-sm">
            {undoSnapshots.length === 1
              ? t.TOAST_DELETED_TX.replace("{title}", undoSnapshots[0].title)
              : t.TOAST_BULK_DELETED_TX.replace(
                  "{count}",
                  String(undoSnapshots.length)
                )}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleUndoDelete()}
              className="min-h-11 px-3 py-1.5 rounded-lg bg-inverse-primary text-on-primary-fixed font-label-xs flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.BTN_UNDO}
            </button>
            <button
              type="button"
              aria-label={t.BTN_DISMISS}
              onClick={() => setUndoSnapshots(null)}
              className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-inverse-on-surface/80 hover:text-inverse-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-error-container/40 border border-error text-error"
        >
          <span className="font-body-sm">{actionError}</span>
          <button
            type="button"
            aria-label={t.BTN_DISMISS}
            onClick={() => setActionError(null)}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Search + Type + Filters Toggle Bar */}
      <div className="flex flex-col gap-4 bg-surface-container-lowest p-4 rounded-xl border border-outline-variant shadow-[0_2px_4px_-2px_rgb(0,0,0,0.05)]">
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
          {/* Type toggle: All / Income / Expense */}
          <div className="flex items-center gap-1.5">
            {(["all", "income", "expense"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setTypeFilter(type);
                  setCategoryFilter("All Categories");
                }}
                className={`min-h-11 px-3.5 py-2 rounded-lg font-label-md text-label-md transition-colors ${
                  typeFilter === type
                    ? "bg-surface-container-high text-on-surface"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {type === "all" ? "All" : type === "income" ? "Income" : "Expense"}
              </button>
            ))}
          </div>

          {/* Search input + Filters toggle */}
          <div className="flex items-center gap-2 flex-1 sm:max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.SEARCH_PLACEHOLDER}
                aria-label={t.SEARCH_PLACEHOLDER}
                className="w-full min-h-11 pl-10 pr-3 py-2 bg-surface border border-outline-variant rounded-lg font-body-sm text-on-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              aria-expanded={isFiltersOpen}
              className={`min-h-11 px-3.5 py-2 rounded-lg border font-label-md flex items-center gap-1.5 transition-colors ${
                isFiltersOpen || activeFilterCount > 0
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                {t.BTN_FILTERS_TOGGLE}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Advanced Filters Bar (toggled by the Filters button on both desktop and mobile) */}
        {isFiltersOpen && (
          <div className="space-y-3 pt-3 border-t border-outline-variant/40">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Category dropdown */}
              <div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-11 bg-surface border border-outline-variant text-on-surface font-body-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                  aria-label="Category filter"
                >
                  <option value="All Categories">All Categories</option>
                  {displayedCategories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.value}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Method dropdown */}
              <div>
                <select
                  value={paymentMethodFilter}
                  onChange={(e) => setPaymentMethodFilter(e.target.value)}
                  className="w-full min-h-11 bg-surface border border-outline-variant text-on-surface font-body-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                  aria-label="Payment method filter"
                >
                  <option value="All Wallets">{t.ALL_PAYMENT_METHODS}</option>
                  {displayedWallets.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              {/* Start Date */}
              <div>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  aria-label={t.LABEL_START_DATE}
                  className="w-full min-h-11 bg-surface border border-outline-variant text-on-surface font-body-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                />
              </div>

              {/* End Date */}
              <div>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  aria-label={t.LABEL_END_DATE}
                  className="w-full min-h-11 bg-surface border border-outline-variant text-on-surface font-body-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                />
              </div>

              {/* Sort dropdown */}
              <div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label={t.LABEL_SORT_BY}
                  className="w-full min-h-11 bg-surface border border-outline-variant text-on-surface font-body-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                >
                  <option value="date_desc">{t.SORT_DATE_DESC}</option>
                  <option value="date_asc">{t.SORT_DATE_ASC}</option>
                  <option value="amount_desc">{t.SORT_AMOUNT_DESC}</option>
                  <option value="amount_asc">{t.SORT_AMOUNT_ASC}</option>
                </select>
              </div>
            </div>

            {hasActiveAdvancedFilters && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-11 px-3 py-1.5 rounded-lg font-label-xs text-xs text-primary hover:bg-primary/10 transition-colors"
                >
                  {t.BTN_CLEAR_FILTERS}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bulk Selection & Bulk Delete Action Bar */}
      {selectableTransactions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60">
          <div className="flex items-center gap-3">
            <label className="min-h-11 flex items-center gap-2.5 cursor-pointer font-label-xs text-on-surface">
              <input
                type="checkbox"
                checked={
                  selectableTransactions.length > 0 &&
                  validSelectedIds.length === selectableTransactions.length
                }
                onChange={handleSelectAllVisible}
                aria-label={t.BTN_SELECT_ALL_TX.replace(
                  "{count}",
                  String(selectableTransactions.length)
                )}
                className="w-5 h-5 accent-primary rounded cursor-pointer"
              />
              <span>
                {validSelectedIds.length > 0
                  ? t.LabelSelectedCount.replace(
                      "{count}",
                      String(validSelectedIds.length)
                    )
                  : t.BTN_SELECT_ALL_TX.replace(
                      "{count}",
                      String(selectableTransactions.length)
                    )}
              </span>
            </label>

            {validSelectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="min-h-11 px-3 py-1.5 rounded-lg font-label-xs text-xs text-on-surface-variant hover:bg-surface-container transition-colors"
              >
                {t.BTN_CLEAR_SELECTION_TX}
              </button>
            )}
          </div>

          {validSelectedIds.length > 0 && (
            <button
              type="button"
              disabled={isBulkDeleting}
              onClick={() => void handleBulkDelete()}
              className="min-h-11 px-4 py-2 rounded-xl bg-error text-on-error font-label-xs text-xs flex items-center gap-1.5 shadow-xs hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {t.BTN_BULK_DELETE_TX.replace(
                  "{count}",
                  String(validSelectedIds.length)
                )}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Transaction list content */}
      {status === "LoadingFirstPage" ? (
        <div className="p-8 text-center text-secondary">Loading...</div>
      ) : results.length === 0 ? (
        <EmptyTransactionState />
      ) : (
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05)] overflow-hidden">
          {groupedTransactions.map((group) => (
            <div key={group.date} className="border-b border-surface-container last:border-0">
              <div className="bg-surface-container-low px-6 py-2 border-b border-surface-container">
                <span className="font-label-md text-label-md text-on-surface-variant">
                  {group.dateLabel}
                </span>
              </div>
              <div className="flex flex-col">
                {group.transactions.map((tx) => (
                  <TransactionRow
                    key={tx._id}
                    transaction={tx}
                    customIcon={customIconMap.get(tx.category)}
                    selected={selectedIds.has(tx._id)}
                    onToggleSelect={handleToggleSelect}
                    onEdit={handleEdit}
                    onDelete={(item) => void handleDelete(item)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {status === "CanLoadMore" && (
        <div className="flex justify-center mt-4">
          <button
            type="button"
            onClick={() => loadMore(10)}
            className="min-h-11 border border-primary text-primary font-label-md text-label-md px-6 py-3 rounded-lg hover:bg-primary-container hover:text-on-primary-container hover:border-transparent transition-all active:scale-95 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            Load more transactions
          </button>
        </div>
      )}
    </div>
  );
}
