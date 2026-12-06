export const MIN_TRANSACTIONS_FOR_INSIGHTS = 3;
export const SURGE_DELTA_PCT_THRESHOLD = 15;
export const SURGE_MIN_SPENT_PHP = 300;
export const STRONG_SAVINGS_RATE_PCT = 20;

export interface SavingsMetrics {
  savingsRate: number;
  netSurplusRate: number;
}

/**
 * Computes true Savings Rate (net goal/savings contributions / earned income)
 * separately from Net Surplus Rate ((earned income - expenses) / earned income).
 */
export function calculateSavingsMetrics(
  totalIncome: number,
  totalExpenses: number,
  totalSaved: number
): SavingsMetrics {
  if (totalIncome <= 0) {
    return { savingsRate: 0, netSurplusRate: 0 };
  }
  const savingsRate = Math.max(0, Math.round((totalSaved / totalIncome) * 100));
  const netSurplusRate = Math.max(
    0,
    Math.round(((totalIncome - totalExpenses) / totalIncome) * 100)
  );
  return { savingsRate, netSurplusRate };
}

export interface SafeToSpendInput {
  totalIncome: number;
  totalExpenses: number;
  totalSaved: number;
  paydayCycle?: string;
  referenceDate?: string; // YYYY-MM-DD
}

export interface SafeToSpendResult {
  daysLeft: number;
  safeToSpendPerDay: number;
  dayOfCycle: number;
  totalDaysInCycle: number;
  cycleProgressPct: number;
}

export function calculateSafeToSpendPerDay(
  input: SafeToSpendInput
): SafeToSpendResult {
  const refStr =
    input.referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate)
      ? input.referenceDate
      : (() => {
          const d = new Date();
          const pad = (n: number) => String(n).padStart(2, "0");
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        })();

  const [yStr, mStr, dStr] = refStr.split("-");
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);

  const daysInMonth = new Date(year, month, 0).getDate();
  const cycle = (input.paydayCycle || "").toLowerCase();

  let totalDaysInCycle = Math.max(1, daysInMonth);
  let dayOfCycle = Math.min(totalDaysInCycle, Math.max(1, day));
  let daysLeft = Math.max(1, daysInMonth - day + 1);

  if (cycle.includes("15")) {
    if (day <= 15) {
      totalDaysInCycle = 15;
      dayOfCycle = Math.max(1, day);
      daysLeft = Math.max(1, 15 - day + 1);
    } else {
      totalDaysInCycle = Math.max(1, daysInMonth - 15);
      dayOfCycle = Math.max(1, day - 15);
      daysLeft = Math.max(1, daysInMonth - day + 1);
    }
  } else if (cycle.includes("weekly")) {
    const refDate = new Date(year, month - 1, day);
    const dow = refDate.getDay();
    totalDaysInCycle = 7;
    dayOfCycle = dow + 1;
    daysLeft = Math.max(1, 7 - dow);
  }

  const cycleProgressPct = Math.min(
    100,
    Math.max(0, Math.round((dayOfCycle / totalDaysInCycle) * 100))
  );

  const netAvailable = Math.max(
    0,
    input.totalIncome - input.totalExpenses - input.totalSaved
  );
  const safeToSpendPerDay = Math.round((netAvailable / daysLeft) * 100) / 100;

  return {
    daysLeft,
    safeToSpendPerDay,
    dayOfCycle,
    totalDaysInCycle,
    cycleProgressPct,
  };
}

export interface ReportCategorySummary {
  category: string;
  spent: number;
  previousSpent: number;
  sharePct: number;
  deltaPct: number | null;
}

export interface ReportBudgetComparisonRow {
  category: string;
  spent: number;
  limit: number;
  pct: number;
  status: "normal" | "warning" | "exceeded";
}

export interface ReportInsightsInput {
  transactionCount: number;
  totalIncome: number;
  totalExpenses: number;
  totalSaved: number;
  savingsRate: number;
  categories: ReportCategorySummary[];
  budgetComparison: ReportBudgetComparisonRow[];
}

export function deriveReportInsights(input: ReportInsightsInput): string[] {
  if (input.transactionCount < MIN_TRANSACTIONS_FOR_INSIGHTS) {
    return [];
  }

  const insights: string[] = [];

  // 1. Over-budget categories
  const exceeded = input.budgetComparison
    .filter((b) => b.status === "exceeded")
    .sort((a, b) => b.spent - b.limit - (a.spent - a.limit));

  if (exceeded.length > 0) {
    const top = exceeded[0];
    const overage = Math.round(top.spent - top.limit);
    if (exceeded.length === 1) {
      insights.push(
        `${top.category} is over budget by ₱${overage.toLocaleString("en-PH")} (${top.pct}% of limit).`
      );
    } else {
      insights.push(
        `${exceeded.length} categories exceeded their limit, led by ${top.category} (+₱${overage.toLocaleString("en-PH")}).`
      );
    }
  }

  // 2. Largest category spending surge vs prior period
  const surged = input.categories
    .filter(
      (c) =>
        c.deltaPct !== null &&
        c.deltaPct >= SURGE_DELTA_PCT_THRESHOLD &&
        c.spent >= SURGE_MIN_SPENT_PHP
    )
    .sort((a, b) => (b.deltaPct ?? 0) - (a.deltaPct ?? 0));

  if (surged.length > 0) {
    const topSurge = surged[0];
    insights.push(
      `${topSurge.category} spending rose ${topSurge.deltaPct}% compared to the previous period (₱${topSurge.spent.toLocaleString("en-PH")}).`
    );
  } else if (input.categories.length > 0) {
    const topCat = input.categories[0];
    insights.push(
      `${topCat.category} is your largest expense at ₱${topCat.spent.toLocaleString("en-PH")} (${topCat.sharePct}% of spending).`
    );
  }

  // 3. Savings rate band
  if (input.totalIncome > 0) {
    if (input.savingsRate >= STRONG_SAVINGS_RATE_PCT) {
      insights.push(
        `Strong savings pace: you kept ${input.savingsRate}% of income this period.`
      );
    } else if (input.savingsRate > 0) {
      insights.push(
        `Current savings rate is ${input.savingsRate}% — nudging toward 20% builds a safer buffer.`
      );
    } else {
      insights.push(
        `Expenses matched or exceeded income this period. Review your top category to free up daily margin.`
      );
    }
  }

  return insights.slice(0, 3);
}

function escapeCsvCell(val: string | number | undefined): string {
  if (val === undefined || val === null) return "";
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatReportTransactionsCsv(
  transactions: ReadonlyArray<{
    date: string;
    type: string;
    title: string;
    category: string;
    paymentMethod: string;
    amount: number;
    note?: string;
  }>
): string {
  const header = "Date,Type,Title,Category,Payment Method,Amount (PHP),Note";
  const rows = transactions.map((tx) =>
    [
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.type),
      escapeCsvCell(tx.title),
      escapeCsvCell(tx.category),
      escapeCsvCell(tx.paymentMethod),
      tx.amount.toFixed(2),
      escapeCsvCell(tx.note ?? ""),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
