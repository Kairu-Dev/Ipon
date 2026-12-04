import type { FinancialLeaksResult } from "./leaks";
import type { ReportBudgetComparisonRow, ReportCategorySummary } from "./reports";
import type {
  FinancialHealthScoreResult,
  LifestyleCreepResult,
  MonthEndForecastResult,
  PlanVsActualResult,
  SahodCycleSplitResult,
  VitalSignsResult,
} from "./vitals";

export const MAX_VISIBLE_TIPS = 3;
export const MIN_TXS_FOR_DATA_TIPS = 3;
export const DTI_ELEVATED_PCT = 36;
export const DTI_CRITICAL_PCT = 43;
export const RUNWAY_CRITICAL_MONTHS = 1;
export const SAVINGS_TARGET_PCT = 20;
export const BUCKET_OVERSHOOT_PTS = 10;
export const CREEP_GAP_THRESHOLD_PCT = 10;
export const SURGE_DELTA_PCT = 20;
export const SURGE_MIN_PHP = 500;
export const CONCENTRATION_SHARE_PCT = 45;
export const FEE_LEAK_MIN_PHP = 100;
export const SMALL_LEAK_MIN_COUNT = 8;
export const SMALL_LEAK_MIN_PHP = 1000;
export const SAHOD_SKEW_PCT = 70;
export const STRONG_SCORE_THRESHOLD = 85;

export type TipSeverity = "high" | "medium" | "positive";

export interface SurfacedTip {
  id: string;
  severity: TipSeverity;
  priority: number;
  title: string;
  body: string;
  whyTriggered: string;
  actionLabel?: string;
  actionHref?: string;
  cooldownDays: number;
}

export interface TipDismissalRecord {
  ruleId: string;
  expiresAt: string;
}

export interface TipEngineContext {
  referenceDate: string;
  transactionCount: number;
  totalIncome: number;
  totalExpenses: number;
  totalSaved: number;
  categories: ReadonlyArray<ReportCategorySummary>;
  budgetComparison: ReadonlyArray<ReportBudgetComparisonRow>;
  vitals: VitalSignsResult;
  healthScore: FinancialHealthScoreResult;
  planVsActual: PlanVsActualResult;
  forecast: MonthEndForecastResult | null;
  cycleSplit: SahodCycleSplitResult;
  lifestyleCreep: LifestyleCreepResult | null;
  leaks: FinancialLeaksResult;
  hasActivePreset: boolean;
  hasGoals: boolean;
}

interface TipRuleDefinition {
  id: string;
  requiresMinTransactions: boolean;
  evaluate: (ctx: TipEngineContext) => SurfacedTip | null;
}

function php(amount: number): string {
  return `₱${Math.round(amount).toLocaleString("en-US")}`;
}

export const TIP_RULES: ReadonlyArray<TipRuleDefinition> = [
  {
    id: "negative-cashflow",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.totalIncome <= 0 || ctx.totalExpenses <= ctx.totalIncome) return null;
      const deficit = ctx.totalExpenses - ctx.totalIncome;
      return {
        id: "negative-cashflow",
        severity: "high",
        priority: 100,
        title: "Spending exceeded income this period",
        body: `Your expenses are ${php(deficit)} higher than your earned income. Pause non-essential wants until your next payday.`,
        whyTriggered: `Expenses (${php(ctx.totalExpenses)}) > Income (${php(ctx.totalIncome)}).`,
        actionLabel: "Review transactions",
        actionHref: "/dashboard/transactions",
        cooldownDays: 7,
      };
    },
  },
  {
    id: "dti-critical",
    requiresMinTransactions: false,
    evaluate: (ctx) => {
      if (ctx.vitals.dtiPct === null || ctx.vitals.dtiPct < DTI_CRITICAL_PCT) return null;
      return {
        id: "dti-critical",
        severity: "high",
        priority: 95,
        title: "Debt load is above 43% of income",
        body: "High monthly debt obligations leave little breathing room. Consider prioritizing high-interest payoff before adding new commitments.",
        whyTriggered: `Debt-to-Income is ${ctx.vitals.dtiPct}% (threshold: ${DTI_CRITICAL_PCT}%).`,
        actionLabel: "Adjust preset",
        actionHref: "/dashboard/budget/presets",
        cooldownDays: 14,
      };
    },
  },
  {
    id: "dti-elevated",
    requiresMinTransactions: false,
    evaluate: (ctx) => {
      const dti = ctx.vitals.dtiPct;
      if (dti === null || dti < DTI_ELEVATED_PCT || dti >= DTI_CRITICAL_PCT) return null;
      return {
        id: "dti-elevated",
        severity: "medium",
        priority: 72,
        title: "Debt-to-Income is in the caution zone",
        body: "Keeping debt payments under 36% frees up cash for your emergency fund and goals.",
        whyTriggered: `Debt-to-Income is ${dti}% (caution range: ${DTI_ELEVATED_PCT}%–${DTI_CRITICAL_PCT}%).`,
        cooldownDays: 14,
      };
    },
  },
  {
    id: "runway-critical",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const months = ctx.vitals.emergencyRunwayMonths;
      if (months === null || months >= RUNWAY_CRITICAL_MONTHS) return null;
      return {
        id: "runway-critical",
        severity: "high",
        priority: 92,
        title: "Emergency runway is under 1 month",
        body: `You currently have ${months} month(s) of essential expenses saved. Aim for a starter 1-month buffer first.`,
        whyTriggered: `Liquid savings (${php(ctx.vitals.liquidSavings)}) ÷ monthly essentials (${php(ctx.vitals.monthlyEssentialSpend)}) = ${months} mo.`,
        actionLabel: "Set an emergency goal",
        actionHref: "/dashboard/savings-goals",
        cooldownDays: 14,
      };
    },
  },
  {
    id: "runway-building",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const months = ctx.vitals.emergencyRunwayMonths;
      const target = ctx.vitals.emergencyRunwayTargetMonths;
      if (months === null || months < RUNWAY_CRITICAL_MONTHS || months >= target) return null;
      return {
        id: "runway-building",
        severity: "medium",
        priority: 65,
        title: `Grow emergency runway toward ${target} months`,
        body: `You're at ${months} months of essentials. Steady payday transfers will close the gap to ${target} months.`,
        whyTriggered: `Current runway (${months} mo) is below your ${target}-month target.`,
        actionLabel: "View goals",
        actionHref: "/dashboard/savings-goals",
        cooldownDays: 21,
      };
    },
  },
  {
    id: "over-budget-multi",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const exceeded = ctx.budgetComparison.filter((b) => b.status === "exceeded");
      if (exceeded.length < 2) return null;
      return {
        id: "over-budget-multi",
        severity: "high",
        priority: 90,
        title: `${exceeded.length} categories are over budget`,
        body: `${exceeded.map((e) => e.category).slice(0, 3).join(", ")} exceeded their monthly limits. Rebalance or trim remaining discretionary spend.`,
        whyTriggered: `${exceeded.length} budgeted categories have status "exceeded".`,
        actionLabel: "Review budgets",
        actionHref: "/dashboard/budget",
        cooldownDays: 7,
      };
    },
  },
  {
    id: "over-budget-single",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const exceeded = ctx.budgetComparison.filter((b) => b.status === "exceeded");
      if (exceeded.length !== 1) return null;
      const row = exceeded[0];
      return {
        id: "over-budget-single",
        severity: "medium",
        priority: 75,
        title: `${row.category} went over budget`,
        body: `You've spent ${php(row.spent)} against a ${php(row.limit)} limit (${row.pct}%).`,
        whyTriggered: `${row.category} is at ${row.pct}% of its ${php(row.limit)} budget.`,
        actionLabel: "Adjust budget",
        actionHref: "/dashboard/budget",
        cooldownDays: 7,
      };
    },
  },
  {
    id: "near-budget-limit",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const exceeded = ctx.budgetComparison.filter((b) => b.status === "exceeded");
      const warning = ctx.budgetComparison.filter((b) => b.status === "warning");
      if (exceeded.length > 0 || warning.length === 0) return null;
      const top = warning[0];
      return {
        id: "near-budget-limit",
        severity: "medium",
        priority: 62,
        title: `${top.category} is nearing its limit`,
        body: `${top.category} is at ${top.pct}% of its ${php(top.limit)} budget. Slow down here to finish the cycle in the green.`,
        whyTriggered: `${top.category} reached ${top.pct}% of its monthly limit.`,
        cooldownDays: 5,
      };
    },
  },
  {
    id: "forecast-overage",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const overage = ctx.forecast?.projectedOverages[0];
      if (!overage) return null;
      return {
        id: "forecast-overage",
        severity: "high",
        priority: 86,
        title: `${overage.category} is on pace to exceed its budget`,
        body: `At your current daily pace, ${overage.category} is projected to hit ${php(overage.projectedSpent)} (over by ${php(overage.projectedOverage)}).`,
        whyTriggered: `Day ${ctx.forecast!.daysElapsed}/${ctx.forecast!.daysInMonth} pace projects ${php(overage.projectedSpent)} vs ${php(overage.limit)} limit.`,
        cooldownDays: 7,
      };
    },
  },
  {
    id: "savings-zero",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.totalIncome <= 0 || ctx.totalSaved > 0) return null;
      return {
        id: "savings-zero",
        severity: "high",
        priority: 84,
        title: "No goal savings logged yet this period",
        body: "Even a small ₱200–₱500 transfer to a goal builds the pay-yourself-first habit.",
        whyTriggered: `Earned income is ${php(ctx.totalIncome)}, but net goal savings is ₱0.`,
        actionLabel: "Fund a goal",
        actionHref: "/dashboard/savings-goals",
        cooldownDays: 7,
      };
    },
  },
  {
    id: "savings-below-target",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (
        ctx.totalIncome <= 0 ||
        ctx.totalSaved <= 0 ||
        ctx.vitals.savingsRatePct >= SAVINGS_TARGET_PCT
      ) {
        return null;
      }
      return {
        id: "savings-below-target",
        severity: "medium",
        priority: 68,
        title: `Savings rate is ${ctx.vitals.savingsRatePct}% (target ${SAVINGS_TARGET_PCT}%)`,
        body: "Automating a fixed amount right on payday helps lock in your 20% target before discretionary spending.",
        whyTriggered: `Saved ${php(ctx.totalSaved)} out of ${php(ctx.totalIncome)} (${ctx.vitals.savingsRatePct}%).`,
        actionLabel: "View goals",
        actionHref: "/dashboard/savings-goals",
        cooldownDays: 14,
      };
    },
  },
  {
    id: "wants-overshoot",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const want = ctx.planVsActual.buckets.find((b) => b.kind === "want");
      if (!want || want.variancePct < BUCKET_OVERSHOOT_PTS) return null;
      return {
        id: "wants-overshoot",
        severity: "medium",
        priority: 74,
        title: `Wants are ${want.variancePct} pts above your plan`,
        body: `Discretionary spending is at ${want.actualPct}% vs your ${want.targetPct}% target. Trimming a few non-essentials can boost your savings.`,
        whyTriggered: `Wants actual ${want.actualPct}% (${php(want.actualAmount)}) vs target ${want.targetPct}%.`,
        cooldownDays: 10,
      };
    },
  },
  {
    id: "needs-heavy",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const need = ctx.planVsActual.buckets.find((b) => b.kind === "need");
      if (!need || need.variancePct < BUCKET_OVERSHOOT_PTS) return null;
      return {
        id: "needs-heavy",
        severity: "medium",
        priority: 66,
        title: `Essentials take ${need.actualPct}% of your budget`,
        body: "Fixed costs are running above your target. If rent or bills are structurally high, try the High-Cost 70/20/10 preset.",
        whyTriggered: `Needs actual ${need.actualPct}% vs target ${need.targetPct}%.`,
        actionLabel: "Explore presets",
        actionHref: "/dashboard/budget/presets",
        cooldownDays: 21,
      };
    },
  },
  {
    id: "lifestyle-creep",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const creep = ctx.lifestyleCreep;
      if (!creep || !creep.hasCreep || creep.creepGapPct < CREEP_GAP_THRESHOLD_PCT) {
        return null;
      }
      return {
        id: "lifestyle-creep",
        severity: "medium",
        priority: 70,
        title: "Watch out for lifestyle creep",
        body: `Spending grew ${creep.expenseGrowthPct}% while income grew ${creep.incomeGrowthPct}%. Keep fixed upgrades below your raise.`,
        whyTriggered: `Expense growth (${creep.expenseGrowthPct}%) outpaced income growth (${creep.incomeGrowthPct}%) by ${creep.creepGapPct} pts.`,
        cooldownDays: 21,
      };
    },
  },
  {
    id: "category-surge",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const surged = ctx.categories.find(
        (c) =>
          c.previousSpent > 0 &&
          c.deltaPct !== null &&
          c.deltaPct >= SURGE_DELTA_PCT &&
          c.spent >= SURGE_MIN_PHP
      );
      if (!surged) return null;
      return {
        id: "category-surge",
        severity: "medium",
        priority: 64,
        title: `${surged.category} jumped ${surged.deltaPct}% vs last period`,
        body: `You spent ${php(surged.spent)} on ${surged.category}, up from ${php(surged.previousSpent)} previously.`,
        whyTriggered: `${surged.category} rose +${surged.deltaPct}% (threshold: +${SURGE_DELTA_PCT}% and >= ${php(SURGE_MIN_PHP)}).`,
        cooldownDays: 10,
      };
    },
  },
  {
    id: "category-concentration",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const top = ctx.categories[0];
      if (!top || top.sharePct < CONCENTRATION_SHARE_PCT) return null;
      return {
        id: "category-concentration",
        severity: "medium",
        priority: 55,
        title: `${top.category} makes up ${top.sharePct}% of spending`,
        body: "Nearly half of your outflow is concentrated in one category. Small cuts here will have the biggest impact.",
        whyTriggered: `${top.category} represents ${top.sharePct}% of total period expenses.`,
        cooldownDays: 14,
      };
    },
  },
  {
    id: "fee-leaks",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.leaks.feeLeaks.total < FEE_LEAK_MIN_PHP) return null;
      return {
        id: "fee-leaks",
        severity: "medium",
        priority: 73,
        title: `${php(ctx.leaks.feeLeaks.total)} lost to transfer & ATM fees`,
        body: `Batching bank/e-wallet transfers or using PESONet/free cash-in channels can save these ${ctx.leaks.feeLeaks.count} fee charges.`,
        whyTriggered: `Detected ${ctx.leaks.feeLeaks.count} fee transactions totaling ${php(ctx.leaks.feeLeaks.total)} in 90 days.`,
        cooldownDays: 14,
      };
    },
  },
  {
    id: "small-purchase-leaks",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const small = ctx.leaks.smallPurchaseLeaks;
      if (small.count < SMALL_LEAK_MIN_COUNT || small.total < SMALL_LEAK_MIN_PHP) {
        return null;
      }
      return {
        id: "small-purchase-leaks",
        severity: "medium",
        priority: 69,
        title: `Small treats added up to ${php(small.total)}`,
        body: `${small.count} discretionary purchases under ₱300 averaged ${php(small.averageAmount)} each over the last 90 days.`,
        whyTriggered: `${small.count} small want purchases <= ₱300 totaled ${php(small.total)}.`,
        cooldownDays: 14,
      };
    },
  },
  {
    id: "recurring-subscriptions",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      const subs = ctx.leaks.recurringSubscriptions;
      if (subs.length < 2) return null;
      const monthlyTotal = subs.reduce((s, item) => s + item.averageAmount, 0);
      return {
        id: "recurring-subscriptions",
        severity: "medium",
        priority: 60,
        title: `${subs.length} recurring subscriptions detected`,
        body: `Subscriptions average ~${php(monthlyTotal)}/mo. Audit which ones you still actively use.`,
        whyTriggered: `Found ${subs.length} merchants charging consistent amounts across >= 2 months.`,
        cooldownDays: 30,
      };
    },
  },
  {
    id: "sahod-frontloaded",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.cycleSplit.firstHalfSharePct < SAHOD_SKEW_PCT) return null;
      return {
        id: "sahod-frontloaded",
        severity: "medium",
        priority: 52,
        title: `${ctx.cycleSplit.firstHalfSharePct}% of spending happens on the 1st–15th`,
        body: "Most of your expenses fall in the first cutoff. Try reserving part of your 1st-cutoff pay for mid-month bills.",
        whyTriggered: `1st–15th cutoff (${php(ctx.cycleSplit.firstHalfSpent)}) is ${ctx.cycleSplit.firstHalfSharePct}% of period spend.`,
        cooldownDays: 21,
      };
    },
  },
  {
    id: "sahod-backloaded",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.cycleSplit.secondHalfSharePct < SAHOD_SKEW_PCT) return null;
      return {
        id: "sahod-backloaded",
        severity: "medium",
        priority: 52,
        title: `${ctx.cycleSplit.secondHalfSharePct}% of spending happens on the 16th–end`,
        body: "End-of-month expenses dominate your cycle. Setting aside 1st-cutoff cash helps smooth out month-end bills.",
        whyTriggered: `16th–end cutoff (${php(ctx.cycleSplit.secondHalfSpent)}) is ${ctx.cycleSplit.secondHalfSharePct}% of period spend.`,
        cooldownDays: 21,
      };
    },
  },
  {
    id: "setup-preset-nudge",
    requiresMinTransactions: false,
    evaluate: (ctx) => {
      if (ctx.hasActivePreset) return null;
      return {
        id: "setup-preset-nudge",
        severity: "medium",
        priority: 48,
        title: "Choose a budget preset for tailored targets",
        body: "Reports is currently using the 50/30/20 baseline. Pick a preset that matches your income style.",
        whyTriggered: "No active budget preset is configured on your profile.",
        actionLabel: "Browse presets",
        actionHref: "/dashboard/budget/presets",
        cooldownDays: 30,
      };
    },
  },
  {
    id: "setup-goals-nudge",
    requiresMinTransactions: false,
    evaluate: (ctx) => {
      if (ctx.hasGoals) return null;
      return {
        id: "setup-goals-nudge",
        severity: "medium",
        priority: 46,
        title: "Create your first savings goal",
        body: "Tracking an Emergency Fund or specific target unlocks monthly pace guidance on Reports.",
        whyTriggered: "You currently have 0 active savings goals.",
        actionLabel: "Create goal",
        actionHref: "/dashboard/savings-goals",
        cooldownDays: 30,
      };
    },
  },
  {
    id: "low-data-logging-nudge",
    requiresMinTransactions: false,
    evaluate: (ctx) => {
      if (ctx.transactionCount >= MIN_TXS_FOR_DATA_TIPS) return null;
      return {
        id: "low-data-logging-nudge",
        severity: "medium",
        priority: 45,
        title: "Log a few more transactions to unlock full diagnostics",
        body: "Add at least 3 standard transactions in this period to activate surge, leak, and pacing insights.",
        whyTriggered: `Only ${ctx.transactionCount} transaction(s) recorded (minimum ${MIN_TXS_FOR_DATA_TIPS}).`,
        actionLabel: "Add transaction",
        actionHref: "/dashboard/transactions",
        cooldownDays: 7,
      };
    },
  },
  {
    id: "strong-health-score",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.healthScore.score < STRONG_SCORE_THRESHOLD) return null;
      return {
        id: "strong-health-score",
        severity: "positive",
        priority: 40,
        title: `Strong financial health (${ctx.healthScore.score}/100)`,
        body: "Your savings rate, runway, and budget discipline are all working together. Keep the momentum steady.",
        whyTriggered: `Composite Financial Health Score is ${ctx.healthScore.score}/100 (${ctx.healthScore.band}).`,
        cooldownDays: 14,
      };
    },
  },
  {
    id: "strong-savings-streak",
    requiresMinTransactions: true,
    evaluate: (ctx) => {
      if (ctx.totalIncome <= 0 || ctx.vitals.savingsRatePct < SAVINGS_TARGET_PCT) {
        return null;
      }
      return {
        id: "strong-savings-streak",
        severity: "positive",
        priority: 35,
        title: `You saved ${ctx.vitals.savingsRatePct}% of your income`,
        body: `Saving ${php(ctx.totalSaved)} puts you ahead of the ${SAVINGS_TARGET_PCT}% benchmark.`,
        whyTriggered: `Net goal savings (${php(ctx.totalSaved)}) ÷ Income (${php(ctx.totalIncome)}) = ${ctx.vitals.savingsRatePct}%.`,
        cooldownDays: 14,
      };
    },
  },
];

const SEVERITY_RANK: Record<TipSeverity, number> = {
  high: 3,
  medium: 2,
  positive: 1,
};

export function evaluateTips(
  ctx: TipEngineContext,
  dismissals: ReadonlyArray<TipDismissalRecord>
): SurfacedTip[] {
  const activeDismissals = new Set(
    dismissals
      .filter((d) => d.expiresAt > ctx.referenceDate)
      .map((d) => d.ruleId)
  );

  const allowDataTips = ctx.transactionCount >= MIN_TXS_FOR_DATA_TIPS;
  const triggered: SurfacedTip[] = [];

  for (const rule of TIP_RULES) {
    if (rule.requiresMinTransactions && !allowDataTips) continue;
    if (activeDismissals.has(rule.id)) continue;
    const tip = rule.evaluate(ctx);
    if (tip) triggered.push(tip);
  }

  triggered.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return b.priority - a.priority;
  });

  return triggered.slice(0, MAX_VISIBLE_TIPS);
}
