import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import BudgetPage from "./page";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockSetBudgetLimit = vi.fn().mockResolvedValue("budget_1");
const mockRemoveBudget = vi.fn().mockResolvedValue({ removed: true });
const mockCopyBudgets = vi.fn().mockResolvedValue({ copiedCount: 2 });
const mockReorderBudgets = vi.fn().mockResolvedValue({ reordered: 2 });
const mockCreateCategory = vi.fn().mockResolvedValue("cat_new");

let mockBudgetsData: Array<Record<string, unknown>> = [];
let mockSpentMapData: Record<string, number> = {};
let mockTotalsData: Record<string, number> = { totalIncome: 25000, totalExpenses: 3000 };
let mockCategoriesData: Array<Record<string, unknown>> = [];

vi.mock("convex/react", () => ({
  useQuery: (q: unknown) => {
    const name = getFunctionName(q as never);
    if (name === getFunctionName(api.budgets.getBudgets)) return mockBudgetsData;
    if (name === getFunctionName(api.budgets.getSpentPerCategory)) return mockSpentMapData;
    if (name === getFunctionName(api.transactions.getTotals)) return mockTotalsData;
    if (name === getFunctionName(api.categories.list)) return mockCategoriesData;
    return undefined;
  },
  useMutation: (m: unknown) => {
    const name = getFunctionName(m as never);
    if (name === getFunctionName(api.budgets.setBudgetLimit)) return mockSetBudgetLimit;
    if (name === getFunctionName(api.budgets.removeBudget)) return mockRemoveBudget;
    if (name === getFunctionName(api.budgets.copyBudgetsFromPreviousMonth)) return mockCopyBudgets;
    if (name === getFunctionName(api.budgets.reorderBudgets)) return mockReorderBudgets;
    if (name === getFunctionName(api.categories.create)) return mockCreateCategory;
    return vi.fn();
  },
}));

afterEach(() => cleanup());

describe("BudgetPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBudgetsData = [
      {
        _id: "b_1",
        category: "Food & Dining",
        icon: "utensils",
        description: "Groceries, restaurants, snacks",
        monthlyLimit: 5000,
        month: "2026-11",
      },
    ];
    mockSpentMapData = { "Food & Dining": 1200 };
    mockTotalsData = { totalIncome: 25000, totalExpenses: 1200 };
    mockCategoriesData = [
      { _id: "c_1", name: "Food & Dining", value: "Food & Dining", icon: "utensils", description: "Groceries, restaurants, snacks" },
      { _id: "c_2", name: "Transportation", value: "Transportation", icon: "bus", description: "Gas, commute, parking" },
      { _id: "c_3", name: "Rent", value: "Rent", icon: "home", description: "Monthly rent and housing costs" },
      { _id: "c_4", name: "Savings", value: "Savings", icon: "piggy-bank", isProtected: true },
    ];
  });

  it("renders budgeted categories and places unbudgeted categories in a collapsed 'No limit set' group without a Save Changes button", () => {
    render(<BudgetPage />);

    // No Save Changes button
    expect(screen.queryByRole("button", { name: /Save Changes/i })).not.toBeInTheDocument();

    // Budgeted category is visible immediately (both in the row and in the radial ring legend)
    expect(screen.getAllByText("Food & Dining").length).toBeGreaterThan(0);
    const foodInput = screen.getByLabelText("Food & Dining monthly limit") as HTMLInputElement;
    expect(foodInput.value).toBe("5000");

    // Unbudgeted categories (Transportation, Rent) are inside collapsed group (Savings is excluded)
    const toggleBtn = screen.getByRole("button", { name: /No limit set \(2\)/i });
    expect(toggleBtn).toBeInTheDocument();
    expect(screen.queryByText("Transportation")).not.toBeInTheDocument();

    // Expanding shows unbudgeted categories
    fireEvent.click(toggleBtn);
    expect(screen.getByText("Transportation")).toBeInTheDocument();
    expect(screen.getByText("Rent")).toBeInTheDocument();
  });

  it("saves immediately on blur or Enter and rejects zero/invalid limits with inline error", async () => {
    render(<BudgetPage />);

    const foodInput = screen.getByLabelText("Food & Dining monthly limit");

    // Enter 0 -> shows inline error and does NOT call setBudgetLimit
    fireEvent.change(foodInput, { target: { value: "0" } });
    fireEvent.blur(foodInput);

    expect(screen.getByText(/Budget must be greater than ₱0/i)).toBeInTheDocument();
    expect(mockSetBudgetLimit).not.toHaveBeenCalled();

    // Enter valid limit 6500 and blur -> calls setBudgetLimit
    fireEvent.change(foodInput, { target: { value: "6500" } });
    fireEvent.blur(foodInput);

    await waitFor(() => {
      expect(mockSetBudgetLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "Food & Dining",
          monthlyLimit: 6500,
        })
      );
    });
  });

  it("removes a budget row immediately, shows an Undo toast, and restores the budget when Undo is clicked", async () => {
    render(<BudgetPage />);

    const deleteBtn = screen.getByRole("button", { name: "Delete Food & Dining budget" });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(mockRemoveBudget).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "Food & Dining",
        })
      );
    });

    // Undo toast appears
    expect(await screen.findByText(/Removed Food & Dining budget\./i)).toBeInTheDocument();
    const undoBtn = screen.getByRole("button", { name: /Undo/i });
    fireEvent.click(undoBtn);

    await waitFor(() => {
      expect(mockSetBudgetLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "Food & Dining",
          monthlyLimit: 5000,
        })
      );
    });
  });

  it("shows empty state and copies previous month budgets when 'Copy last month' is clicked", async () => {
    mockBudgetsData = [];
    render(<BudgetPage />);

    expect(screen.getByText(/No budgets set for this month\./i)).toBeInTheDocument();
    const copyBtn = screen.getByRole("button", { name: /Copy last month/i });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(mockCopyBudgets).toHaveBeenCalledTimes(1);
    });
  });

  it("calls setBudgetLimit exactly once when pressing Enter on a focused limit input", async () => {
    render(<BudgetPage />);

    const foodInput = screen.getByLabelText("Food & Dining monthly limit") as HTMLInputElement;
    foodInput.focus();
    fireEvent.change(foodInput, { target: { value: "7200" } });
    fireEvent.keyDown(foodInput, { key: "Enter" });

    await waitFor(() => {
      expect(mockSetBudgetLimit).toHaveBeenCalled();
    });
    expect(mockSetBudgetLimit).toHaveBeenCalledTimes(1);
  });

  it("matches spentMap amounts case-insensitively when budget category casing differs from transaction category", () => {
    mockBudgetsData = [
      {
        _id: "b_1",
        category: "food & dining",
        icon: "utensils",
        monthlyLimit: 5000,
        month: "2026-11",
      },
    ];
    mockSpentMapData = { "Food & Dining": 1250 };

    render(<BudgetPage />);
    expect(screen.getAllByText(/Spent ₱1,250/i).length).toBeGreaterThan(0);
  });

  it("renders the compact radial summary header above the Monarch-style Budget table and supports color customization and row reordering", async () => {
    mockBudgetsData = [
      {
        _id: "b_1",
        category: "Food & Dining",
        icon: "utensils",
        monthlyLimit: 5000,
        month: "2026-11",
      },
      {
        _id: "b_2",
        category: "Transportation",
        icon: "bus",
        monthlyLimit: 3000,
        month: "2026-11",
      },
    ];

    render(<BudgetPage />);

    const mobileBar = screen.getByTestId("budget-mobile-sticky-bar");
    const centerCircle = screen.getByTestId("budget-center-circle");
    const table = screen.getByTestId("budget-table");

    expect(mobileBar).toBeInTheDocument();
    expect(centerCircle).toBeInTheDocument();
    expect(table).toHaveTextContent("Category");
    expect(table).toHaveTextContent("Budgeted");
    expect(table).toHaveTextContent("Actual");
    expect(table).toHaveTextContent("Remaining");
    expect(table).toHaveTextContent("Progress");
    expect(table).toHaveTextContent("Food & Dining");
    expect(table).toHaveTextContent("Transportation");

    // Open color swatch picker for Food & Dining and select Royal Violet (#7c3aed)
    const colorTrigger = screen.getByRole("button", {
      name: "Customize Food & Dining color",
    });
    fireEvent.click(colorTrigger);

    const violetSwatch = screen.getByRole("button", {
      name: "Set Food & Dining color to Royal Violet",
    });
    fireEvent.click(violetSwatch);

    await waitFor(() => {
      expect(mockSetBudgetLimit).toHaveBeenCalledWith(
        expect.objectContaining({
          category: "Food & Dining",
          color: "#7c3aed",
          monthlyLimit: 5000,
        })
      );
    });

    // Reorder categories inside the Budget table via move down button
    const moveDownBtn = screen.getByRole("button", {
      name: "Move Food & Dining down",
    });
    fireEvent.click(moveDownBtn);

    await waitFor(() => {
      const rows = table.querySelectorAll("[data-category]");
      expect(rows[0]).toHaveAttribute("data-category", "Transportation");
      expect(rows[1]).toHaveAttribute("data-category", "Food & Dining");
    });

    // Live drag-and-drop: dragging Transportation over Food & Dining slides it back immediately on dragEnter
    const transCard = screen.getByTestId("budget-card-Transportation");
    const foodCard = screen.getByTestId("budget-card-Food & Dining");

    fireEvent.dragStart(transCard);
    fireEvent.dragEnter(foodCard);

    await waitFor(() => {
      const rows = table.querySelectorAll("[data-category]");
      expect(rows[0]).toHaveAttribute("data-category", "Food & Dining");
      expect(rows[1]).toHaveAttribute("data-category", "Transportation");
      expect(screen.getByTestId("budget-card-Food & Dining")).toHaveAttribute(
        "data-slide",
        "up"
      );
    });

    fireEvent.drop(foodCard);
  });
});
