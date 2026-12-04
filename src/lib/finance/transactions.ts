export type TransactionEntryKind =
  | "standard"
  | "opening_balance"
  | "transfer"
  | "reconciliation";

/**
 * Returns true if the transaction represents standard earned income or spending
 * (i.e. not an opening balance carry-over, wallet transfer, or balance reconciliation).
 */
export function isStandardTransaction(tx: {
  entryKind?: TransactionEntryKind;
}): boolean {
  return !tx.entryKind || tx.entryKind === "standard";
}

/**
 * Shared monthly totals helper used across Dashboard, Budgets, Chat, and Reports.
 * - `totalIncome`: sum of regular income transactions (excludes goal withdrawals in "Savings" and non-standard entries)
 * - `totalExpenses`: sum of discretionary expense transactions (excludes "Savings" goal contributions and non-standard entries)
 * - `totalSaved`: net savings movement for the month (Savings deposits minus Savings withdrawals)
 * - `remainingBalance`: net cash balance (`totalIncome - totalExpenses - totalSaved`)
 * - `spentByCategory`: map of discretionary expense category -> amount spent
 */
export function calculateMonthlyTotals(
  transactions: ReadonlyArray<{
    type: "income" | "expense";
    amount: number;
    category: string;
    entryKind?: TransactionEntryKind;
  }>
) {
  let totalIncome = 0;
  let totalExpenses = 0;
  let savingsDeposited = 0;
  let savingsWithdrawn = 0;
  const spentByCategory: Record<string, number> = {};

  for (const tx of transactions) {
    if (!isStandardTransaction(tx)) continue;

    const isSavings = tx.category.trim().toLowerCase() === "savings";
    if (tx.type === "income") {
      if (isSavings) {
        savingsWithdrawn += tx.amount;
      } else {
        totalIncome += tx.amount;
      }
    } else if (tx.type === "expense") {
      if (isSavings) {
        savingsDeposited += tx.amount;
      } else {
        totalExpenses += tx.amount;
        spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + tx.amount;
      }
    }
  }

  const totalSaved = savingsDeposited - savingsWithdrawn;
  const remainingBalance = totalIncome - totalExpenses - totalSaved;

  return {
    totalIncome,
    totalExpenses,
    totalSaved,
    remainingBalance,
    spentByCategory,
  };
}

/**
 * Groups an array of transactions by their date field.
 * Returns groups with human-readable date labels:
 * - "Today, Oct 24" for today's date
 * - "Yesterday, Oct 23" for yesterday's date
 * - "Oct 22" for all other dates
 *
 * Uses local time (not UTC) to derive "today" and "yesterday"
 * so Filipino users in UTC+8 see the correct labels past midnight.
 */
export function groupByDate<T extends { date: string }>(transactions: T[]) {
  // Build a Map preserving insertion order (chronological from the query)
  const groups = new Map<string, T[]>();

  for (const tx of transactions) {
    if (!groups.has(tx.date)) {
      groups.set(tx.date, []);
    }
    groups.get(tx.date)!.push(tx);
  }

  // Derive today/yesterday using LOCAL time (not toISOString which is UTC)
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const pad = (n: number) => String(n).padStart(2, "0");
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const yesterdayStr = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;

  return Array.from(groups.entries()).map(([dateStr, txs]) => {
    // Parse the date string to get month abbreviation and day number
    // Manually parse YYYY-MM-DD to avoid timezone shifts from new Date(string)
    const [year, monthStr, dayStr] = dateStr.split("-");
    const dateObj = new Date(parseInt(year), parseInt(monthStr) - 1, parseInt(dayStr));
    const month = dateObj.toLocaleString("en-US", { month: "short" });
    const day = dateObj.getDate();
    const formattedDate = `${month} ${day}`;

    // Prefix with "Today" or "Yesterday" for relative context
    let dateLabel = formattedDate;
    if (dateStr === todayStr) {
      dateLabel = `Today, ${formattedDate}`;
    } else if (dateStr === yesterdayStr) {
      dateLabel = `Yesterday, ${formattedDate}`;
    }

    return {
      date: dateStr,
      dateLabel,
      transactions: txs,
    };
  });
}
