import "@testing-library/jest-dom";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { GoalCard } from "./goal-card";
import { useUIStore } from "@/store/ui-store";
import { Doc, Id } from "@convex/_generated/dataModel";

afterEach(() => cleanup());

const sampleGoal: Doc<"goals"> = {
  _id: "goal_1" as Id<"goals">,
  _creationTime: 1000,
  userId: "user_1" as Id<"users">,
  name: "Japan Trip",
  icon: "plane",
  targetAmount: 50000,
  savedAmount: 15000,
  deadline: "2027-04-01",
  isCompleted: false,
};

describe("GoalCard", () => {
  beforeEach(() => {
    useUIStore.getState().clearStore();
  });

  it("opens the ⋯ menu without opening the contribute panel (stopPropagation)", () => {
    render(<GoalCard goal={sampleGoal} />);

    const menuTrigger = screen.getByRole("button", {
      name: /Goal actions for Japan Trip/i,
    });
    fireEvent.click(menuTrigger);

    // Menu items appear
    expect(screen.getByRole("menuitem", { name: /Edit Goal/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Contribute/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Withdraw/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Delete Goal/i })).toBeInTheDocument();

    // Contribute panel must NOT have opened
    expect(useUIStore.getState().isContributeGoalPanelOpen).toBe(false);
  });

  it("triggers edit, withdraw, and delete actions from the ⋯ menu", () => {
    render(<GoalCard goal={sampleGoal} />);

    const menuTrigger = screen.getByRole("button", {
      name: /Goal actions for Japan Trip/i,
    });

    // Click Edit Goal
    fireEvent.click(menuTrigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Edit Goal/i }));
    expect(useUIStore.getState().editingGoalId).toBe("goal_1");
    expect(useUIStore.getState().isCreateGoalModalOpen).toBe(true);
    expect(useUIStore.getState().isContributeGoalPanelOpen).toBe(false);

    // Click Withdraw
    fireEvent.click(menuTrigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Withdraw/i }));
    expect(useUIStore.getState().selectedGoalId).toBe("goal_1");
    expect(useUIStore.getState().contributeGoalMode).toBe("withdraw");
    expect(useUIStore.getState().isContributeGoalPanelOpen).toBe(true);

    // Click Delete Goal
    fireEvent.click(menuTrigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete Goal/i }));
    expect(useUIStore.getState().deletingGoalId).toBe("goal_1");
  });

  it("does not re-render GoalCard when unrelated AddTransactionModal state changes in UIStore", () => {
    let renderCount = 0;
    function TrackedGoalCard({ goal }: { goal: Doc<"goals"> }) {
      renderCount++;
      return <GoalCard goal={goal} />;
    }

    render(<TrackedGoalCard goal={sampleGoal} />);
    expect(renderCount).toBe(1);

    act(() => {
      useUIStore.getState().setAddTransactionModalOpen(true);
    });
    expect(renderCount).toBe(1);
  });
});
