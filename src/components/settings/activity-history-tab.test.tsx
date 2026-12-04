import "@testing-library/jest-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ActivityHistoryTab } from "./activity-history-tab";

const mockUsePaginatedQuery = vi.fn();

vi.mock("convex/react", () => ({
  usePaginatedQuery: (...args: unknown[]) => mockUsePaginatedQuery(...args),
}));

afterEach(() => cleanup());

describe("ActivityHistoryTab", () => {
  it("renders activity history rows and switches entity filters", () => {
    mockUsePaginatedQuery.mockReturnValue({
      results: [
        {
          _id: "log_1",
          entityType: "category",
          action: "create",
          summary: 'Created expense category "Pet Care"',
          createdAt: "2026-11-22T04:00:00.000Z",
        },
      ],
      status: "Exhausted",
      loadMore: vi.fn(),
    });

    render(<ActivityHistoryTab />);
    expect(screen.getByText('Created expense category "Pet Care"')).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Goals" }));
    expect(mockUsePaginatedQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      { entityType: "goal" },
      { initialNumItems: 20 }
    );
  });
});
