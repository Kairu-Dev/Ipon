import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { TransactionRow } from "./transaction-row";
import { TransactionList } from "./transaction-list";
import { Doc, Id } from "@convex/_generated/dataModel";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockDeleteTransaction = vi.fn().mockResolvedValue(undefined);
const mockBulkDeleteTransactions = vi.fn().mockResolvedValue({
  deletedCount: 1,
  deletedSnapshots: [],
});
const mockAddTransaction = vi.fn().mockResolvedValue("tx_restored");
const mockLoadMore = vi.fn();
let mockPaginationStatus: "Exhausted" | "CanLoadMore" = "Exhausted";
let lastPaginatedArgs: Record<string, unknown> = {};

const sampleTx: Doc<"transactions"> = {
  _id: "tx_1" as Id<"transactions">,
  _creationTime: 1000,
  userId: "user_1" as Id<"users">,
  type: "expense",
  title: "Jollibee Lunch",
  amount: 220,
  category: "Food & Dining",
  paymentMethod: "GCash",
  date: "2026-11-22",
  note: "Chickenjoy",
};

const goalLinkedTx: Doc<"transactions"> = {
  _id: "tx_goal" as Id<"transactions">,
  _creationTime: 1001,
  userId: "user_1" as Id<"users">,
  type: "expense",
  title: "Goal Deposit: Laptop",
  amount: 5000,
  category: "Savings",
  paymentMethod: "Main Savings",
  date: "2026-11-22",
  goalId: "goal_1" as Id<"goals">,
};

vi.mock("convex/react", () => ({
  useQuery: () => [],
  usePaginatedQuery: (_q: unknown, args: Record<string, unknown>) => {
    lastPaginatedArgs = args;
    return {
      results: [sampleTx, goalLinkedTx],
      status: mockPaginationStatus,
      loadMore: mockLoadMore,
    };
  },
  useMutation: (m: unknown) => {
    const name = getFunctionName(m as never);
    if (name === getFunctionName(api.transactions.deleteTransaction)) {
      return mockDeleteTransaction;
    }
    if (name === getFunctionName(api.transactions.bulkDeleteTransactions)) {
      return mockBulkDeleteTransactions;
    }
    if (name === getFunctionName(api.transactions.addTransaction)) {
      return mockAddTransaction;
    }
    return vi.fn();
  },
}));

afterEach(() => cleanup());

describe("TransactionRow & TransactionList (Notion Database View)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastPaginatedArgs = {};
    mockPaginationStatus = "Exhausted";
  });

  it("renders Edit and Delete actions on regular rows and replaces them with a 'Managed in Goals' link on goal-linked rows", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const { rerender } = render(
      <TransactionRow transaction={sampleTx} onEdit={onEdit} onDelete={onDelete} />
    );

    expect(screen.getAllByRole("button", { name: /Edit Jollibee Lunch/i })[0]).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Delete Jollibee Lunch/i })[0]).toBeInTheDocument();

    rerender(
      <TransactionRow transaction={goalLinkedTx} onEdit={onEdit} onDelete={onDelete} />
    );

    expect(screen.queryByRole("button", { name: /Edit Goal Deposit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete Goal Deposit/i })).not.toBeInTheDocument();
    const goalLinks = screen.getAllByRole("link", { name: /Managed in Goals/i });
    expect(goalLinks[0]).toHaveAttribute("href", "/dashboard/savings-goals");
  });

  it("deletes a transaction from TransactionList, shows an Undo banner, and restores the transaction when Undo is clicked", async () => {
    render(<TransactionList />);

    fireEvent.click(screen.getAllByRole("button", { name: /Delete Jollibee Lunch/i })[0]);

    await waitFor(() => {
      expect(mockDeleteTransaction).toHaveBeenCalledWith({ id: "tx_1" });
    });

    expect(await screen.findByText(/Deleted "Jollibee Lunch"\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Undo/i }));

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Jollibee Lunch",
          amount: 220,
          category: "Food & Dining",
          paymentMethod: "GCash",
        })
      );
    });
  });

  it("updates query arguments when searching, filtering by date range / wallet, sorting, and toggling Filters visibility", () => {
    render(<TransactionList />);

    // Search input
    const searchInput = screen.getByLabelText(/Search title or note/i);
    fireEvent.change(searchInput, { target: { value: "Chicken" } });
    expect(lastPaginatedArgs.search).toBe("Chicken");

    // Filters bar is open by default; sort select is visible
    const sortSelect = screen.getByLabelText(/Sort by/i);
    fireEvent.change(sortSelect, { target: { value: "amount_desc" } });
    expect(lastPaginatedArgs.sortBy).toBe("amount_desc");

    // Date range
    const fromInput = screen.getByLabelText(/From/i);
    fireEvent.change(fromInput, { target: { value: "2026-11-01" } });
    expect(lastPaginatedArgs.startDate).toBe("2026-11-01");

    // Clicking Filters button collapses the filter drawer on both desktop and mobile
    const filtersBtn = screen.getByRole("button", { name: /^Filters/i });
    fireEvent.click(filtersBtn);
    expect(screen.queryByLabelText(/Sort by/i)).not.toBeInTheDocument();

    // Clicking Filters button again re-opens it
    fireEvent.click(filtersBtn);
    expect(screen.getByLabelText(/Sort by/i)).toBeInTheDocument();
  });

  it("supports selecting transactions via the integrated header checkbox and bulk deleting them with Undo support", async () => {
    render(<TransactionList />);

    const selectAllCheckbox = screen.getByLabelText(/Select All \(1\)/i);
    fireEvent.click(selectAllCheckbox);

    const bulkDeleteBtn = screen.getByRole("button", {
      name: /Delete Selected \(1\)/i,
    });
    fireEvent.click(bulkDeleteBtn);

    await waitFor(() => {
      expect(mockBulkDeleteTransactions).toHaveBeenCalledWith({
        ids: ["tx_1"],
      });
    });

    expect(
      await screen.findByText(/Deleted "Jollibee Lunch"\./i)
    ).toBeInTheDocument();
  });

  it("automatically calls loadMore when the scroll sentinel intersects viewport", () => {
    mockPaginationStatus = "CanLoadMore";
    let observerCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null =
      null;

    const OriginalIntersectionObserver = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = class {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = "";
      thresholds = [];
    } as unknown as typeof IntersectionObserver;

    try {
      render(<TransactionList />);
      expect(screen.getByTestId("infinite-scroll-sentinel")).toBeInTheDocument();
      expect(observerCallback).not.toBeNull();

      observerCallback!([{ isIntersecting: true }]);
      expect(mockLoadMore).toHaveBeenCalledWith(15);
    } finally {
      globalThis.IntersectionObserver = OriginalIntersectionObserver;
    }
  });
});
