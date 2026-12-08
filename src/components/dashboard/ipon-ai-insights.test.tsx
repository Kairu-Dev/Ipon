import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { IponAIInsights } from "./ipon-ai-insights";
import { useQuery, useAction } from "convex/react";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useAction: vi.fn(),
}));

describe("IponAIInsights", () => {
  const mockGenerateInsight = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockGenerateInsight.mockResolvedValue({ status: "success", content: "{}" });
    vi.mocked(useAction).mockReturnValue(mockGenerateInsight as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces background revalidation with force=false when fingerprint becomes stale while keeping content readable", async () => {
    let resolveAction!: (val: { status: "success"; content: string }) => void;
    mockGenerateInsight.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        })
    );

    vi.mocked(useQuery).mockReturnValue({
      insight: {
        _id: "ins_1",
        content: JSON.stringify({
          alert: "Food spending up 12%",
          detail: "You spent more on dining this week.",
          bullets: ["Cook at home twice this week"],
        }),
        generatedAt: new Date().toISOString(),
        manualRegenCount: 0,
        manualRegenResetAt: "2026-12-08",
        transactionCount: 8,
        dataFingerprint: "old_fp",
      },
      isStale: true,
      isBelowMinimum: false,
      currentFingerprint: "new_fp",
    });

    render(<IponAIInsights />);

    expect(screen.getByText("Food spending up 12%")).toBeTruthy();
    expect(mockGenerateInsight).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1200);
    });

    expect(mockGenerateInsight).toHaveBeenCalledWith({ force: false });
    expect(screen.getByTestId("ai-insights-syncing-badge")).toBeTruthy();
    expect(screen.getByText("Food spending up 12%")).toBeTruthy();

    await act(async () => {
      resolveAction({ status: "success", content: "{}" });
    });

    expect(screen.queryByTestId("ai-insights-syncing-badge")).toBeNull();
  });

  it("renders fallback state without calling generateInsight when below minimum transactions", async () => {
    vi.mocked(useQuery).mockReturnValue({
      insight: null,
      isStale: false,
      isBelowMinimum: true,
      currentFingerprint: "fp_low",
    });

    render(<IponAIInsights />);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText(/Add more transactions/i)).toBeTruthy();
    expect(mockGenerateInsight).not.toHaveBeenCalled();
  });

  it("calls generateInsight with force=true when clicking manual refresh", async () => {
    vi.mocked(useQuery).mockReturnValue({
      insight: {
        _id: "ins_1",
        content: JSON.stringify({
          alert: "Budget steady",
          detail: "Good pace so far.",
          bullets: [],
        }),
        generatedAt: new Date().toISOString(),
        manualRegenCount: 1,
        manualRegenResetAt: new Date().toISOString().slice(0, 10),
        transactionCount: 6,
        dataFingerprint: "same_fp",
      },
      isStale: false,
      isBelowMinimum: false,
      currentFingerprint: "same_fp",
    });

    render(<IponAIInsights />);

    const refreshBtn = screen.getByRole("button", { name: /Refresh insight/i });
    await act(async () => {
      fireEvent.click(refreshBtn);
    });

    expect(mockGenerateInsight).toHaveBeenCalledWith({ force: true });
  });

  it("surfaces inline error feedback when manual refresh fails while an existing insight is displayed", async () => {
    mockGenerateInsight.mockResolvedValueOnce({ status: "rate_limit", content: null });
    vi.mocked(useQuery).mockReturnValue({
      insight: {
        _id: "ins_1",
        content: JSON.stringify({
          alert: "Budget steady",
          detail: "Good pace so far.",
          bullets: [],
        }),
        generatedAt: new Date().toISOString(),
        manualRegenCount: 0,
        manualRegenResetAt: new Date().toISOString().slice(0, 10),
        transactionCount: 6,
        dataFingerprint: "same_fp",
      },
      isStale: false,
      isBelowMinimum: false,
      currentFingerprint: "same_fp",
    });

    render(<IponAIInsights />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Refresh insight/i }));
    });

    expect(screen.getByTestId("ai-insights-inline-error")).toBeTruthy();
    expect(screen.getByText("Budget steady")).toBeTruthy();
  });
});
