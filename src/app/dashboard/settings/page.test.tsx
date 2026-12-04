import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SettingsPage from "./page";
import { useQuery, useMutation } from "convex/react";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
}));

vi.mock("@clerk/nextjs", () => ({
  UserProfile: () => <div data-testid="clerk-profile" />,
}));

vi.mock("@/components/settings/category-payment-manager", () => ({
  CategoryPaymentManager: () => <div data-testid="category-payment-manager" />,
}));

vi.mock("@/components/settings/activity-history-tab", () => ({
  ActivityHistoryTab: () => <div data-testid="activity-history-tab" />,
}));

vi.mock("@/components/settings/theme-appearance-card", () => ({
  ThemeAppearanceCard: () => <div data-testid="theme-appearance-card" />,
}));

describe("SettingsPage FinancialPreferencesForm", () => {
  const mockUpdatePrefs = vi.fn().mockResolvedValue("users_1");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useMutation).mockReturnValue(mockUpdatePrefs as never);
    vi.mocked(useQuery).mockReturnValue({
      _id: "users_1",
      currency: "PHP",
      defaultPaymentMethod: "GCash",
      paydayCycle: "1st & 15th",
      plannedNetIncome: 40000,
    } as never);
  });

  it("renders Planned Monthly Net Income and saves optional gross & debt fields", async () => {
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /Financial Preferences/i }));

    const netInput = screen.getByLabelText(/Planned Monthly Net Income/i);
    expect((netInput as HTMLInputElement).value).toBe("40000");
    fireEvent.change(netInput, { target: { value: "45000" } });

    fireEvent.click(screen.getByText(/Optional: Gross Income & Monthly Debt Payments/i));
    fireEvent.change(screen.getByLabelText(/Gross Monthly Income/i), {
      target: { value: "52000" },
    });
    fireEvent.change(screen.getByLabelText(/Monthly Debt Payments/i), {
      target: { value: "5000" },
    });

    fireEvent.submit(
      screen.getByRole("button", { name: /Save Preferences/i }).closest("form")!
    );

    await waitFor(() => {
      expect(mockUpdatePrefs).toHaveBeenCalledWith({
        currency: "PHP",
        defaultPaymentMethod: "GCash",
        paydayCycle: "1st & 15th",
        plannedNetIncome: 45000,
        grossMonthlyIncome: 52000,
        monthlyDebtPayments: 5000,
      });
    });
  });
});
