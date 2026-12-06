import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { AddTransactionModal } from "./add-transaction-modal";
import { useUIStore } from "@/store/ui-store";
import { Id } from "@convex/_generated/dataModel";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockSuggestCategory = vi.fn().mockResolvedValue("Food & Dining");
const mockEnsureDailyRates = vi.fn().mockResolvedValue({
  ratesToPhp: { PHP: 1, USD: 58.5, EUR: 62.0 },
  source: "open.er-api.com",
  rateDate: "2026-11-22",
  cached: true,
  offline: false,
});

let mockLatestRates: Record<string, unknown> | null = {
  ratesToPhp: { PHP: 1, USD: 58.5, EUR: 62.0 },
  source: "open.er-api.com",
  rateDate: "2026-11-22",
};

vi.mock("convex/react", () => ({
  useQuery: (q: unknown) => {
    const name = getFunctionName(q as never);
    if (name === getFunctionName(api.exchangeRates.getLatestRates)) {
      return mockLatestRates;
    }
    return [];
  },
  useMutation: () => vi.fn().mockResolvedValue(undefined),
  useAction: (a: unknown) => {
    const name = getFunctionName(a as never);
    if (name === getFunctionName(api.exchangeRates.ensureDailyRates)) {
      return mockEnsureDailyRates;
    }
    return mockSuggestCategory;
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AddTransactionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.getState().clearStore();
    mockLatestRates = {
      ratesToPhp: { PHP: 1, USD: 58.5, EUR: 62.0 },
      source: "open.er-api.com",
      rateDate: "2026-11-22",
    };
  });

  it("does not schedule a 500ms debounce timer on mount when modal is closed or note is empty", () => {
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(global, "setTimeout");

    render(<AddTransactionModal />);
    expect(setTimeoutSpy).not.toHaveBeenCalledWith(expect.any(Function), 500);
  });

  it("renders in Edit Transaction mode pre-populated with editingTransaction values", () => {
    useUIStore.setState({
      isAddTransactionModalOpen: true,
      editingTransaction: {
        _id: "tx_1" as Id<"transactions">,
        type: "expense",
        title: "GrabCar Ride",
        amount: 340,
        category: "Transportation",
        paymentMethod: "GCash",
        date: "2026-11-20",
        note: "Office commute",
      },
    });

    render(<AddTransactionModal />);
    expect(screen.getByText("Edit Transaction")).toBeInTheDocument();
    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    expect(titleInput.value).toBe("GrabCar Ride");
    const phpInput = screen.getByLabelText("Amount in PHP") as HTMLInputElement;
    expect(phpInput.value).toBe("340");
  });

  it("converts foreign currency amount to PHP using daily rate and allows manual PHP override", () => {
    useUIStore.setState({ isAddTransactionModalOpen: true });
    render(<AddTransactionModal />);

    fireEvent.click(screen.getByRole("button", { name: /Convert from foreign currency/i }));

    expect(screen.getByText(/Rate: 1 USD = ₱58.5 \(2026-11-22\)/i)).toBeInTheDocument();

    const foreignInput = screen.getByLabelText("Foreign Amount");
    fireEvent.change(foreignInput, { target: { value: "50" } });

    const phpInput = screen.getByLabelText("Amount in PHP") as HTMLInputElement;
    expect(phpInput.value).toBe("2925");

    // Manual override of the PHP amount
    fireEvent.change(phpInput, { target: { value: "3000" } });
    expect(phpInput.value).toBe("3000");
  });

  it("shows offline fallback message and custom rate input when exchange rates are unavailable", async () => {
    mockLatestRates = null;
    mockEnsureDailyRates.mockResolvedValueOnce({
      ratesToPhp: null,
      source: null,
      rateDate: null,
      cached: false,
      offline: true,
    });

    useUIStore.setState({ isAddTransactionModalOpen: true });
    render(<AddTransactionModal />);

    fireEvent.click(screen.getByRole("button", { name: /Convert from foreign currency/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Exchange rates unavailable right now/i)
      ).toBeInTheDocument();
    });

    // User can still enter a custom rate and foreign amount
    const foreignInput = screen.getByLabelText("Foreign Amount");
    const customRateInput = screen.getByLabelText(/Rate \(₱ per 1 USD\)/i);

    fireEvent.change(foreignInput, { target: { value: "10" } });
    fireEvent.change(customRateInput, { target: { value: "58" } });

    const phpInput = screen.getByLabelText("Amount in PHP") as HTMLInputElement;
    expect(phpInput.value).toBe("580");
  });

  // dashboard-horizon-v2-and-motion: non-blocking drawer switches mode when openTransactionModal is called while open
  it("switches to transfer mode when openTransactionModal is called while already open", () => {
    useUIStore.getState().openTransactionModal("expense");
    render(<AddTransactionModal />);

    expect(screen.getByLabelText("Title")).toBeInTheDocument();

    act(() => {
      useUIStore.getState().openTransactionModal("transfer");
    });

    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Transfer" }).className
    ).toContain("bg-primary");
  });
});
