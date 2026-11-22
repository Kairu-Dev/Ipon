import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { OnboardingSheet } from "./onboarding-sheet";

const mockUseQuery = vi.fn();
const mockCompleteOnboarding = vi.fn().mockResolvedValue("users_1");

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: () => mockCompleteOnboarding,
}));

afterEach(() => cleanup());

describe("OnboardingSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does NOT render for existing users without onboardingStatus", () => {
    mockUseQuery.mockReturnValue({ _id: "users_old", name: "Existing" });
    render(<OnboardingSheet />);
    expect(screen.queryByText(/Welcome to Ipon!/i)).not.toBeInTheDocument();
  });

  it("does NOT render when onboardingStatus is done", () => {
    mockUseQuery.mockReturnValue({
      _id: "users_done",
      name: "Done User",
      onboardingStatus: "done",
    });
    render(<OnboardingSheet />);
    expect(screen.queryByText(/Welcome to Ipon!/i)).not.toBeInTheDocument();
  });

  it("renders for new sign-up with onboardingStatus === pending and supports skipping", () => {
    mockUseQuery.mockReturnValue({
      _id: "users_new",
      name: "New User",
      onboardingStatus: "pending",
    });
    render(<OnboardingSheet />);
    expect(screen.getByText(/Welcome to Ipon!/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /skip setup/i }));
    expect(mockCompleteOnboarding).toHaveBeenCalled();
  });

  it("walks through all 3 steps and completes onboarding", () => {
    mockUseQuery.mockReturnValue({
      _id: "users_new",
      name: "New User",
      onboardingStatus: "pending",
    });
    render(<OnboardingSheet />);

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole("button", { name: "Maya" }));
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/Set a Quick Starter Target/i)).toBeInTheDocument();

    // Step 2 -> Step 3
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/You're All Set!/i)).toBeInTheDocument();

    // Finish
    fireEvent.click(screen.getByRole("button", { name: /Go to Dashboard/i }));
    expect(mockCompleteOnboarding).toHaveBeenCalledWith({
      paydayCycle: "1st & 15th",
      defaultPaymentMethod: "Maya",
    });
  });
});
