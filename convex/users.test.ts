/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { updatePreferences, ensureUser, completeOnboarding } from "./users";

describe("convex/users updatePreferences", () => {
  it("throws ConvexError when unauthenticated", async () => {
    const ctx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue(null),
      },
      db: {
        query: vi.fn(),
      },
    };

    // @ts-expect-error handler property test
    const handler = updatePreferences._handler || updatePreferences;
    await expect(
      handler(ctx as any, {
        currency: "USD",
        defaultPaymentMethod: "Cash",
        paydayCycle: "Monthly",
        aiSuggestions: false,
      })
    ).rejects.toThrow();
  });

  it("updates user record with new preferences", async () => {
    const mockUser = {
      _id: "users_123",
      clerkId: "clerk_abc",
      name: "Kyle",
      email: "kyle@example.com",
    };

    const patchMock = vi.fn().mockResolvedValue(undefined);

    const ctx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_abc" }),
      },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue(mockUser),
          }),
        }),
        patch: patchMock,
      },
    };

    // @ts-expect-error handler property test
    const handler = updatePreferences._handler || updatePreferences;
    const result = await handler(ctx as any, {
      currency: "USD",
      defaultPaymentMethod: "Maya",
      paydayCycle: "Monthly",
      aiSuggestions: false,
    });

    expect(result).toBe("users_123");
    expect(patchMock).toHaveBeenCalledWith("users_123", {
      currency: "USD",
      defaultPaymentMethod: "Maya",
      paydayCycle: "Monthly",
      aiSuggestions: false,
    });
  });

  it("sets onboardingStatus to pending ONLY on brand new user creation, leaving existing users untouched", async () => {
    const insertMock = vi.fn().mockResolvedValue("users_new");
    const patchMock = vi.fn().mockResolvedValue(undefined);

    // 1. New user sign-up
    const newCtx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue({
          subject: "clerk_new",
          name: "Newbie",
          email: "new@example.com",
        }),
      },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue(null),
          }),
        }),
        insert: insertMock,
        patch: patchMock,
      },
    };

    // @ts-expect-error handler property test
    const ensureHandler = ensureUser._handler || ensureUser;
    await ensureHandler(newCtx as any, {});

    expect(insertMock).toHaveBeenCalledWith("users", {
      clerkId: "clerk_new",
      name: "Newbie",
      email: "new@example.com",
      onboardingStatus: "pending",
    });

    // 2. Existing user login (no onboardingStatus field on their record)
    const existingCtx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue({
          subject: "clerk_old",
          name: "Veteran",
          email: "vet@example.com",
        }),
      },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue({
              _id: "users_old",
              clerkId: "clerk_old",
              name: "Veteran",
              email: "vet@example.com",
            }),
          }),
        }),
        insert: insertMock,
        patch: patchMock,
      },
    };

    const existingId = await ensureHandler(existingCtx as any, {});
    expect(existingId).toBe("users_old");
    expect(patchMock).not.toHaveBeenCalled();
  });

  it("completeOnboarding marks onboardingStatus as done and saves initial preferences", async () => {
    const patchMock = vi.fn().mockResolvedValue(undefined);
    const ctx = {
      auth: {
        getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_new" }),
      },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue({
              _id: "users_new",
              clerkId: "clerk_new",
              onboardingStatus: "pending",
            }),
          }),
        }),
        patch: patchMock,
        insert: vi.fn().mockResolvedValue("log_1"),
      },
    };

    // @ts-expect-error handler property test
    const completeHandler = completeOnboarding._handler || completeOnboarding;
    await completeHandler(ctx as any, {
      defaultPaymentMethod: "GCash",
      paydayCycle: "1st & 15th",
    });

    expect(patchMock).toHaveBeenCalledWith("users_new", {
      onboardingStatus: "done",
      defaultPaymentMethod: "GCash",
      paydayCycle: "1st & 15th",
    });
  });

  it("persists plannedNetIncome, grossMonthlyIncome, and monthlyDebtPayments in updatePreferences and rejects negatives", async () => {
    const patchMock = vi.fn().mockResolvedValue(undefined);
    const ctx = {
      auth: { getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_abc" }) },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue({ _id: "users_123", clerkId: "clerk_abc" }),
          }),
        }),
        patch: patchMock,
        insert: vi.fn().mockResolvedValue("log_1"),
      },
    };

    // @ts-expect-error handler property test
    const handler = updatePreferences._handler || updatePreferences;
    await handler(ctx as any, {
      plannedNetIncome: 40000,
      grossMonthlyIncome: 48000,
      monthlyDebtPayments: 5000,
    });

    expect(patchMock).toHaveBeenCalledWith("users_123", {
      plannedNetIncome: 40000,
      grossMonthlyIncome: 48000,
      monthlyDebtPayments: 5000,
    });

    await expect(
      handler(ctx as any, { plannedNetIncome: -1000 })
    ).rejects.toThrow(/non-negative/i);
  });

  it("completeOnboarding persists incomeType, plannedNetIncome, grossMonthlyIncome, and monthlyDebtPayments and rejects negatives", async () => {
    const patchMock = vi.fn().mockResolvedValue(undefined);
    const ctx = {
      auth: { getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_new2" }) },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue({
              _id: "users_new2",
              clerkId: "clerk_new2",
              onboardingStatus: "pending",
            }),
          }),
        }),
        patch: patchMock,
        insert: vi.fn().mockResolvedValue("log_2"),
      },
    };

    // @ts-expect-error handler property test
    const completeHandler = completeOnboarding._handler || completeOnboarding;
    await completeHandler(ctx as any, {
      defaultPaymentMethod: "GCash",
      paydayCycle: "1st & 15th",
      incomeType: "salaried",
      plannedNetIncome: 32000,
      grossMonthlyIncome: 38000,
      monthlyDebtPayments: 2500,
    });

    expect(patchMock).toHaveBeenCalledWith("users_new2", {
      onboardingStatus: "done",
      defaultPaymentMethod: "GCash",
      paydayCycle: "1st & 15th",
      incomeType: "salaried",
      plannedNetIncome: 32000,
      grossMonthlyIncome: 38000,
      monthlyDebtPayments: 2500,
    });

    await expect(
      completeHandler(ctx as any, { plannedNetIncome: -500 })
    ).rejects.toThrow(/non-negative/i);
  });

  it("updatePreferences persists incomeType", async () => {
    const patchMock = vi.fn().mockResolvedValue(undefined);
    const ctx = {
      auth: { getUserIdentity: vi.fn().mockResolvedValue({ subject: "clerk_abc" }) },
      db: {
        query: vi.fn().mockReturnValue({
          withIndex: vi.fn().mockReturnValue({
            unique: vi.fn().mockResolvedValue({ _id: "users_123", clerkId: "clerk_abc" }),
          }),
        }),
        patch: patchMock,
        insert: vi.fn().mockResolvedValue("log_3"),
      },
    };

    // @ts-expect-error handler property test
    const handler = updatePreferences._handler || updatePreferences;
    await handler(ctx as any, { incomeType: "freelance" });

    expect(patchMock).toHaveBeenCalledWith("users_123", {
      incomeType: "freelance",
    });
  });
});
