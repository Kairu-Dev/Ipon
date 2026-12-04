import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { OnboardingRedirect } from "./onboarding-redirect";

const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

let mockCurrentUser: { onboardingStatus?: "pending" | "done" } | null | undefined = null;

vi.mock("convex/react", () => ({
  useQuery: () => mockCurrentUser,
}));

vi.mock("@convex/_generated/api", () => ({
  api: {
    users: {
      getCurrentUser: "users.getCurrentUser",
    },
  },
}));

describe("OnboardingRedirect", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockCurrentUser = null;
  });

  it("redirects to /onboarding when onboardingStatus is pending", async () => {
    mockCurrentUser = { onboardingStatus: "pending" };
    render(<OnboardingRedirect />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/onboarding");
    });
  });

  it("does NOT redirect when onboardingStatus is undefined (existing user)", () => {
    mockCurrentUser = {};
    render(<OnboardingRedirect />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("does NOT redirect when onboardingStatus is done", () => {
    mockCurrentUser = { onboardingStatus: "done" };
    render(<OnboardingRedirect />);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
