import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import ReportsPage from "./page";

// Mock ResizeObserver for Recharts ResponsiveContainer
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

let mockReportData = {
  period: {
    from: "2026-11-01",
    to: "2026-11-30",
    prevFrom: "2026-10-01",
    prevTo: "2026-10-31",
  },
  summary: {
    totalIncome: 30000,
    totalExpenses: 12000,
    totalSaved: 5000,
    netBalance: 13000,
    savingsRate: 60,
    safeToSpendPerDay: 1181.82,
    daysLeft: 11,
    transactionCount: 5,
  },
  categories: [
    {
      category: "Food & Dining",
      spent: 8000,
      previousSpent: 5000,
      sharePct: 67,
      deltaPct: 60,
    },
    {
      category: "Transportation",
      spent: 4000,
      previousSpent: 4000,
      sharePct: 33,
      deltaPct: 0,
    },
  ],
  budgetComparison: [
    {
      category: "Food & Dining",
      spent: 8000,
      limit: 6000,
      pct: 133,
      status: "exceeded" as const,
    },
  ],
  cashFlowBuckets: [
    { bucket: "2026-11-10", income: 30000, expenses: 8000 },
    { bucket: "2026-11-15", income: 0, expenses: 4000 },
  ],
  weekdayBreakdown: [
    { day: "Sun", spent: 0 },
    { day: "Mon", spent: 4000 },
    { day: "Tue", spent: 8000 },
    { day: "Wed", spent: 0 },
    { day: "Thu", spent: 0 },
    { day: "Fri", spent: 0 },
    { day: "Sat", spent: 0 },
  ],
  paymentMethods: [
    { paymentMethod: "GCash", spent: 9000, sharePct: 75 },
    { paymentMethod: "Cash", spent: 3000, sharePct: 25 },
  ],
  topMerchants: [
    { merchant: "Jollibee", spent: 5500, count: 4 },
    { merchant: "GrabCar", spent: 4000, count: 3 },
  ],
  goalPace: [
    {
      id: "goal_1",
      name: "Emergency Fund",
      savedAmount: 5000,
      targetAmount: 20000,
      progressPct: 25,
      deadline: "2027-02-28",
      requiredPerMonth: 5000,
    },
  ],
  insights: [
    "Food & Dining is over budget by ₱2,000 (133% of limit).",
    "Food & Dining spending rose 60% compared to the previous period (₱8,000).",
    "Strong savings pace: you kept 60% of income this period.",
  ],
  transactions: [
    {
      _id: "tx_1",
      date: "2026-11-10",
      type: "expense" as const,
      title: "Jollibee Lunch",
      category: "Food & Dining",
      paymentMethod: "GCash",
      amount: 450,
      note: "Chickenjoy",
    },
  ],
};

vi.mock("convex/react", () => ({
  useQuery: () => mockReportData,
}));

describe("ReportsPage (/dashboard/reports)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders hero summary card with Safe to Spend/Day, Savings Rate, Net for Period, period chips, and insights strip", () => {
    render(<ReportsPage />);

    expect(screen.getByText("Reports & Analytics")).toBeInTheDocument();
    expect(screen.getByText("Safe to Spend / Day")).toBeInTheDocument();
    expect(screen.getByText(/₱1,181\.82/)).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText(/Food & Dining is over budget by ₱2,000/)).toBeInTheDocument();

    // Period chips
    expect(screen.getByRole("button", { name: "This Month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Last Month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3M" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "6M" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Year" })).toBeInTheDocument();
  });

  it("drills down into category transactions on Spending tab and displays OVER BUDGET text + percentage", () => {
    render(<ReportsPage />);

    expect(screen.getByText("OVER BUDGET")).toBeInTheDocument();
    expect(screen.getAllByText(/133%/).length).toBeGreaterThan(0);

    // Tap Food & Dining category row to drill down
    const catBtn = screen.getByRole("button", { name: /Inspect Food & Dining/i });
    fireEvent.click(catBtn);

    expect(screen.getByText("Food & Dining Transactions")).toBeInTheDocument();
    expect(screen.getByText("Jollibee Lunch")).toBeInTheDocument();
  });

  it("switches across Trends and Goals tabs with screen-reader accessible text equivalents", () => {
    render(<ReportsPage />);

    // Switch to Trends tab
    fireEvent.click(screen.getByRole("button", { name: "Trends" }));
    expect(screen.getByText("Income vs Spending Over Time")).toBeInTheDocument();
    expect(screen.getByText("Spending by Weekday")).toBeInTheDocument();
    expect(screen.getByText("Payment Method Split")).toBeInTheDocument();
    expect(screen.getByText("Top Merchants")).toBeInTheDocument();
    expect(screen.getByText("Jollibee")).toBeInTheDocument();

    // Switch to Goals tab
    fireEvent.click(screen.getByRole("button", { name: "Goals" }));
    expect(screen.getByText("Savings Goal Pace")).toBeInTheDocument();
    expect(screen.getByText("Emergency Fund")).toBeInTheDocument();
    expect(screen.getByText(/Need ₱5,000\/mo to hit 2027-02-28/i)).toBeInTheDocument();
  });

  it("shows encouraging empty state when insights array is empty (sparse data)", () => {
    mockReportData = {
      ...mockReportData,
      insights: [],
      categories: [],
      budgetComparison: [],
    };

    render(<ReportsPage />);
    expect(
      screen.getByText(/Keep logging to unlock highlights/i)
    ).toBeInTheDocument();
  });
});
