import type { TransactionEntryKind } from "./transactions";

export interface WalletInput {
  name: string;
  openingBalance?: number;
  openingBalanceDate?: string;
}

export interface WalletTransactionInput {
  type: "income" | "expense";
  amount: number;
  paymentMethod: string;
  date: string;
  category: string;
  entryKind?: TransactionEntryKind;
}

export interface WalletBalanceSummary {
  name: string;
  openingBalance: number;
  openingBalanceDate?: string;
  inflows: number;
  outflows: number;
  runningBalance: number;
  transactionCount: number;
}

export interface WalletBalancesResult {
  byWallet: Record<string, WalletBalanceSummary>;
  totalWalletBalance: number;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes each wallet's live running balance from its openingBalance plus
 * all inflows minus outflows occurring on or after openingBalanceDate.
 * Includes standard, transfer, opening_balance, reconciliation, and Savings
 * movements because all of them change the physical/digital wallet balance.
 */
export function calculateWalletBalances(
  wallets: ReadonlyArray<WalletInput>,
  transactions: ReadonlyArray<WalletTransactionInput>
): WalletBalancesResult {
  const byWallet: Record<string, WalletBalanceSummary> = {};
  const nameByLower = new Map<string, string>();

  for (const wallet of wallets) {
    const openingBalance =
      typeof wallet.openingBalance === "number" &&
      Number.isFinite(wallet.openingBalance)
        ? roundCents(wallet.openingBalance)
        : 0;
    byWallet[wallet.name] = {
      name: wallet.name,
      openingBalance,
      openingBalanceDate: wallet.openingBalanceDate,
      inflows: 0,
      outflows: 0,
      runningBalance: openingBalance,
      transactionCount: 0,
    };
    nameByLower.set(wallet.name.trim().toLowerCase(), wallet.name);
  }

  for (const tx of transactions) {
    const key = nameByLower.get(tx.paymentMethod.trim().toLowerCase());
    if (!key) continue;
    const summary = byWallet[key];
    if (
      summary.openingBalanceDate &&
      tx.date < summary.openingBalanceDate
    ) {
      continue;
    }
    if (tx.type === "income") {
      summary.inflows = roundCents(summary.inflows + tx.amount);
      summary.runningBalance = roundCents(summary.runningBalance + tx.amount);
    } else {
      summary.outflows = roundCents(summary.outflows + tx.amount);
      summary.runningBalance = roundCents(summary.runningBalance - tx.amount);
    }
    summary.transactionCount += 1;
  }

  const totalWalletBalance = roundCents(
    Object.values(byWallet).reduce((sum, w) => sum + w.runningBalance, 0)
  );

  return { byWallet, totalWalletBalance };
}

/**
 * Computes the reconciliation adjustment transaction needed to bring
 * currentBalance in line with actualBalance, or null if already matched.
 */
export function computeReconciliationDelta(
  currentBalance: number,
  actualBalance: number
): { delta: number; type: "income" | "expense"; amount: number } | null {
  const delta = roundCents(actualBalance - currentBalance);
  if (Math.abs(delta) < 0.005) {
    return null;
  }
  return {
    delta,
    type: delta > 0 ? "income" : "expense",
    amount: Math.abs(delta),
  };
}
