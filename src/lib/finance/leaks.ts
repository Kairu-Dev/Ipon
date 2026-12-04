import { getDefaultBucketForCategory } from "../budget-presets/starter-presets";
import type { BucketKind } from "../budget-presets/types";
import { isStandardTransaction, type TransactionEntryKind } from "./transactions";

export const MIN_LEAK_DETECTION_TXS = 3;
export const RECURRING_MIN_MONTHS = 2;
export const RECURRING_MIN_AMOUNT_PHP = 50;
export const RECURRING_AMOUNT_VARIANCE_PCT = 0.15;
export const SMALL_LEAK_MAX_AMOUNT_PHP = 300;

const FEE_KEYWORDS = [
  "instapay",
  "pesonet",
  "atm fee",
  "bank fee",
  "transfer fee",
  "service fee",
  "convenience fee",
  "withdrawal fee",
  "cash-in fee",
  "cash out fee",
] as const;

const DISCRETIONARY_CATEGORIES = new Set([
  "food & dining",
  "coffee",
  "delivery",
  "convenience",
  "shopping",
  "entertainment",
  "snacks",
]);

export interface LeakTransactionInput {
  type: "income" | "expense";
  title: string;
  amount: number;
  category: string;
  date: string;
  entryKind?: TransactionEntryKind;
}

export interface RecurringSubscriptionItem {
  merchant: string;
  normalizedKey: string;
  category: string;
  averageAmount: number;
  monthsDetected: number;
  occurrences: number;
}

export interface SmallPurchaseLeaksSummary {
  count: number;
  total: number;
  averageAmount: number;
}

export interface FeeLeaksSummary {
  count: number;
  total: number;
}

export interface FinancialLeaksResult {
  recurringSubscriptions: RecurringSubscriptionItem[];
  smallPurchaseLeaks: SmallPurchaseLeaksSummary;
  feeLeaks: FeeLeaksSummary;
  totalEstimatedMonthlyLeak: number;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeMerchant(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/\s*(?:#|ref[-:\s]*)\s*[a-z0-9-]+$/i, "")
    .replace(/\s+\d{3,}$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function detectFinancialLeaks(input: {
  trailing90DayTxs: ReadonlyArray<LeakTransactionInput>;
  categoryBucketMap: Record<string, BucketKind>;
}): FinancialLeaksResult {
  const standardExpenses = input.trailing90DayTxs.filter(
    (tx) =>
      isStandardTransaction(tx) &&
      tx.type === "expense" &&
      tx.amount > 0 &&
      tx.category.trim().toLowerCase() !== "savings"
  );

  if (standardExpenses.length < MIN_LEAK_DETECTION_TXS) {
    return {
      recurringSubscriptions: [],
      smallPurchaseLeaks: { count: 0, total: 0, averageAmount: 0 },
      feeLeaks: { count: 0, total: 0 },
      totalEstimatedMonthlyLeak: 0,
    };
  }

  const lowerBucketMap = new Map<string, BucketKind>();
  for (const [name, kind] of Object.entries(input.categoryBucketMap)) {
    lowerBucketMap.set(name.trim().toLowerCase(), kind);
  }

  const groups = new Map<
    string,
    {
      displayTitle: string;
      category: string;
      amounts: number[];
      months: Set<string>;
    }
  >();

  let smallCount = 0;
  let smallTotal = 0;
  let feeCount = 0;
  let feeTotal = 0;

  for (const tx of standardExpenses) {
    const key = normalizeMerchant(tx.title);
    if (key.length >= 2) {
      const existing = groups.get(key);
      const monthKey = tx.date.slice(0, 7);
      if (existing) {
        existing.amounts.push(tx.amount);
        if (monthKey.length === 7) existing.months.add(monthKey);
      } else {
        groups.set(key, {
          displayTitle: tx.title.trim(),
          category: tx.category,
          amounts: [tx.amount],
          months: new Set(monthKey.length === 7 ? [monthKey] : []),
        });
      }
    }

    const lowerCat = tx.category.trim().toLowerCase();
    const bucket = lowerBucketMap.get(lowerCat) ?? getDefaultBucketForCategory(tx.category);
    if (
      tx.amount <= SMALL_LEAK_MAX_AMOUNT_PHP &&
      (bucket === "want" || DISCRETIONARY_CATEGORIES.has(lowerCat))
    ) {
      smallCount += 1;
      smallTotal += tx.amount;
    }

    const lowerTitle = tx.title.toLowerCase();
    if (FEE_KEYWORDS.some((kw) => lowerTitle.includes(kw))) {
      feeCount += 1;
      feeTotal += tx.amount;
    }
  }

  const recurringSubscriptions: RecurringSubscriptionItem[] = [];
  for (const [normalizedKey, group] of groups.entries()) {
    if (group.months.size < RECURRING_MIN_MONTHS) continue;
    const median = computeMedian(group.amounts);
    if (median < RECURRING_MIN_AMOUNT_PHP) continue;
    const withinVariance = group.amounts.every(
      (amt) => Math.abs(amt - median) <= median * RECURRING_AMOUNT_VARIANCE_PCT
    );
    if (!withinVariance) continue;

    const avg = roundCents(
      group.amounts.reduce((sum, amt) => sum + amt, 0) / group.amounts.length
    );
    recurringSubscriptions.push({
      merchant: group.displayTitle,
      normalizedKey,
      category: group.category,
      averageAmount: avg,
      monthsDetected: group.months.size,
      occurrences: group.amounts.length,
    });
  }

  recurringSubscriptions.sort((a, b) => b.averageAmount - a.averageAmount);

  const recurringMonthly = recurringSubscriptions.reduce(
    (sum, item) => sum + item.averageAmount,
    0
  );
  const monthlySmallEstimate = roundCents(smallTotal / 3);
  const monthlyFeeEstimate = roundCents(feeTotal / 3);

  return {
    recurringSubscriptions,
    smallPurchaseLeaks: {
      count: smallCount,
      total: roundCents(smallTotal),
      averageAmount: smallCount > 0 ? roundCents(smallTotal / smallCount) : 0,
    },
    feeLeaks: {
      count: feeCount,
      total: roundCents(feeTotal),
    },
    totalEstimatedMonthlyLeak: roundCents(
      recurringMonthly + monthlySmallEstimate + monthlyFeeEstimate
    ),
  };
}
