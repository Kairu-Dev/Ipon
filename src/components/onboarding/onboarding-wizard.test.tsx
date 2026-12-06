import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { OnboardingWizard } from "./onboarding-wizard";
import { getOnboardingDraftKey } from "./use-onboarding-draft";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockQueries = new Map<string, unknown>();
const mockMutationFns = new Map<string, ReturnType<typeof vi.fn>>();

vi.mock("convex/react", () => ({
  useQuery: (ref: unknown) => {
    const key = String(ref);
    return mockQueries.get(key);
  },
  useMutation: (ref: unknown) => {
    const key = String(ref);
    if (!mockMutationFns.has(key)) {
      mockMutationFns.set(key, vi.fn().mockResolvedValue("custom_preset_1"));
    }
    return mockMutationFns.get(key);
  },
}));

vi.mock("@convex/_generated/api", () => ({
  api: {
    users: {
      getCurrentUser: "users.getCurrentUser",
      completeOnboarding: "users.completeOnboarding",
    },
    paymentMethods: {
      list: "paymentMethods.list",
      ensureDefaults: "paymentMethods.ensureDefaults",
      setOpeningBalance: "paymentMethods.setOpeningBalance",
    },
    categories: {
      list: "categories.list",
      ensureDefaults: "categories.ensureDefaults",
      create: "categories.create",
      update: "categories.update",
    },
    presets: {
      listGallery: "presets.listGallery",
      ensureStarterPresets: "presets.ensureStarterPresets",
      createCustomPreset: "presets.createCustomPreset",
      applyPresetToMonth: "presets.applyPresetToMonth",
    },
    goals: {
      getGoals: "goals.getGoals",
      createGoal: "goals.createGoal",
    },
  },
}));

describe("OnboardingWizard", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPush.mockReset();
    mockQueries.clear();
    mockMutationFns.clear();

    mockQueries.set("users.getCurrentUser", {
      _id: "user_1",
      onboardingStatus: "pending",
    });
    mockQueries.set("paymentMethods.list", [
      { _id: "pm_gcash", name: "GCash" },
      { _id: "pm_cash", name: "Cash" },
    ]);
    mockQueries.set("categories.list", [
      { _id: "cat_food", name: "Food & Dining", icon: "utensils", bucket: "need" },
      { _id: "cat_shop", name: "Shopping", icon: "shopping-bag", bucket: "want" },
    ]);
    mockQueries.set("presets.listGallery", {
      items: [
        {
          _id: "preset_503020",
          slug: "balanced-50-30-20",
          name: "Balanced 50/30/20",
          description: "Classic split",
          method: "percent",
          tier: "A",
          provenance: "Warren & Tyagi",
          buckets: [
            { key: "need", label: "Needs", kind: "need", pct: 50, categories: ["Food & Dining"], color: "#006b2c", icon: "home" },
            { key: "want", label: "Wants", kind: "want", pct: 30, categories: ["Shopping"], color: "#d97706", icon: "sparkles" },
            { key: "save", label: "Savings", kind: "save", pct: 20, categories: ["Savings"], color: "#2563eb", icon: "piggy-bank" },
          ],
          rules: { basis: "net_income" },
        },
      ],
      myPresets: [],
    });
    mockQueries.set("goals.getGoals", []);
  });

  it("skips setup cleanly, clears draft, and navigates to dashboard without writing budgets or goals", async () => {
    window.localStorage.setItem(
      getOnboardingDraftKey("user_1"),
      JSON.stringify({ step: 2, plannedNetIncome: "25000" })
    );

    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /skip setup/i }));

    await waitFor(() => {
      expect(mockMutationFns.get("users.completeOnboarding")).toHaveBeenCalledWith({});
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    });

    expect(window.localStorage.getItem(getOnboardingDraftKey("user_1"))).toBeNull();
    expect(mockMutationFns.get("presets.applyPresetToMonth")).not.toHaveBeenCalled();
    expect(mockMutationFns.get("goals.createGoal")).not.toHaveBeenCalled();
  });

  it("applies PH Gross-to-Net helper estimate and blocks Continue until net income is positive", () => {
    render(<OnboardingWizard />);

    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/how do you get paid/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/positive monthly amount/i);

    fireEvent.click(
      screen.getByRole("button", { name: /calculate from gross salary/i })
    );
    fireEvent.change(screen.getByLabelText(/monthly gross salary/i), {
      target: { value: "25000" },
    });
    fireEvent.click(screen.getByRole("button", { name: /use this net pay/i }));

    expect(
      (screen.getByLabelText(/monthly take-home pay/i) as HTMLInputElement).value
    ).toBe("22925");
  });

  // onboarding-qa-fixes: Step 2 student defaults, plain-language copy, and hidden PH deductions
  it("tailors Step 2 copy, sets Weekly cycle, and hides PH deductions when Student / Allowance is selected", () => {
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(
      screen.getByRole("button", { name: /calculate from gross salary/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /student \/ allowance/i }));

    expect(
      screen.queryByRole("button", { name: /calculate from gross salary/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText(/monthly allowance \/ budget/i)
    ).toBeInTheDocument();
    expect(
      (screen.getByLabelText(/allowance schedule/i) as HTMLSelectElement).value
    ).toBe("Weekly");
  });

  // onboarding-qa-fixes: Step 4 places starter plan cards above bucket sliders to prevent scroll jumps
  it("renders Other Starter Plans above Customize Bucket Percentages in Step 4", () => {
    window.localStorage.setItem(
      getOnboardingDraftKey("user_1"),
      JSON.stringify({
        step: 4,
        plannedNetIncome: "30000",
        selectedPresetSlug: "balanced-50-30-20",
        customBuckets: [
          { key: "need", label: "Needs", kind: "need", pct: 50, categories: ["Food & Dining"], color: "#006b2c", icon: "home" },
          { key: "want", label: "Wants", kind: "want", pct: 30, categories: ["Shopping"], color: "#d97706", icon: "sparkles" },
          { key: "save", label: "Savings", kind: "save", pct: 20, categories: ["Savings"], color: "#2563eb", icon: "piggy-bank" },
        ],
      })
    );

    render(<OnboardingWizard />);
    const otherPlansHeading = screen.getByRole("heading", { name: /other starter plans/i });
    const customizeHeading = screen.getByRole("heading", { name: /customize bucket percentages/i });

    expect(
      otherPlansHeading.compareDocumentPosition(customizeHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("enforces 100% bucket sum on Step 4 and orchestrates confirm-only mutations on Step 6", async () => {
    window.localStorage.setItem(
      getOnboardingDraftKey("user_1"),
      JSON.stringify({
        step: 4,
        defaultPaymentMethod: "GCash",
        walletOpeningBalances: { GCash: "5000" },
        incomeType: "salaried",
        paydayCycle: "1st & 15th",
        plannedNetIncome: "30000",
        selectedPresetSlug: "balanced-50-30-20",
        customBuckets: [
          { key: "need", label: "Needs", kind: "need", pct: 50, categories: ["Food & Dining"], color: "#006b2c", icon: "home" },
          { key: "want", label: "Wants", kind: "want", pct: 30, categories: ["Shopping"], color: "#d97706", icon: "sparkles" },
          { key: "save", label: "Savings", kind: "save", pct: 20, categories: ["Savings"], color: "#2563eb", icon: "piggy-bank" },
        ],
        isPresetCustomized: false,
        categoryBucketOverrides: {},
        suggestedCategoriesToAdd: [],
        createEmergencyGoal: true,
        emergencyFundMonths: 1,
        emergencyGoalName: "Emergency Fund",
        emergencyGoalTarget: "15000",
      })
    );

    render(<OnboardingWizard />);

    // Adjust slider so total != 100% -> Continue disabled
    const needsSlider = screen.getByLabelText(/needs percentage/i);
    fireEvent.change(needsSlider, { target: { value: "60" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/must total 100%/i);
    expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();

    // Restore total to 100% -> Continue enabled
    const wantsSlider = screen.getByLabelText(/wants percentage/i);
    fireEvent.change(wantsSlider, { target: { value: "20" } });
    expect(screen.getByRole("button", { name: /continue/i })).not.toBeDisabled();

    // Advance Step 4 -> 5 -> 6
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));

    // Nothing persisted yet
    expect(mockMutationFns.get("paymentMethods.setOpeningBalance")).not.toHaveBeenCalled();
    expect(mockMutationFns.get("users.completeOnboarding")).not.toHaveBeenCalled();

    // Confirm on Step 6
    fireEvent.click(screen.getByRole("button", { name: /confirm & apply my plan/i }));

    await waitFor(() => {
      expect(mockMutationFns.get("paymentMethods.setOpeningBalance")).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "pm_gcash",
          openingBalance: 5000,
        })
      );
      expect(mockMutationFns.get("presets.createCustomPreset")).toHaveBeenCalled();
      expect(mockMutationFns.get("presets.applyPresetToMonth")).toHaveBeenCalledWith(
        expect.objectContaining({
          presetId: "custom_preset_1",
          netIncomeOverride: 30000,
        })
      );
      expect(mockMutationFns.get("goals.createGoal")).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Emergency Fund",
          targetAmount: 15000,
        })
      );
      expect(mockMutationFns.get("users.completeOnboarding")).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultPaymentMethod: "GCash",
          incomeType: "salaried",
          plannedNetIncome: 30000,
        })
      );
    });

    expect(screen.getByTestId("onboarding-success-toast")).toHaveTextContent(
      /your ipon plan is saved and ready/i
    );
    expect(screen.getByText(/your ipon plan is ready/i)).toBeInTheDocument();
  });

  // onboarding-journey-v2: F3 skip failure surfaces alert without unhandled rejection
  it("shows an error alert if Skip setup fails", async () => {
    const failingComplete = vi.fn().mockRejectedValueOnce(new Error("Network offline"));
    mockMutationFns.set("users.completeOnboarding", failingComplete);

    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /skip setup/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/network offline/i);
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  // onboarding-journey-v2: F4 retry after partial failure does not duplicate custom preset or goal
  it("does not duplicate custom preset or goal when retrying Confirm after a partial failure", async () => {
    window.localStorage.setItem(
      getOnboardingDraftKey("user_1"),
      JSON.stringify({
        step: 6,
        defaultPaymentMethod: "GCash",
        walletOpeningBalances: {},
        incomeType: "salaried",
        paydayCycle: "1st & 15th",
        plannedNetIncome: "30000",
        selectedPresetSlug: "balanced-50-30-20",
        customBuckets: [
          { key: "need", label: "Needs", kind: "need", pct: 60, categories: ["Food & Dining"], color: "#006b2c", icon: "home" },
          { key: "want", label: "Wants", kind: "want", pct: 20, categories: ["Shopping"], color: "#d97706", icon: "sparkles" },
          { key: "save", label: "Savings", kind: "save", pct: 20, categories: ["Savings"], color: "#2563eb", icon: "piggy-bank" },
        ],
        isPresetCustomized: true,
        categoryBucketOverrides: {},
        suggestedCategoriesToAdd: [],
        createEmergencyGoal: true,
        emergencyFundMonths: 1,
        emergencyGoalName: "Emergency Fund",
        emergencyGoalTarget: "15000",
      })
    );

    const completeMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Temporary server error"))
      .mockResolvedValueOnce("user_1");
    mockMutationFns.set("users.completeOnboarding", completeMock);

    render(<OnboardingWizard />);

    fireEvent.click(screen.getByRole("button", { name: /confirm & apply my plan/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/temporary server error/i);
    });

    fireEvent.click(screen.getByRole("button", { name: /confirm & apply my plan/i }));
    await waitFor(() => {
      expect(screen.getByText(/your ipon plan is ready/i)).toBeInTheDocument();
    });

    expect(mockMutationFns.get("presets.createCustomPreset")).toHaveBeenCalledTimes(1);
    expect(mockMutationFns.get("goals.createGoal")).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledTimes(2);
  });

  it("applies directional GSAP step transitions when motion is enabled and bypasses under prefers-reduced-motion", async () => {
    const gsap = (await import("gsap")).default;
    const fromToSpy = vi.spyOn(gsap, "fromTo");

    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
    } as MediaQueryList);

    render(<OnboardingWizard />);
    expect(screen.getByTestId("onboarding-progress-segment-1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(fromToSpy).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ x: 24, opacity: 0 }),
      expect.objectContaining({ x: 0, opacity: 1 })
    );

    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(fromToSpy).toHaveBeenLastCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ x: -24, opacity: 0 }),
      expect.objectContaining({ x: 0, opacity: 1 })
    );

    fromToSpy.mockClear();
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);

    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(fromToSpy).not.toHaveBeenCalled();
  });
});
