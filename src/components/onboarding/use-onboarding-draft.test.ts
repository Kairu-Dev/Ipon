import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useOnboardingDraft, getOnboardingDraftKey } from "./use-onboarding-draft";

describe("useOnboardingDraft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists draft updates to localStorage and restores on remount", () => {
    const { result, unmount } = renderHook(() => useOnboardingDraft("user_1"));

    act(() => {
      result.current.updateDraft({
        step: 2,
        defaultPaymentMethod: "Maya",
        plannedNetIncome: "32000",
      });
    });

    const raw = window.localStorage.getItem(getOnboardingDraftKey("user_1"));
    expect(raw).toBeTruthy();
    unmount();

    const { result: rehydrated } = renderHook(() => useOnboardingDraft("user_1"));
    expect(rehydrated.current.draft.step).toBe(2);
    expect(rehydrated.current.draft.defaultPaymentMethod).toBe("Maya");
    expect(rehydrated.current.draft.plannedNetIncome).toBe("32000");
  });

  it("validates positive net income and 100% bucket sum", () => {
    const { result } = renderHook(() => useOnboardingDraft("user_2"));

    expect(result.current.isNetIncomeValid).toBe(false);

    act(() => {
      result.current.updateDraft({ plannedNetIncome: "25000" });
    });
    expect(result.current.isNetIncomeValid).toBe(true);

    act(() => {
      result.current.updateDraft({
        customBuckets: [
          { key: "need", label: "Needs", kind: "need", pct: 50, categories: [], color: "#111111", icon: "home" },
          { key: "want", label: "Wants", kind: "want", pct: 20, categories: [], color: "#222222", icon: "sparkles" },
        ],
      });
    });
    expect(result.current.bucketPctTotal).toBe(70);
    expect(result.current.isBucketSumValid).toBe(false);

    act(() => {
      result.current.updateDraft({
        customBuckets: [
          { key: "need", label: "Needs", kind: "need", pct: 50, categories: [], color: "#111111", icon: "home" },
          { key: "want", label: "Wants", kind: "want", pct: 30, categories: [], color: "#222222", icon: "sparkles" },
          { key: "save", label: "Save", kind: "save", pct: 20, categories: [], color: "#333333", icon: "piggy-bank" },
        ],
      });
    });
    expect(result.current.bucketPctTotal).toBe(100);
    expect(result.current.isBucketSumValid).toBe(true);
  });

  it("clears draft from state and localStorage on clearDraft", () => {
    const { result } = renderHook(() => useOnboardingDraft("user_3"));

    act(() => {
      result.current.updateDraft({ step: 4, plannedNetIncome: "40000" });
    });
    expect(window.localStorage.getItem(getOnboardingDraftKey("user_3"))).not.toBeNull();

    act(() => {
      result.current.clearDraft();
    });
    expect(window.localStorage.getItem(getOnboardingDraftKey("user_3"))).toBeNull();
    expect(result.current.draft.step).toBe(1);
    expect(result.current.draft.plannedNetIncome).toBe("");
  });
});
