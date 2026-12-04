import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { StrictMode, createElement, type ReactNode } from "react";
import { useEnsureUser } from "./use-ensure-user";

const mockUseConvexAuth = vi.fn();
const mockEnsureUser = vi.fn();
const mockEnsureCategories = vi.fn();
const mockEnsurePaymentMethods = vi.fn();

vi.mock("convex/react", () => ({
  useConvexAuth: () => mockUseConvexAuth(),
  useMutation: (ref: string) => {
    if (ref === "users.ensureUser") return mockEnsureUser;
    if (ref === "categories.ensureDefaults") return mockEnsureCategories;
    if (ref === "paymentMethods.ensureDefaults") return mockEnsurePaymentMethods;
    return vi.fn();
  },
}));

vi.mock("../../convex/_generated/api", () => ({
  api: {
    users: { ensureUser: "users.ensureUser" },
    categories: { ensureDefaults: "categories.ensureDefaults" },
    paymentMethods: { ensureDefaults: "paymentMethods.ensureDefaults" },
  },
}));

function strictWrapper({ children }: { children: ReactNode }) {
  return createElement(StrictMode, null, children);
}

describe("useEnsureUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockEnsureUser.mockResolvedValue("user_123");
    mockEnsureCategories.mockResolvedValue(undefined);
    mockEnsurePaymentMethods.mockResolvedValue(undefined);
  });

  // onboarding-qa-fixes: cleanup while in-flight (StrictMode or auth hydration bounce) must not deadlock syncedRef
  it("resolves isReady=true when auth hydration toggles while ensureUser is in-flight", async () => {
    const resolvers: Array<(value: string) => void> = [];
    mockEnsureUser.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve);
        })
    );

    const { result, rerender } = renderHook(() => useEnsureUser(), {
      wrapper: strictWrapper,
    });

    await waitFor(() => {
      expect(resolvers.length).toBeGreaterThanOrEqual(1);
    });

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: true });
    rerender();

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    rerender();

    await waitFor(() => {
      expect(resolvers.length).toBeGreaterThanOrEqual(2);
    });

    await act(async () => {
      for (const resolve of resolvers) {
        resolve("user_123");
      }
    });

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });
    expect(result.current.userId).toBe("user_123");
    expect(result.current.error).toBeNull();
  });

  // onboarding-qa-fixes: allows manual retry after a transient failure
  it("exposes error and recovers when retry() is called", async () => {
    mockEnsureUser
      .mockRejectedValueOnce(new Error("Temporary auth sync failure"))
      .mockResolvedValueOnce("user_456");

    const { result } = renderHook(() => useEnsureUser());

    await waitFor(() => {
      expect(result.current.error?.message).toBe("Temporary auth sync failure");
    });
    expect(result.current.isReady).toBe(false);

    act(() => {
      result.current.retry();
    });

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });
    expect(result.current.userId).toBe("user_456");
    expect(result.current.error).toBeNull();
  });
});
