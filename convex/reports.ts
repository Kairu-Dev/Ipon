import { query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUserId } from "./lib/auth";
import { calculateMonthlyTotals } from "../src/lib/finance/transactions";
import {
  calculateSafeToSpendPerDay,
  deriveReportInsights,
  ReportCategorySummary,
  ReportBudgetComparisonRow,
} from "../src/lib/finance/reports";
import { calculateGoalProgress } from "../src/lib/finance/goals";

const MAX_TRANSACTIONS_CAP = 2000;
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  return new Date(y, m - 1, d);
}

function enumerateMonthsInRange(from: string, to: string): string[] {
  const startMonth = from.slice(0, 7);
  const endMonth = to.slice(0, 7);
  const [sy, sm] = startMonth.split("-").map((n) => parseInt(n, 10));
  const [ey, em] = endMonth.split("-").map((n) => parseInt(n, 10));

  const months: string[] = [];
  let y = sy;
  let m = sm;
  const pad = (n: number) => String(n).padStart(2, "0");

  while ((y < ey || (y === ey && m <= em)) && months.length < 24) {
    months.push(`${y}-${pad(m)}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return months;
}

function formatIsoDate(dateObj: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
}

function computeComparisonRange(from: string, to: string): {
  prevFrom: string;
  prevTo: string;
  daySpan: number;
} {
  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  const diffDays = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  // If from is 1st of month and to is end of same month, use previous calendar month
  if (
    from.slice(0, 7) === to.slice(0, 7) &&
    from.endsWith("-01") &&
    parseInt(to.slice(8, 10), 10) >= 28
  ) {
    const [y, m] = from.slice(0, 7).split("-").map((n) => parseInt(n, 10));
    const prevYear = m === 1 ? y - 1 : y;
    const prevMonth = m === 1 ? 12 : m - 1;
    const lastDayPrev = new Date(prevYear, prevMonth, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      prevFrom: `${prevYear}-${pad(prevMonth)}-01`,
      prevTo: `${prevYear}-${pad(prevMonth)}-${pad(lastDayPrev)}`,
      daySpan: diffDays,
    };
  }

  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - diffDays + 1);

  return {
    prevFrom: formatIsoDate(prevStart),
    prevTo: formatIsoDate(prevEnd),
    daySpan: diffDays,
  };
}

export const getReport = query({
  args: {
    from: v.string(),
    to: v.string(),
  },
  handler: async (ctx, args) => {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(args.from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(args.to)
    ) {
      throw new ConvexError("Invalid date format. Expected YYYY-MM-DD.");
    }

    const emptyReport = {
      period: {
        from: args.from,
        to: args.to,
        prevFrom: args.from,
        prevTo: args.to,
      },
      summary: {
        totalIncome: 0,
        totalExpenses: 0,
        totalSaved: 0,
        netBalance: 0,
        savingsRate: 0,
        safeToSpendPerDay: 0,
        daysLeft: 1,
        transactionCount: 0,
      },
      categories: [] as ReportCategorySummary[],
      budgetComparison: [] as ReportBudgetComparisonRow[],
      cashFlowBuckets: [] as {
        bucket: string;
        income: number;
        expenses: number;
      }[],
      weekdayBreakdown: WEEKDAY_LABELS.map((day) => ({ day, spent: 0 })),
      paymentMethods: [] as {
        paymentMethod: string;
        spent: number;
        sharePct: number;
      }[],
      topMerchants: [] as {
        merchant: string;
        spent: number;
        count: number;
      }[],
      goalPace: [] as {
        id: string;
        name: string;
        savedAmount: number;
        targetAmount: number;
        progressPct: number;
        deadline: string;
        requiredPerMonth: number;
      }[],
      insights: [] as string[],
      transactions: [] as {
        _id: string;
        date: string;
        type: "income" | "expense";
        title: string;
        category: string;
        paymentMethod: string;
        amount: number;
        note?: string;
      }[],
    };

    const userId = await getCurrentUserId(ctx);
    if (!userId) {
      return emptyReport;
    }

    const userDoc = await ctx.db.get(userId);
    const { prevFrom, prevTo, daySpan } = computeComparisonRange(args.from, args.to);

    // Bounded reads via by_user_and_date index
    const currentTxs = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q.eq("userId", userId).gte("date", args.from).lte("date", args.to)
      )
      .take(MAX_TRANSACTIONS_CAP);

    const prevTxs = await ctx.db
      .query("transactions")
      .withIndex("by_user_and_date", (q) =>
        q.eq("userId", userId).gte("date", prevFrom).lte("date", prevTo)
      )
      .take(MAX_TRANSACTIONS_CAP);

    const currentTotals = calculateMonthlyTotals(currentTxs);
    const prevTotals = calculateMonthlyTotals(prevTxs);

    const savingsRate =
      currentTotals.totalIncome > 0
        ? Math.max(
            0,
            Math.round(
              ((currentTotals.totalIncome - currentTotals.totalExpenses) /
                currentTotals.totalIncome) *
                100
            )
          )
        : 0;

    const phtToday = new Date(Date.now() + 8 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const isCurrentSingleMonth =
      args.from.slice(0, 7) === args.to.slice(0, 7) &&
      args.from.slice(0, 7) === phtToday.slice(0, 7);

    const { safeToSpendPerDay, daysLeft } = isCurrentSingleMonth
      ? calculateSafeToSpendPerDay({
          totalIncome: currentTotals.totalIncome,
          totalExpenses: currentTotals.totalExpenses,
          totalSaved: currentTotals.totalSaved,
          paydayCycle: userDoc?.paydayCycle,
          referenceDate: phtToday,
        })
      : {
          daysLeft: daySpan,
          safeToSpendPerDay:
            Math.round(
              (Math.max(0, currentTotals.remainingBalance) /
                Math.max(1, daySpan)) *
                100
            ) / 100,
        };

    // Category breakdown + delta vs previous period
    const categories: ReportCategorySummary[] = Object.entries(
      currentTotals.spentByCategory
    )
      .sort(([, a], [, b]) => b - a)
      .map(([category, spent]) => {
        const previousSpent = prevTotals.spentByCategory[category] ?? 0;
        const sharePct =
          currentTotals.totalExpenses > 0
            ? Math.round((spent / currentTotals.totalExpenses) * 100)
            : 0;
        const deltaPct =
          previousSpent > 0
            ? Math.round(((spent - previousSpent) / previousSpent) * 100)
            : null;
        return {
          category,
          spent: Math.round(spent * 100) / 100,
          previousSpent: Math.round(previousSpent * 100) / 100,
          sharePct,
          deltaPct,
        };
      });

    // Budget vs Actual across all months in the selected period
    const monthsInRange = enumerateMonthsInRange(args.from, args.to);
    const allMonthBudgets = await Promise.all(
      monthsInRange.map((mKey) =>
        ctx.db
          .query("budgets")
          .withIndex("by_user_and_month", (q) =>
            q.eq("userId", userId).eq("month", mKey)
          )
          .collect()
      )
    );

    const aggregatedBudgets = new Map<
      string,
      { category: string; totalLimit: number }
    >();
    for (const monthRows of allMonthBudgets) {
      for (const b of monthRows) {
        if (b.monthlyLimit <= 0) continue;
        const key = b.category.toLowerCase();
        const prev = aggregatedBudgets.get(key);
        aggregatedBudgets.set(key, {
          category: prev?.category ?? b.category,
          totalLimit: (prev?.totalLimit ?? 0) + b.monthlyLimit,
        });
      }
    }

    const budgetComparison: ReportBudgetComparisonRow[] = Array.from(
      aggregatedBudgets.values()
    )
      .map((b) => {
        // Case-insensitive match against spentByCategory
        const matchingEntry = Object.entries(currentTotals.spentByCategory).find(
          ([cat]) => cat.toLowerCase() === b.category.toLowerCase()
        );
        const spent = matchingEntry ? matchingEntry[1] : 0;
        const periodLimit = b.totalLimit;
        const pct = periodLimit > 0 ? Math.round((spent / periodLimit) * 100) : 0;
        const status: "normal" | "warning" | "exceeded" =
          pct > 100 ? "exceeded" : pct >= 80 ? "warning" : "normal";

        return {
          category: b.category,
          spent: Math.round(spent * 100) / 100,
          limit: Math.round(periodLimit * 100) / 100,
          pct,
          status,
        };
      })
      .sort((a, b) => b.pct - a.pct);

    // Cash flow buckets: aggregate by YYYY-MM for ranges > 62 days, otherwise by YYYY-MM-DD
    const useMonthlyBuckets = daySpan > 62;
    const bucketMap = new Map<string, { income: number; expenses: number }>();

    for (const tx of currentTxs) {
      const isSavings = tx.category.trim().toLowerCase() === "savings";
      if (isSavings) continue;
      const key = useMonthlyBuckets ? tx.date.slice(0, 7) : tx.date;
      const entry = bucketMap.get(key) ?? { income: 0, expenses: 0 };
      if (tx.type === "income") {
        entry.income += tx.amount;
      } else {
        entry.expenses += tx.amount;
      }
      bucketMap.set(key, entry);
    }

    const cashFlowBuckets = Array.from(bucketMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucket, vals]) => ({
        bucket,
        income: Math.round(vals.income * 100) / 100,
        expenses: Math.round(vals.expenses * 100) / 100,
      }));

    // Weekday breakdown & Payment method split & Top merchants
    const weekdaySums = [0, 0, 0, 0, 0, 0, 0];
    const pmMap: Record<string, number> = {};
    const merchantMap: Record<string, { spent: number; count: number }> = {};

    for (const tx of currentTxs) {
      const isSavings = tx.category.trim().toLowerCase() === "savings";
      if (tx.type !== "expense" || isSavings) continue;

      const d = parseIsoDate(tx.date);
      const dow = d.getDay();
      if (dow >= 0 && dow <= 6) {
        weekdaySums[dow] += tx.amount;
      }

      const pm = tx.paymentMethod || "Unspecified";
      pmMap[pm] = (pmMap[pm] || 0) + tx.amount;

      const merchant = tx.title.trim() || "Untitled";
      const prevM = merchantMap[merchant] ?? { spent: 0, count: 0 };
      merchantMap[merchant] = {
        spent: prevM.spent + tx.amount,
        count: prevM.count + 1,
      };
    }

    const weekdayBreakdown = WEEKDAY_LABELS.map((day, idx) => ({
      day,
      spent: Math.round(weekdaySums[idx] * 100) / 100,
    }));

    const paymentMethods = Object.entries(pmMap)
      .sort(([, a], [, b]) => b - a)
      .map(([paymentMethod, spent]) => ({
        paymentMethod,
        spent: Math.round(spent * 100) / 100,
        sharePct:
          currentTotals.totalExpenses > 0
            ? Math.round((spent / currentTotals.totalExpenses) * 100)
            : 0,
      }));

    const topMerchants = Object.entries(merchantMap)
      .sort(([, a], [, b]) => b.spent - a.spent)
      .slice(0, 5)
      .map(([merchant, info]) => ({
        merchant,
        spent: Math.round(info.spent * 100) / 100,
        count: info.count,
      }));

    // Goal pace
    const userGoals = await ctx.db
      .query("goals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const now = new Date();
    const goalPace = userGoals.map((g) => {
      const progressPct = calculateGoalProgress(g.savedAmount, g.targetAmount);
      const remaining = Math.max(0, g.targetAmount - g.savedAmount);
      const deadlineDate = /^\d{4}-\d{2}-\d{2}$/.test(g.deadline)
        ? parseIsoDate(g.deadline)
        : now;
      const monthsRemaining = Math.max(
        1,
        Math.ceil(
          (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30)
        )
      );
      const requiredPerMonth =
        remaining > 0 ? Math.round((remaining / monthsRemaining) * 100) / 100 : 0;

      return {
        id: String(g._id),
        name: g.name,
        savedAmount: g.savedAmount,
        targetAmount: g.targetAmount,
        progressPct,
        deadline: g.deadline,
        requiredPerMonth,
      };
    });

    const insights = deriveReportInsights({
      transactionCount: currentTxs.length,
      totalIncome: currentTotals.totalIncome,
      totalExpenses: currentTotals.totalExpenses,
      totalSaved: currentTotals.totalSaved,
      savingsRate,
      categories,
      budgetComparison,
    });

    return {
      period: {
        from: args.from,
        to: args.to,
        prevFrom,
        prevTo,
      },
      summary: {
        totalIncome: currentTotals.totalIncome,
        totalExpenses: currentTotals.totalExpenses,
        totalSaved: currentTotals.totalSaved,
        netBalance: currentTotals.remainingBalance,
        savingsRate,
        safeToSpendPerDay,
        daysLeft,
        transactionCount: currentTxs.length,
      },
      categories,
      budgetComparison,
      cashFlowBuckets,
      weekdayBreakdown,
      paymentMethods,
      topMerchants,
      goalPace,
      insights,
      transactions: currentTxs.map((tx) => ({
        _id: String(tx._id),
        date: tx.date,
        type: tx.type,
        title: tx.title,
        category: tx.category,
        paymentMethod: tx.paymentMethod,
        amount: tx.amount,
        note: tx.note,
      })),
    };
  },
});
