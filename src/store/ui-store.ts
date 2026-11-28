// src/store/ui-store.ts
// Zustand store for ephemeral UI state only.
// Auth state is NOT stored here — it comes from Convex Auth hooks.
// See Standards/state-management.md for the full rules.
import { create } from "zustand";
import { Id } from "@convex/_generated/dataModel";

interface UIState {
  //Modal/panel visibility flags
  isAddTransactionModalOpen: boolean;
  setAddTransactionModalOpen: (val: boolean) => void;
  editingTransaction: {
    _id: Id<"transactions">;
    type: "income" | "expense";
    title: string;
    amount: number;
    category: string;
    paymentMethod: string;
    date: string;
    note?: string;
  } | null;
  setEditingTransaction: (
    tx: {
      _id: Id<"transactions">;
      type: "income" | "expense";
      title: string;
      amount: number;
      category: string;
      paymentMethod: string;
      date: string;
      note?: string;
    } | null
  ) => void;
  isCreateGoalModalOpen: boolean;
  setCreateGoalModalOpen: (val: boolean) => void;
  isContributeGoalPanelOpen: boolean;
  setContributeGoalPanelOpen: (val: boolean) => void;
  contributeGoalMode: "contribute" | "withdraw";
  setContributeGoalMode: (mode: "contribute" | "withdraw") => void;
  selectedGoalId: Id<"goals"> | null;
  setSelectedGoalId: (id: Id<"goals"> | null) => void;
  editingGoalId: Id<"goals"> | null;
  setEditingGoalId: (id: Id<"goals"> | null) => void;
  deletingGoalId: Id<"goals"> | null;
  setDeletingGoalId: (id: Id<"goals"> | null) => void;
  isSidebarCollapsed: boolean;
  setSidebarCollapsed: (val: boolean) => void;
  toggleSidebarCollapsed: () => void;
  backgroundImportTask: {
    status: "importing" | "done" | "error";
    completed: number;
    total: number;
    errorMessage?: string;
  } | null;
  setBackgroundImportTask: (
    task: {
      status: "importing" | "done" | "error";
      completed: number;
      total: number;
      errorMessage?: string;
    } | null
  ) => void;
  // Resets all UI state — called by SessionWatcher on session expiry
  clearStore: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  isAddTransactionModalOpen: false,
  setAddTransactionModalOpen: (val) => set({ isAddTransactionModalOpen: val }),
  editingTransaction: null,
  setEditingTransaction: (tx) => set({ editingTransaction: tx }),
  isCreateGoalModalOpen: false,
  setCreateGoalModalOpen: (val) => set({ isCreateGoalModalOpen: val }),
  isContributeGoalPanelOpen: false,
  setContributeGoalPanelOpen: (val) => set({ isContributeGoalPanelOpen: val }),
  contributeGoalMode: "contribute",
  setContributeGoalMode: (mode) => set({ contributeGoalMode: mode }),
  selectedGoalId: null,
  setSelectedGoalId: (id) => set({ selectedGoalId: id }),
  editingGoalId: null,
  setEditingGoalId: (id) => set({ editingGoalId: id }),
  deletingGoalId: null,
  setDeletingGoalId: (id) => set({ deletingGoalId: id }),
  isSidebarCollapsed: false,
  setSidebarCollapsed: (val) => set({ isSidebarCollapsed: val }),
  toggleSidebarCollapsed: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  backgroundImportTask: null,
  setBackgroundImportTask: (task) => set({ backgroundImportTask: task }),
  clearStore: () =>
    set({
      isAddTransactionModalOpen: false,
      editingTransaction: null,
      isCreateGoalModalOpen: false,
      isContributeGoalPanelOpen: false,
      contributeGoalMode: "contribute",
      selectedGoalId: null,
      editingGoalId: null,
      deletingGoalId: null,
      isSidebarCollapsed: false,
      backgroundImportTask: null,
    }),
}));
