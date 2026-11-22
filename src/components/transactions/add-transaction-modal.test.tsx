import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { AddTransactionModal } from "./add-transaction-modal";
import { useUIStore } from "@/store/ui-store";

const mockSuggestCategory = vi.fn().mockResolvedValue("Food & Dining");

vi.mock("convex/react", () => ({
  useQuery: () => [],
  useMutation: () => vi.fn().mockResolvedValue(undefined),
  useAction: () => mockSuggestCategory,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AddTransactionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.getState().clearStore();
  });

  it("does not schedule a 500ms debounce timer on mount when modal is closed or note is empty", () => {
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(global, "setTimeout");

    render(<AddTransactionModal />);
    expect(setTimeoutSpy).not.toHaveBeenCalledWith(expect.any(Function), 500);
  });
});
