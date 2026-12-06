import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DashboardGoalsPreview } from "./dashboard-goals-preview";
import { useQuery } from "convex/react";
import { useUIStore } from "@/store/ui-store";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
}));

describe("DashboardGoalsPreview (Savings Milestones)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.getState().clearStore();
    vi.mocked(useQuery).mockReturnValue([
      {
        _id: "goal_ef",
        name: "Emergency Fund",
        icon: "shield",
        savedAmount: 5000,
        targetAmount: 20000,
        deadline: "2027-06-01",
        isCompleted: false,
      },
      {
        _id: "goal_done",
        name: "New Headphones",
        icon: "star",
        savedAmount: 4000,
        targetAmount: 4000,
        deadline: "2026-10-01",
        completedAt: "2026-09-15",
        isCompleted: true,
      },
    ]);
  });

  it("renders +₱100 and +₱500 quick-deposit chips on active goals and opens ContributeGoalSheet prefilled", () => {
    render(<DashboardGoalsPreview />);

    const chip100 = screen.getByRole("button", {
      name: /Quick deposit ₱100 to Emergency Fund/i,
    });
    const chip500 = screen.getByRole("button", {
      name: /Quick deposit ₱500 to Emergency Fund/i,
    });
    expect(chip100.className).toContain("min-h-11");
    expect(chip500.className).toContain("min-h-11");

    expect(
      screen.queryByRole("button", {
        name: /Quick deposit ₱100 to New Headphones/i,
      })
    ).not.toBeInTheDocument();

    fireEvent.click(chip500);
    const state = useUIStore.getState();
    expect(state.isContributeGoalPanelOpen).toBe(true);
    expect(state.selectedGoalId).toBe("goal_ef");
    expect(state.contributeGoalMode).toBe("contribute");
    expect(state.contributeGoalPresetAmount).toBe(500);
  });
});
