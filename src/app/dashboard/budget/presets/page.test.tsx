import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BudgetPresetsPage from "./page";
import { useMutation, useQuery } from "convex/react";
import { STARTER_PRESETS } from "@/lib/budget-presets";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const featuredPresetDoc = {
  _id: "preset_balanced",
  _creationTime: 1000,
  ...STARTER_PRESETS[0],
  visibility: "system" as const,
  version: 1,
  usageCount: 12,
  upvotes: 0,
  downvotes: 0,
  score: 0,
  wilsonScore: 0,
  isAutoHidden: false,
  createdAt: "2026-11-30T00:00:00.000Z",
  updatedAt: "2026-11-30T00:00:00.000Z",
  isOwner: false,
  myVote: null,
};

const communityPresetDoc = {
  _id: "preset_community_1",
  _creationTime: 2000,
  slug: "manila-dev-split",
  name: "Manila Dev Split",
  description: "Balanced split for Manila tech workers.",
  authorHandle: "kuya_dev",
  method: "percent" as const,
  tier: "community" as const,
  buckets: STARTER_PRESETS[0].buckets,
  visibility: "public" as const,
  shareCode: "abc123def456",
  version: 1,
  usageCount: 8,
  upvotes: 14,
  downvotes: 1,
  score: 13,
  wilsonScore: 0.72,
  isAutoHidden: false,
  createdAt: "2026-11-30T01:00:00.000Z",
  updatedAt: "2026-11-30T01:00:00.000Z",
  isOwner: false,
  myVote: null,
};

describe("BudgetPresetsPage", () => {
  const mockMutation = vi.fn().mockResolvedValue({
    appliedCount: 5,
    totalAllocated: 40000,
    savingsTarget: 8000,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useMutation).mockReturnValue(mockMutation as never);

    vi.mocked(useQuery).mockImplementation((_ref: unknown, args?: unknown) => {
      if (args === "skip") {
        return undefined as never;
      }
      if (args && typeof args === "object" && "tab" in args) {
        const tab = (args as { tab: string }).tab;
        if (tab === "featured") {
          return { items: [featuredPresetDoc], myPresets: [] } as never;
        }
        return { items: [communityPresetDoc], myPresets: [] } as never;
      }
      if (args && typeof args === "object" && "shareCode" in args) {
        return null as never;
      }
      // getCurrentUser / getActivePreset
      return {
        _id: "users_1",
        plannedNetIncome: 40000,
        activePresetId: undefined,
      } as never;
    });
  });

  it("renders featured presets with live peso preview scaled from plannedNetIncome", async () => {
    render(<BudgetPresetsPage />);

    expect(screen.getByText("Budget Plans & Presets")).toBeTruthy();
    expect(screen.getByText("Balanced 50/30/20")).toBeTruthy();
    // 50% of 40,000 = ₱20,000, 30% = ₱12,000, 20% = ₱8,000
    expect(screen.getByText(/₱20,000/)).toBeTruthy();
    expect(screen.getByText(/₱12,000/)).toBeTruthy();
    expect(screen.getByText(/₱8,000/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Apply to Budget/i }));
    await waitFor(() => {
      expect(mockMutation).toHaveBeenCalledWith(
        expect.objectContaining({
          presetId: "preset_balanced",
          netIncomeOverride: 40000,
        })
      );
    });
  });

  it("renders Community Gallery with vote buttons and zero comment inputs", async () => {
    render(<BudgetPresetsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /Community Gallery/i }));

    expect(screen.getByText("Manila Dev Split")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Upvote preset/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Downvote preset/i })).toBeTruthy();
    // Strictly zero comments UI
    expect(screen.queryByPlaceholderText(/comment/i)).toBeNull();
    expect(screen.queryByText(/comments/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Upvote preset/i }));
    await waitFor(() => {
      expect(mockMutation).toHaveBeenCalledWith({
        presetId: "preset_community_1",
        value: 1,
      });
    });
  });

  it("validates 100% bucket total in Create Custom tab before saving", async () => {
    render(<BudgetPresetsPage />);

    fireEvent.click(screen.getByRole("tab", { name: /Create Custom/i }));

    const titleInput = screen.getByLabelText(/Preset Title/i);
    const descInput = screen.getByLabelText(/Short Description/i);
    fireEvent.change(titleInput, { target: { value: "My Custom Plan" } });
    fireEvent.change(descInput, { target: { value: "Clean custom plan for PH bills." } });

    fireEvent.click(screen.getByRole("button", { name: /Save Private Preset/i }));
    await waitFor(() => {
      expect(mockMutation).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "My Custom Plan",
          description: "Clean custom plan for PH bills.",
        })
      );
    });
  });

  it("uses lossless largest-remainder peso preview, isolates Fork vs Apply busy state, and exposes Make Private", async () => {
    let resolveFork!: () => void;
    mockMutation.mockImplementationOnce(() => Promise.resolve({})) // ensureStarterPresets
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFork = () => resolve("forked_id");
          })
      );

    vi.mocked(useQuery).mockImplementation((_ref: unknown, args?: unknown) => {
      if (args === "skip") return undefined as never;
      if (args && typeof args === "object" && "tab" in args) {
        return {
          items: [featuredPresetDoc],
          myPresets: [{ ...communityPresetDoc, isOwner: true }],
        } as never;
      }
      return {
        _id: "users_1",
        plannedNetIncome: 10005,
        activePresetId: undefined,
      } as never;
    });

    render(<BudgetPresetsPage />);

    // 10,005 split 50/30/20 losslessly = 5,003 + 3,001 + 2,001 (NOT 3,002)
    expect(screen.getByText("₱5,003")).toBeTruthy();
    expect(screen.getByText("₱3,001")).toBeTruthy();
    expect(screen.getByText("₱2,001")).toBeTruthy();

    // Clicking Fork only sets Forking... without flipping Apply into Applying...
    fireEvent.click(screen.getByRole("button", { name: /Fork & Customize/i }));
    expect(screen.getByRole("button", { name: /Forking/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Apply to Budget/i })).toBeTruthy();
    resolveFork();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Make Private/i })).toBeTruthy();
    });
  });
});
