import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { CategoryPaymentManager } from "./category-payment-manager";

const mockActionFn = vi.fn().mockResolvedValue(undefined);
let mockCategoriesData: Array<Record<string, unknown>> = [];
let mockPaymentMethodsData: Array<Record<string, unknown>> = [];

vi.mock("convex/react", () => ({
  useQuery: (_q: unknown, args?: Record<string, unknown>) => {
    if (args && "type" in args) return mockCategoriesData;
    return mockPaymentMethodsData;
  },
  useMutation: () => mockActionFn,
}));

afterEach(() => cleanup());

describe("CategoryPaymentManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCategoriesData = [
      { _id: "cat_1", name: "Food & Dining", type: "expense", icon: "utensils", isProtected: false },
      { _id: "cat_2", name: "Savings", type: "expense", icon: "piggy-bank", isProtected: true },
      { _id: "cat_3", name: "Old Hobby", type: "expense", icon: "star", isProtected: false, archivedAt: "2026-11-01" },
    ];
    mockPaymentMethodsData = [
      { _id: "pm_1", name: "GCash", icon: "smartphone", isProtected: false },
      { _id: "pm_2", name: "Main Savings", icon: "piggy-bank", isProtected: true },
    ];
  });

  it("renders active categories, hides action buttons on protected categories, and toggles archived list", () => {
    render(<CategoryPaymentManager />);

    expect(screen.getByText("Food & Dining")).toBeInTheDocument();
    expect(screen.getByText("Savings")).toBeInTheDocument();

    // Protected category has no delete button
    expect(screen.queryByRole("button", { name: "Delete Savings" })).not.toBeInTheDocument();

    // Non-protected category has edit, archive, delete
    expect(screen.getByRole("button", { name: "Edit Food & Dining" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive Food & Dining" })).toBeInTheDocument();

    // Archived section toggle
    const archivedToggle = screen.getByRole("button", { name: /Archived \(1\)/i });
    fireEvent.click(archivedToggle);
    expect(screen.getByText("Old Hobby")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Restore Old Hobby" }));
    expect(mockActionFn).toHaveBeenCalledWith({ id: "cat_3" });
  });

  it("opens delete confirmation with Uncategorized destination picker and executes permanent delete", () => {
    render(<CategoryPaymentManager />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Food & Dining" }));
    expect(screen.getByText(/Remove "Food & Dining"\?/i)).toBeInTheDocument();

    const select = screen.getByLabelText(/Move existing transactions to:/i) as HTMLSelectElement;
    expect(select.value).toBe("Uncategorized");

    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    expect(mockActionFn).toHaveBeenCalledWith({
      id: "cat_1",
      reassignTo: "Uncategorized",
    });
  });

  it("clears open delete confirmation dialog when switching between expense and income tabs", () => {
    render(<CategoryPaymentManager />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Food & Dining" }));
    expect(screen.getByText(/Remove "Food & Dining"\?/i)).toBeInTheDocument();

    // Switch to income tab
    fireEvent.click(screen.getByRole("button", { name: /^income$/i }));
    expect(screen.queryByText(/Remove "Food & Dining"\?/i)).not.toBeInTheDocument();
  });
});
