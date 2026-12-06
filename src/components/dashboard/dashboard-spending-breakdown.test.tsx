import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DashboardSpendingBreakdown } from "./dashboard-spending-breakdown";
import { useQuery } from "convex/react";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
}));

describe("DashboardSpendingBreakdown (Spending Pulse)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let call = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      call = (call % 2) + 1;
      if (call === 1) {
        return [
          { _id: "b1", category: "Shopping", monthlyLimit: 2000 },
          { _id: "b2", category: "Food & Dining", monthlyLimit: 5000 },
          { _id: "b3", category: "Transport", monthlyLimit: 3000 },
          { _id: "b4", category: "Bills", monthlyLimit: 4000 },
          { _id: "b5", category: "Entertainment", monthlyLimit: 1000 },
        ];
      }
      return {
        Shopping: 500,
        "Food & Dining": 5500,
        Transport: 2600,
        Bills: 1500,
        Entertainment: 100,
        Misc: 300,
      };
    });
  });

  it("sorts by urgency, shows top 4 by default, and toggles remaining categories accessibly", () => {
    render(<DashboardSpendingBreakdown />);

    expect(screen.getByText(/Spending Pulse/i)).toBeInTheDocument();
    expect(screen.getByText("Food & Dining")).toBeInTheDocument();
    expect(screen.getByText("Transport")).toBeInTheDocument();
    expect(screen.queryByText("Entertainment")).not.toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: /Show all 6 categories/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.className).toContain("min-h-11");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Entertainment")).toBeInTheDocument();
    expect(screen.getByText("Misc")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.queryByText("Entertainment")).not.toBeInTheDocument();
  });
});
