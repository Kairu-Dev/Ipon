"use client";

import { useUIStore } from "@/store/ui-store";
import { CreateGoalModal, GoalGrid, ContributeGoalSheet, DeleteGoalDialog } from "@/components/goals";

export default function SavingsGoalsPage() {
  const setCreateGoalModalOpen = useUIStore((s) => s.setCreateGoalModalOpen);
  const setEditingGoalId = useUIStore((s) => s.setEditingGoalId);

  return (
    <>
      {/* Page Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="font-h1 text-h1 text-on-surface">Savings Goals</h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">Track and manage your targets.</p>
        </div>
        <button 
          onClick={() => {
            setEditingGoalId(null);
            setCreateGoalModalOpen(true);
          }}
          className="min-h-11 bg-primary text-on-primary font-label-md text-label-md font-bold px-5 py-2.5 rounded-xl hover:bg-primary-container transition-colors flex items-center gap-2 shadow-sm"
        >
          New Goal 
          <span className="material-symbols-outlined text-sm" aria-hidden="true">add</span>
        </button>
      </div>

      <GoalGrid />

      <CreateGoalModal />
      <ContributeGoalSheet />
      <DeleteGoalDialog />
    </>
  );
}
