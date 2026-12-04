import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CategoryPaymentManager } from "./category-payment-manager";
import { useQuery, useMutation } from "convex/react";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
}));

describe("CategoryPaymentManager wallets & reconciliation", () => {
  const mockMutation = vi.fn().mockResolvedValue({ reconciled: true, delta: 300 });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useMutation).mockReturnValue(mockMutation as never);
    let queryCall = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      queryCall += 1;
      if (queryCall % 2 === 1) {
        return [];
      }
      return {
        totalWalletBalance: 3200,
        wallets: [
          {
            _id: "pm_gcash",
            name: "GCash",
            isDefault: true,
            isProtected: false,
            openingBalance: 3000,
            openingBalanceDate: "2026-11-01",
            runningBalance: 3200,
          },
        ],
      } as never;
    });
  });

  it("displays live running balance and allows 1-click reconciliation", async () => {
    render(<CategoryPaymentManager />);

    expect(screen.getByText(/Total Across Wallets/i)).toBeTruthy();
    expect(screen.getByText("GCash")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Reconcile/i }));
    const actualInput = screen.getByLabelText(/Actual real-world balance/i);
    fireEvent.change(actualInput, { target: { value: "3500" } });
    fireEvent.click(screen.getByRole("button", { name: /Apply Adjustment/i }));

    await waitFor(() => {
      expect(mockMutation).toHaveBeenCalledWith({
        id: "pm_gcash",
        actualBalance: 3500,
      });
    });
  });

  it("displays expense category bucket badge and allows updating bucket", async () => {
    let queryCall = 0;
    vi.mocked(useQuery).mockImplementation(() => {
      queryCall += 1;
      if (queryCall % 2 === 1) {
        return [
          {
            _id: "cat_food",
            name: "Food & Dining",
            type: "expense",
            icon: "utensils",
            description: "Meals",
            bucket: "want",
            isDefault: true,
            isProtected: false,
          },
        ] as never;
      }
      return { totalWalletBalance: 0, wallets: [] } as never;
    });

    render(<CategoryPaymentManager />);

    expect(screen.getByText("Food & Dining")).toBeTruthy();
    expect(screen.getByText("Want")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit Food & Dining" }));
    const bucketSelect = screen.getByLabelText(/Budget Bucket/i);
    fireEvent.change(bucketSelect, { target: { value: "need" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockMutation).toHaveBeenCalledWith({
        id: "cat_food",
        name: "Food & Dining",
        icon: "utensils",
        description: "Meals",
        bucket: "need",
      });
    });
  });
});
