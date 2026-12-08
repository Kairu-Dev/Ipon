import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DashboardSummary } from "./dashboard-summary";
import { useQuery } from "convex/react";
import { useUIStore } from "@/store/ui-store";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
}));

vi.mock("@/lib/theme", () => ({
  useTheme: () => ({ isCharlotte: false, isDark: false }),
}));

describe("DashboardSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.getState().clearStore();
    let call = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      call = (call % 4) + 1;
      if (call === 1) {
        return {
          totalIncome: 30000,
          totalExpenses: 10000,
          totalSaved: 5000,
          remainingBalance: 15000,
        };
      }
      if (call === 2) {
        return { incomeTrend: 10, expenseTrend: -5 };
      }
      if (call === 3) {
        return { paydayCycle: "1st & 15th" };
      }
      return {
        totalWalletBalance: 22500,
        wallets: [
          { _id: "w_gcash", name: "GCash", runningBalance: 15000, openingBalance: 15000 },
          { _id: "w_cash", name: "Cash", runningBalance: 7500, openingBalance: 7500 },
          { _id: "w_maya", name: "Maya", runningBalance: 0, openingBalance: 0 },
        ],
      };
    });
  });

  it("renders unified per-day Safe to Spend, total wallet balance, and FormulaDrawer trigger", () => {
    render(<DashboardSummary />);

    expect(screen.getByText(/Safe to spend \/ day/i)).toBeTruthy();
    expect(screen.getByText(/day\(s\) left in cycle/i)).toBeTruthy();
    expect(screen.getByText(/Total across wallets/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /How is this calculated\?/i })).toBeTruthy();
  });

  // onboarding-qa-fixes: surface starting/running wallet balances clearly on /dashboard
  it("surfaces individual non-zero wallet balances and Manage wallets link", () => {
    render(<DashboardSummary />);

    const strip = screen.getByTestId("dashboard-wallet-balances");
    expect(strip.textContent).toContain("Wallet Balances");
    expect(strip.textContent).toContain("GCash");
    expect(strip.textContent).toContain("Cash");
    expect(strip.textContent).not.toContain("Maya");
    expect(screen.getByRole("link", { name: /Manage wallets/i })).toBeTruthy();
  });

  // onboarding-qa-fixes: explain why Remaining Balance is 0 when only opening wallet balances exist
  it("shows a helper hint when monthly income is 0 but starting wallet balance is positive", () => {
    let call = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      call = (call % 4) + 1;
      if (call === 1) {
        return { totalIncome: 0, totalExpenses: 0, totalSaved: 0, remainingBalance: 0 };
      }
      if (call === 2) return { incomeTrend: null, expenseTrend: null };
      if (call === 3) return { paydayCycle: "1st & 15th" };
      return {
        totalWalletBalance: 20000,
        wallets: [{ _id: "w_gcash", name: "GCash", runningBalance: 20000, openingBalance: 20000 }],
      };
    });

    render(<DashboardSummary />);
    expect(screen.getByTestId("no-monthly-income-hint").textContent).toContain(
      "Log this month's income"
    );

    const cta = screen.getByRole("button", { name: /\+ Log Payday \/ Allowance/i });
    fireEvent.click(cta);
    expect(useUIStore.getState().isAddTransactionModalOpen).toBe(true);
    expect(useUIStore.getState().transactionModalInitialMode).toBe("income");
  });

  it("renders Payday Horizon Ring, Payday Cycle Timeline, inline secondary figures, and + Transfer chip wired to transfer mode", () => {
    render(<DashboardSummary />);

    const ring = screen.getByTestId("payday-horizon-ring");
    expect(ring.getAttribute("role")).toBe("progressbar");
    expect(ring.getAttribute("data-negative")).toBe("false");
    expect(screen.getByTestId("payday-cycle-timeline").textContent).toMatch(
      /Day \d+ of \d+ .* to sahod/i
    );
    expect(screen.getByTestId("hero-secondary-strip").textContent).toContain("Income");
    expect(screen.getByTestId("hero-secondary-strip").textContent).toContain("Spent");
    expect(screen.getByTestId("hero-secondary-strip").textContent).toContain("Saved");
    expect(screen.getByTestId("hero-secondary-strip").textContent).toContain("Remaining");

    const transferBtn = screen.getByRole("button", { name: /\+ Transfer/i });
    fireEvent.click(transferBtn);
    expect(useUIStore.getState().isAddTransactionModalOpen).toBe(true);
    expect(useUIStore.getState().transactionModalInitialMode).toBe("transfer");
  });

  it("switches hero and Payday Horizon Ring to high-contrast warning treatment when remaining balance is negative", () => {
    let call = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      call = (call % 4) + 1;
      if (call === 1) {
        return { totalIncome: 10000, totalExpenses: 12000, totalSaved: 1000, remainingBalance: -3000 };
      }
      if (call === 2) return { incomeTrend: null, expenseTrend: null };
      if (call === 3) return { paydayCycle: "1st & 15th" };
      return { totalWalletBalance: 5000, wallets: [] };
    });

    render(<DashboardSummary />);
    expect(screen.getByText(/Over monthly income/i)).toBeTruthy();
    expect(screen.getByTestId("payday-horizon-ring").getAttribute("data-negative")).toBe("true");
  });
});
