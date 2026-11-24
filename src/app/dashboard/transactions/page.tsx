"use client";

import { useUIStore } from "@/store/ui-store";
import { TransactionList } from "@/components/transactions";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function TransactionsPage() {
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const setEditingTransaction = useUIStore((s) => s.setEditingTransaction);

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Notion-style Page Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-h1 text-2xl sm:text-h1 text-on-surface tracking-tight">
            Transactions
          </h1>
          <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant mt-0.5">
            Manage and track your income and expenses.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingTransaction(null);
            setAddTransactionModalOpen(true);
          }}
          className="min-h-10 px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-xs sm:text-sm flex items-center gap-1.5 hover:bg-primary-container transition-colors shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          <span>Log Transaction</span>
        </Button>
      </div>

      {/* Notion-style database view with inline property pills & infinite scroll */}
      <TransactionList />
    </div>
  );
}
