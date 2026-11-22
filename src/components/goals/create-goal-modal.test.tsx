import "@testing-library/jest-dom";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { CreateGoalModal } from "./create-goal-modal";
import { DeleteGoalDialog } from "./delete-goal-dialog";
import { ContributeGoalSheet } from "./contribute-goal-sheet";
import { useUIStore } from "@/store/ui-store";
import { Id } from "@convex/_generated/dataModel";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockCreateGoal = vi.fn().mockResolvedValue("goal_new");
const mockUpdateGoal = vi.fn().mockResolvedValue("goal_1");
const mockDeleteGoal = vi.fn().mockResolvedValue(undefined);
const mockContribute = vi.fn().mockResolvedValue(undefined);
const mockWithdraw = vi.fn().mockResolvedValue(undefined);

let mockGoalData: Record<string, unknown> | null = {
  _id: "goal_1",
  name: "Japan Trip",
  icon: "plane",
  targetAmount: 50000,
  savedAmount: 15000,
  deadline: "2027-05-01",
  isCompleted: false,
};

const mockHistoryData: Array<Record<string, unknown>> = [
  {
    _id: "tx_2",
    title: "Goal Withdrawal: Japan Trip",
    amount: 2000,
    date: "2026-11-20",
    note: "Passport fee",
    kind: "withdrawal",
  },
  {
    _id: "tx_1",
    title: "Goal Deposit: Japan Trip",
    amount: 17000,
    date: "2026-11-01",
    kind: "contribution",
  },
];

vi.mock("convex/react", () => ({
  useQuery: (q: unknown, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(q as never);
    if (name === getFunctionName(api.goals.getGoal)) return mockGoalData;
    if (name === getFunctionName(api.goals.getGoalHistory)) return mockHistoryData;
    if (name === getFunctionName(api.transactions.getTotals)) {
      return { totalIncome: 40000, totalExpenses: 10000, remainingBalance: 30000 };
    }
    return undefined;
  },
  useMutation: (m: unknown) => {
    const name = getFunctionName(m as never);
    if (name === getFunctionName(api.goals.createGoal)) return mockCreateGoal;
    if (name === getFunctionName(api.goals.updateGoal)) return mockUpdateGoal;
    if (name === getFunctionName(api.goals.deleteGoal)) return mockDeleteGoal;
    if (name === getFunctionName(api.goals.contributeToGoal)) return mockContribute;
    if (name === getFunctionName(api.goals.withdrawFromGoal)) return mockWithdraw;
    return vi.fn();
  },
}));

afterEach(() => cleanup());

describe("CreateGoalModal, DeleteGoalDialog, and ContributeGoalSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.getState().clearStore();
    mockGoalData = {
      _id: "goal_1",
      name: "Japan Trip",
      icon: "plane",
      targetAmount: 50000,
      savedAmount: 15000,
      deadline: "2027-05-01",
      isCompleted: false,
    };
  });

  it("renders CreateGoalModal in create mode when open", () => {
    useUIStore.setState({ isCreateGoalModalOpen: true, editingGoalId: null });
    render(<CreateGoalModal />);
    expect(screen.getByText("Create New Goal")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("e.g. Japan Trip 2024")).toBeInTheDocument();
  });

  it("renders CreateGoalModal in edit mode pre-populated with goal values and hides initial deposit", () => {
    useUIStore.setState({
      isCreateGoalModalOpen: true,
      editingGoalId: "goal_1" as Id<"goals">,
    });
    render(<CreateGoalModal />);
    expect(screen.getByText("Edit Savings Goal")).toBeInTheDocument();
    expect(screen.queryByLabelText("Initial Deposit")).not.toBeInTheDocument();
    const nameInput = screen.getByLabelText("Goal Name") as HTMLInputElement;
    expect(nameInput.value).toBe("Japan Trip");
  });

  it("does not render CreateGoalModal content when closed", () => {
    useUIStore.setState({ isCreateGoalModalOpen: false });
    render(<CreateGoalModal />);
    expect(screen.queryByText("Create New Goal")).toBeNull();
  });

  it("DeleteGoalDialog defaults to keeping savings transactions and allows opting into removing them", async () => {
    useUIStore.setState({ deletingGoalId: "goal_1" as Id<"goals"> });
    render(<DeleteGoalDialog />);

    expect(screen.getByText(/Delete "Japan Trip"\?/i)).toBeInTheDocument();
    expect(screen.getByText(/still holds ₱15,000/i)).toBeInTheDocument();

    // Select "Also remove its savings transactions"
    fireEvent.click(screen.getByText(/Also remove its savings transactions/i));
    fireEvent.click(screen.getByRole("button", { name: /^Delete Goal$/i }));

    await waitFor(() => {
      expect(mockDeleteGoal).toHaveBeenCalledWith({
        goalId: "goal_1",
        removeTransactions: true,
      });
    });
  });

  it("ContributeGoalSheet renders contribution history and validates over-withdrawal in withdraw mode", () => {
    useUIStore.setState({
      isContributeGoalPanelOpen: true,
      selectedGoalId: "goal_1" as Id<"goals">,
      contributeGoalMode: "withdraw",
    });
    render(<ContributeGoalSheet />);

    expect(screen.getByText("Withdraw from Goal")).toBeInTheDocument();
    // History items appear
    expect(screen.getByText(/Withdrawal · Passport fee/i)).toBeInTheDocument();
    expect(screen.getByText("Deposit")).toBeInTheDocument();

    // Enter amount exceeding savedAmount (15000)
    const amountInput = screen.getByLabelText("Amount to Withdraw");
    fireEvent.change(amountInput, { target: { value: "20000" } });

    expect(screen.getByText(/Withdrawal cannot exceed saved balance/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: /Withdraw Funds/i });
    expect(submitBtn).toBeDisabled();
  });

  it("does not overwrite dirty user input in edit mode when editingGoal query re-emits a new object reference for the same goal", () => {
    useUIStore.setState({
      isCreateGoalModalOpen: true,
      editingGoalId: "goal_1" as Id<"goals">,
    });
    const { rerender } = render(<CreateGoalModal />);

    const nameInput = screen.getByLabelText("Goal Name") as HTMLInputElement;
    expect(nameInput.value).toBe("Japan Trip");

    // User types a new name
    fireEvent.change(nameInput, { target: { value: "Tokyo Autumn Trip" } });
    expect(nameInput.value).toBe("Tokyo Autumn Trip");

    // Convex query re-emits a fresh object reference for the same goal _id
    mockGoalData = { ...mockGoalData, _id: "goal_1" };
    rerender(<CreateGoalModal />);

    // User's in-progress typing must NOT be wiped out
    expect(nameInput.value).toBe("Tokyo Autumn Trip");
  });

  it("clears withdrawNote and serverError when ContributeGoalSheet is closed", () => {
    useUIStore.setState({
      isContributeGoalPanelOpen: true,
      selectedGoalId: "goal_1" as Id<"goals">,
      contributeGoalMode: "withdraw",
    });
    const { rerender } = render(<ContributeGoalSheet />);

    const noteInput = screen.getByLabelText(/Reason \/ Note/i) as HTMLInputElement;
    fireEvent.change(noteInput, { target: { value: "Emergency expense" } });
    expect(noteInput.value).toBe("Emergency expense");

    // Close the sheet via its Close button (triggers Sheet onOpenChange(false)) and reopen
    fireEvent.click(screen.getByRole("button", { name: /Close/i }));
    useUIStore.getState().setContributeGoalPanelOpen(true);
    rerender(<ContributeGoalSheet />);

    const reopenedNote = screen.getByLabelText(/Reason \/ Note/i) as HTMLInputElement;
    expect(reopenedNote.value).toBe("");
  });
});
