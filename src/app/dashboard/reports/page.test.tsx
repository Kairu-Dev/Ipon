import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { getFunctionName } from "convex/server";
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
    savingsRate: 17,
    netSurplusRate: 60,
    safeToSpendPerDay: 1181.82 as number | null,
    daysLeft: 11,
    isCurrentCycle: true,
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

const mockDismissTip = vi.fn().mockResolvedValue("dismiss_1");
const mockSaveAudit = vi.fn().mockResolvedValue("audit_1");

let mockReportVitalsData: Record<string, unknown> | null = null;

vi.mock("convex/react", () => ({
  useQuery: (queryRef: unknown) => {
    const fnName = getFunctionName(queryRef as Parameters<typeof getFunctionName>[0]);
    if (fnName === "reports:getReportVitals") {
      return mockReportVitalsData;
    }
    return mockReportData;
  },
  useMutation: (mutationRef: unknown) => {
    const fnName = getFunctionName(mutationRef as Parameters<typeof getFunctionName>[0]);
    if (fnName === "reports:dismissTip") {
      return mockDismissTip;
    }
    return mockSaveAudit;
  },
}));

describe("ReportsPage (/dashboard/reports)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReportVitalsData = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("renders hero summary card with Safe to Spend/Day, Savings Rate, Net for Period, period chips, and insights strip", () => {
    render(<ReportsPage />);

    expect(screen.getByText("Reports & Analytics")).toBeInTheDocument();
    expect(screen.getByText("Safe to Spend / Day")).toBeInTheDocument();
    expect(screen.getByText(/₱1,181\.82/)).toBeInTheDocument();
    expect(screen.getByText("17%")).toBeInTheDocument();
    expect(screen.getByText(/Net Surplus Rate: 60%/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /How is this calculated\?/i })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole("tab", { name: "Trends" }));
    expect(screen.getByText("Income vs Spending Over Time")).toBeInTheDocument();
    expect(screen.getByText("Spending by Weekday")).toBeInTheDocument();
    expect(screen.getByText("Payment Method Split")).toBeInTheDocument();
    expect(screen.getByText("Top Merchants")).toBeInTheDocument();
    expect(screen.getByText("Jollibee")).toBeInTheDocument();

    // Switch to Goals tab
    fireEvent.click(screen.getByRole("tab", { name: "Goals" }));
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

  it("renders Health Score, Vital Signs, Plan vs. Actual, and Smart Tips with Why-triggered disclosure and Dismiss", () => {
    mockReportVitalsData = {
      planVsActual: {
        presetName: "Balanced 50/30/20",
        isBaselineFallback: true,
        basisAmount: 30000,
        buckets: [
          {
            key: "needs",
            kind: "need",
            label: "Needs",
            targetPct: 50,
            actualPct: 40,
            variancePct: -10,
            targetAmount: 15000,
            actualAmount: 12000,
            varianceAmount: -3000,
          },
          {
            key: "wants",
            kind: "want",
            label: "Wants",
            targetPct: 30,
            actualPct: 35,
            variancePct: 5,
            targetAmount: 9000,
            actualAmount: 10500,
            varianceAmount: 1500,
          },
          {
            key: "save",
            kind: "save",
            label: "Savings",
            targetPct: 20,
            actualPct: 17,
            variancePct: -3,
            targetAmount: 6000,
            actualAmount: 5000,
            varianceAmount: -1000,
          },
        ],
        verdict: "Savings are 3 pts below your 20% target for this period.",
      },
      vitals: {
        savingsRatePct: 17,
        savingsRateTargetPct: 20,
        liquidSavings: 45000,
        monthlyEssentialSpend: 15000,
        emergencyRunwayMonths: 3,
        emergencyRunwayTargetMonths: 3,
        budgetAdherencePct: 50,
        budgetsWithinLimit: 1,
        totalBudgets: 2,
        dtiPct: null,
        dtiBasisAmount: 30000,
        monthlyDebtPayments: null,
      },
      healthScore: {
        score: 74,
        scoreOutOf10: 7.4,
        band: "Steady",
        dtiIncluded: false,
        pillars: [],
      },
      forecast: null,
      cycleSplit: {
        firstHalfSpent: 7000,
        secondHalfSpent: 5000,
        firstHalfSharePct: 58,
        secondHalfSharePct: 42,
      },
      lifestyleCreep: null,
      leaks: {
        recurringSubscriptions: [],
        smallPurchaseLeaks: { count: 0, total: 0, averageAmount: 0 },
        feeLeaks: { count: 0, total: 0 },
        totalEstimatedMonthlyLeak: 0,
      },
      tips: [
        {
          id: "over-budget-single",
          severity: "medium",
          priority: 75,
          title: "Food & Dining went over budget",
          body: "You spent ₱8,000 against a ₱6,000 limit.",
          whyTriggered: "Food & Dining is at 133% of its ₱6,000 budget.",
          actionLabel: "Adjust budget",
          actionHref: "/dashboard/budgets",
          cooldownDays: 7,
        },
      ],
      walletSummary: {
        totalWalletBalance: 40000,
        goalSavedTotal: 5000,
        liquidSavings: 45000,
      },
      latestAudit: null,
    };

    render(<ReportsPage />);

    expect(screen.getByText("Ipon Financial Health Score")).toBeInTheDocument();
    expect(screen.getByText("Steady")).toBeInTheDocument();
    expect(screen.getByText("Plan vs. Actual Split")).toBeInTheDocument();
    expect(screen.getByText("Food & Dining went over budget")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Why am I seeing this\?/i }));
    expect(
      screen.getByText("Food & Dining is at 133% of its ₱6,000 budget.")
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Dismiss: Food & Dining went over budget/i })
    );
    expect(mockDismissTip).toHaveBeenCalledWith({
      ruleId: "over-budget-single",
      cooldownDays: 7,
    });
  });

  it("opens Audit & Leaks tab and completes the 5-step Guided Financial Audit wizard", async () => {
    mockReportVitalsData = {
      planVsActual: {
        presetName: "Balanced 50/30/20",
        isBaselineFallback: true,
        basisAmount: 30000,
        buckets: [],
        verdict: "On track",
      },
      vitals: {
        savingsRatePct: 20,
        savingsRateTargetPct: 20,
        liquidSavings: 60000,
        monthlyEssentialSpend: 15000,
        emergencyRunwayMonths: 4,
        emergencyRunwayTargetMonths: 3,
        budgetAdherencePct: 100,
        budgetsWithinLimit: 1,
        totalBudgets: 1,
        dtiPct: null,
        dtiBasisAmount: 30000,
        monthlyDebtPayments: null,
      },
      healthScore: {
        score: 86,
        scoreOutOf10: 8.6,
        band: "Strong",
        dtiIncluded: false,
        pillars: [],
      },
      forecast: {
        daysElapsed: 15,
        daysInMonth: 30,
        dailyPace: 800,
        projectedTotalExpenses: 24000,
        projectedOverages: [
          {
            category: "Food & Dining",
            spent: 4500,
            limit: 6000,
            projectedSpent: 9000,
            projectedOverage: 3000,
          },
        ],
      },
      cycleSplit: {
        firstHalfSpent: 8000,
        secondHalfSpent: 4000,
        firstHalfSharePct: 67,
        secondHalfSharePct: 33,
      },
      lifestyleCreep: null,
      leaks: {
        recurringSubscriptions: [
          {
            merchant: "Spotify PH",
            normalizedKey: "spotify ph",
            category: "Entertainment",
            averageAmount: 149,
            monthsDetected: 3,
            occurrences: 3,
          },
        ],
        smallPurchaseLeaks: { count: 4, total: 600, averageAmount: 150 },
        feeLeaks: { count: 2, total: 30 },
        totalEstimatedMonthlyLeak: 359,
      },
      tips: [],
      walletSummary: {
        totalWalletBalance: 55000,
        goalSavedTotal: 5000,
        liquidSavings: 60000,
      },
      latestAudit: null,
    };

    render(<ReportsPage />);

    fireEvent.click(screen.getByRole("tab", { name: "Audit & Leaks" }));
    expect(screen.getByText("Month-End Pace Forecast")).toBeInTheDocument();
    expect(screen.getByText(/Projected to exceed by ₱3,000/i)).toBeInTheDocument();
    expect(screen.getByText("90-Day Leak & Subscription Detector")).toBeInTheDocument();
    expect(screen.getByText(/Spotify PH \(3 mo\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start 5-Step Audit" }));
    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Save Audit Check-in" }));

    await waitFor(() => {
      expect(mockSaveAudit).toHaveBeenCalledWith({
        healthScore: 86,
        focusFixes: ["Pause 1 unused subscription for 30 days"],
        notes: undefined,
      });
    });
  });
});
