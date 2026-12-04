import { describe, it, expect } from "vitest";
import {
  calculateWalletBalances,
  computeReconciliationDelta,
} from "./wallets";

describe("src/lib/finance/wallets", () => {
  it("computes running balance from openingBalance + inflows - outflows across months", () => {
    const wallets = [
      {
        name: "GCash",
        openingBalance: 12500,
        openingBalanceDate: "2026-11-01",
      },
      {
        name: "Cash",
        openingBalance: 2000,
      },
    ];

    const transactions = [
      // Before openingBalanceDate -> ignored for GCash
      {
        type: "expense" as const,
        amount: 999,
        paymentMethod: "GCash",
        date: "2026-10-31",
        category: "Food & Dining",
      },
      // On/after openingBalanceDate -> counted for GCash
      {
        type: "expense" as const,
        amount: 1500,
        paymentMethod: "GCash",
        date: "2026-11-05",
        category: "Food & Dining",
      },
      // Transfer from Cash -> GCash (both affect their respective wallet balances)
      {
        type: "expense" as const,
        amount: 500,
        paymentMethod: "Cash",
        date: "2026-11-10",
        category: "Transfer",
        entryKind: "transfer" as const,
      },
      {
        type: "income" as const,
        amount: 500,
        paymentMethod: "GCash",
        date: "2026-11-10",
        category: "Transfer",
        entryKind: "transfer" as const,
      },
      // Savings deposit from GCash still leaves GCash wallet
      {
        type: "expense" as const,
        amount: 2000,
        paymentMethod: "GCash",
        date: "2026-11-15",
        category: "Savings",
      },
    ];

    const result = calculateWalletBalances(wallets, transactions);

    expect(result.byWallet["GCash"]).toMatchObject({
      openingBalance: 12500,
      inflows: 500,
      outflows: 3500,
      runningBalance: 9500,
      transactionCount: 3,
    });
    expect(result.byWallet["Cash"]).toMatchObject({
      openingBalance: 2000,
      inflows: 0,
      outflows: 500,
      runningBalance: 1500,
      transactionCount: 1,
    });
    expect(result.totalWalletBalance).toBe(11000);
  });

  it("defaults missing openingBalance to 0 and computes reconciliation deltas cleanly", () => {
    const result = calculateWalletBalances(
      [{ name: "Maya" }],
      [
        {
          type: "income",
          amount: 1000,
          paymentMethod: "Maya",
          date: "2026-11-01",
          category: "Salary",
        },
      ]
    );
    expect(result.byWallet["Maya"].runningBalance).toBe(1000);

    expect(computeReconciliationDelta(3200, 3500)).toEqual({
      delta: 300,
      type: "income",
      amount: 300,
    });
    expect(computeReconciliationDelta(3200, 3000)).toEqual({
      delta: -200,
      type: "expense",
      amount: 200,
    });
    expect(computeReconciliationDelta(3200, 3200)).toBeNull();
  });
});
