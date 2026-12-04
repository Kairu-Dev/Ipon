import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { IncomeAllocatedCard } from "./income-allocated-card";

describe("IncomeAllocatedCard", () => {
  it("shows planned net income basis when basisSource is planned and renders FormulaDrawer trigger", () => {
    render(
      <IncomeAllocatedCard
        totalAllocated={30000}
        totalIncome={40000}
        totalSpent={12000}
        basisSource="planned"
      />
    );

    expect(screen.getByText("75%")).toBeTruthy();
    expect(screen.getByText(/Based on Planned Net Income/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /How is this calculated\?/i })).toBeTruthy();
  });

  it("shows logged income fallback basis with Settings link when basisSource is logged", () => {
    render(
      <IncomeAllocatedCard
        totalAllocated={10000}
        totalIncome={20000}
        totalSpent={5000}
        basisSource="logged"
      />
    );

    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText(/Based on Logged Income/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Set planned net income in Settings/i })).toBeTruthy();
  });
});
