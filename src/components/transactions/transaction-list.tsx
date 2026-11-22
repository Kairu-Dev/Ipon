"use client";

import { useState, useMemo } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { EmptyTransactionState } from "./empty-transaction-state";
import { TransactionRow } from "./transaction-row";
import { groupByDate } from "@/lib/finance";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/transactions";

/** All unique categories merged for the fallback "All" type filter. */
const FALLBACK_ALL_CATEGORIES = Array.from(
  new Map([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((c) => [c.value, c])).values()
);

/**
 * Main transaction history list with type/category filters and pagination.
 */
export function TransactionList() {
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All Categories");

  // Fetch all user categories (including archived so historical transactions keep their icon)
  const userCategories = useQuery(api.categories.list, { includeArchived: true });

  // Mapping of category name -> icon for quick lookup in rows across all months
  const customIconMap = useMemo(() => {
    return new Map(userCategories?.map((c) => [c.value, c.icon]) ?? []);
  }, [userCategories]);

  const queryArgs: {
    type?: "income" | "expense";
    category?: string;
  } = {};
  if (typeFilter !== "all") queryArgs.type = typeFilter;
  if (categoryFilter !== "All Categories") queryArgs.category = categoryFilter;

  const { results, status, loadMore } = usePaginatedQuery(
    api.transactions.getTransactions,
    queryArgs,
    { initialNumItems: 10 },
  );

  const groupedTransactions = groupByDate(results);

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

  return (
    <div className="flex flex-col gap-6">
      {/* Filters bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface-container-lowest p-4 rounded-xl border border-outline-variant shadow-[0_2px_4px_-2px_rgb(0,0,0,0.05)]">
        {/* Type toggle: All / Income / Expense */}
        <div className="flex items-center gap-2">
          {(["all", "income", "expense"] as const).map((type) => (
            <button
              key={type}
              onClick={() => {
                setTypeFilter(type);
                setCategoryFilter("All Categories");
              }}
              className={`min-h-11 px-4 py-2 rounded-lg font-label-md text-label-md transition-colors ${
                typeFilter === type
                  ? "bg-surface-container-high text-on-surface"
                  : "text-on-surface-variant hover:bg-surface-container"
              }`}
            >
              {type === "all" ? "All" : type === "income" ? "Income" : "Expense"}
            </button>
          ))}
        </div>

        {/* Category dropdown */}
        <div className="relative">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-11 appearance-none bg-surface border border-outline-variant text-on-surface font-body-sm text-body-sm rounded-lg pl-4 pr-10 py-2 focus:ring-2 focus:ring-primary focus:border-primary outline-none cursor-pointer"
            aria-label="Category filter"
          >
            <option value="All Categories">All Categories</option>
            {displayedCategories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value}
              </option>
            ))}
          </select>
          <span
            className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
            aria-hidden="true"
          >
            expand_more
          </span>
        </div>
      </div>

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
