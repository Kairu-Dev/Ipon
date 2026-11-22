import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardSummary } from "./dashboard-summary";
import { useQuery } from "convex/react";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
}));

describe("DashboardSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders positive balance with primary styling", () => {
    vi.mocked(useQuery).mockImplementation((queryDef: any) => {
      // Mock totals
      return {
        totalIncome: 50000,
        totalExpenses: 20000,
        totalSaved: 5000,
        remainingBalance: 25000,
      };
    });

    const { container } = render(<DashboardSummary />);
    expect(screen.getByText("₱25,000")).toBeDefined();
    
    // Remaining balance card should have bg-primary
    const primaryCard = container.querySelector(".bg-primary");
    expect(primaryCard).not.toBeNull();
  });

  it("renders negative balance with accessible error-container styling and no red-on-green conflict", () => {
    vi.mocked(useQuery).mockImplementation((queryDef: any) => {
      return {
        totalIncome: 35575,
        totalExpenses: 55892,
        totalSaved: 0,
        remainingBalance: -20317,
      };
    });

    const { container } = render(<DashboardSummary />);
    expect(screen.getByText("₱-20,317")).toBeDefined();

    // Remaining balance card should switch to bg-error-container and NOT have bg-primary
    const primaryCard = container.querySelector(".bg-primary");
    expect(primaryCard).toBeNull();

    const errorCard = container.querySelector(".bg-error-container\\/40");
    expect(errorCard).not.toBeNull();
  });
});
