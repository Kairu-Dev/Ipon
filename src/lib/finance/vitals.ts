import { classifySpend } from "../budget-presets/engine";
import type { BucketKind } from "../budget-presets/types";
import type { ReportBudgetComparisonRow } from "./reports";
import { isStandardTransaction, type TransactionEntryKind } from "./transactions";

export type IncomeType = "salaried" | "freelance" | "student" | "business";
export type HealthScoreBand = "Needs Attention" | "Building" | "Steady" | "Strong";

export interface PlanVsActualTransactionInput {
  type: "income" | "expense";
  amount: number;
  category: string;
  entryKind?: TransactionEntryKind;
}

export interface PlanVsActualPresetInput {
  name: string;
  buckets: ReadonlyArray<{
    key: string;
    kind: BucketKind;
    label: string;
    pct: number;
  }>;
}

export interface PlanVsActualBucketRow {
  key: string;
  kind: BucketKind;
  label: string;
  targetPct: number;
  actualPct: number;
  variancePct: number;
  targetAmount: number;
  actualAmount: number;
  varianceAmount: number;
}

export interface PlanVsActualResult {
  presetName: string;
  isBaselineFallback: boolean;
  basisAmount: number;
  buckets: PlanVsActualBucketRow[];
  verdict: string;
}

const DEFAULT_50_30_20_BUCKETS: ReadonlyArray<{
  key: string;
  kind: BucketKind;
  label: string;
  pct: number;
}> = [
  { key: "needs", kind: "need", label: "Needs", pct: 50 },
  { key: "wants", kind: "want", label: "Wants", pct: 30 },
  { key: "save", kind: "save", label: "Savings", pct: 20 },
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computePlanVsActual(input: {
  transactions: ReadonlyArray<PlanVsActualTransactionInput>;
  totalSaved: number;
  totalIncome: number;
  plannedNetIncome?: number;
  categoryBucketMap: Record<string, BucketKind>;
  activePreset: PlanVsActualPresetInput | null;
}): PlanVsActualResult {
  const isBaselineFallback = !input.activePreset || input.activePreset.buckets.length === 0;
  const presetName = isBaselineFallback ? "Balanced 50/30/20" : input.activePreset!.name;
  const targetBuckets = isBaselineFallback
    ? DEFAULT_50_30_20_BUCKETS
    : input.activePreset!.buckets;

  const basisAmount =
    typeof input.plannedNetIncome === "number" && input.plannedNetIncome > 0
      ? input.plannedNetIncome
      : Math.max(0, input.totalIncome);

  const nonSavingsExpenses = input.transactions.filter(
    (tx) => tx.category.trim().toLowerCase() !== "savings"
  );
  const spendByBucket = classifySpend(
    nonSavingsExpenses as Array<{
      type: "income" | "expense";
      amount: number;
      category: string;
      entryKind?: TransactionEntryKind;
    }>,
    input.categoryBucketMap
  );
  spendByBucket.save = roundCents(spendByBucket.save + Math.max(0, input.totalSaved));

  const actualByKind = new Map<BucketKind, number>();
  for (const kind of Object.keys(spendByBucket) as BucketKind[]) {
    actualByKind.set(kind, spendByBucket[kind]);
  }

  const assignedKinds = new Set<BucketKind>();
  const rows: PlanVsActualBucketRow[] = targetBuckets.map((bucket) => {
    const actualAmount = assignedKinds.has(bucket.kind)
      ? 0
      : roundCents(actualByKind.get(bucket.kind) ?? 0);
    assignedKinds.add(bucket.kind);

    const targetAmount = roundCents((basisAmount * bucket.pct) / 100);
    const actualPct = basisAmount > 0 ? round1((actualAmount / basisAmount) * 100) : 0;
    const variancePct = round1(actualPct - bucket.pct);
    const varianceAmount = roundCents(actualAmount - targetAmount);

    return {
      key: bucket.key,
      kind: bucket.kind,
      label: bucket.label,
      targetPct: bucket.pct,
      actualPct,
      variancePct,
      targetAmount,
      actualAmount,
      varianceAmount,
    };
  });

  const verdict = buildPlanVsActualVerdict(rows, basisAmount);

  return {
    presetName,
    isBaselineFallback,
    basisAmount,
    buckets: rows,
    verdict,
  };
}

function buildPlanVsActualVerdict(
  rows: ReadonlyArray<PlanVsActualBucketRow>,
  basisAmount: number
): string {
  if (basisAmount <= 0) {
    return "Log income or set a planned monthly income to compare your actual split.";
  }
  const wantRow = rows.find((r) => r.kind === "want");
  const needRow = rows.find((r) => r.kind === "need");
  const saveRow = rows.find((r) => r.kind === "save");

  if (wantRow && wantRow.variancePct >= 10) {
    return `Wants are ${wantRow.variancePct} pts above your target—trimming discretionary spend will free up cash.`;
  }
  if (needRow && needRow.variancePct >= 10) {
    return `Essentials are ${needRow.variancePct} pts above target; consider a high-essential preset if fixed costs stay elevated.`;
  }
  if (saveRow && saveRow.variancePct >= 0) {
    return `On track—your savings rate meets or beats your ${saveRow.targetPct}% target.`;
  }
  if (saveRow && saveRow.variancePct < 0) {
    return `Savings are ${Math.abs(saveRow.variancePct)} pts below your ${saveRow.targetPct}% target for this period.`;
  }
  return "Your spending is balanced across your configured buckets.";
}

export interface VitalSignsInput {
  savingsRate: number;
  liquidSavings: number;
  monthlyEssentialSpend: number;
  incomeType?: IncomeType;
  budgetComparison: ReadonlyArray<ReportBudgetComparisonRow>;
  grossMonthlyIncome?: number;
  plannedNetIncome?: number;
  monthlyDebtPayments?: number;
}

export interface VitalSignsResult {
  savingsRatePct: number;
  savingsRateTargetPct: number;
  liquidSavings: number;
  monthlyEssentialSpend: number;
  emergencyRunwayMonths: number | null;
  emergencyRunwayTargetMonths: number;
  budgetAdherencePct: number | null;
  budgetsWithinLimit: number;
  totalBudgets: number;
  dtiPct: number | null;
  dtiBasisAmount: number | null;
  monthlyDebtPayments: number | null;
}

export function computeVitalSigns(input: VitalSignsInput): VitalSignsResult {
  const emergencyRunwayTargetMonths =
    input.incomeType === "freelance" || input.incomeType === "business" ? 6 : 3;

  const emergencyRunwayMonths =
    input.monthlyEssentialSpend > 0
      ? round1(Math.max(0, input.liquidSavings) / input.monthlyEssentialSpend)
      : null;

  const totalBudgets = input.budgetComparison.length;
  const budgetsWithinLimit = input.budgetComparison.filter(
    (b) => b.status !== "exceeded"
  ).length;
  const budgetAdherencePct =
    totalBudgets > 0 ? Math.round((budgetsWithinLimit / totalBudgets) * 100) : null;

  const dtiBasisCandidate =
    typeof input.grossMonthlyIncome === "number" && input.grossMonthlyIncome > 0
      ? input.grossMonthlyIncome
      : typeof input.plannedNetIncome === "number" && input.plannedNetIncome > 0
        ? input.plannedNetIncome
        : null;

  const hasDebt =
    typeof input.monthlyDebtPayments === "number" && input.monthlyDebtPayments > 0;
  const dtiPct =
    hasDebt && dtiBasisCandidate !== null
      ? round1((input.monthlyDebtPayments! / dtiBasisCandidate) * 100)
      : null;

  return {
    savingsRatePct: clamp(Math.round(input.savingsRate), 0, 100),
    savingsRateTargetPct: 20,
    liquidSavings: roundCents(Math.max(0, input.liquidSavings)),
    monthlyEssentialSpend: roundCents(Math.max(0, input.monthlyEssentialSpend)),
    emergencyRunwayMonths,
    emergencyRunwayTargetMonths,
    budgetAdherencePct,
    budgetsWithinLimit,
    totalBudgets,
    dtiPct,
    dtiBasisAmount: dtiBasisCandidate,
    monthlyDebtPayments: hasDebt ? roundCents(input.monthlyDebtPayments!) : null,
  };
}

export interface FinancialHealthScoreResult {
  score: number;
  scoreOutOf10: number;
  band: HealthScoreBand;
  dtiIncluded: boolean;
  pillars: Array<{
    key: "runway" | "savingsRate" | "budgetAdherence" | "dti";
    score: number;
    weight: number;
  }>;
}

function scoreSavingsRate(pct: number, targetPct: number): number {
  if (targetPct <= 0) return 100;
  return clamp((pct / targetPct) * 100, 0, 100);
}

function scoreRunway(months: number, targetMonths: number): number {
  if (targetMonths <= 0) return 100;
  return clamp((months / targetMonths) * 100, 0, 100);
}

function scoreDti(dtiPct: number): number {
  if (dtiPct <= 15) return 100;
  if (dtiPct <= 36) return 100 - ((dtiPct - 15) / (36 - 15)) * 35;
  if (dtiPct <= 43) return 65 - ((dtiPct - 36) / (43 - 36)) * 30;
  return clamp(35 - ((dtiPct - 43) / 17) * 35, 0, 35);
}

export function getHealthScoreBand(score: number): HealthScoreBand {
  if (score >= 85) return "Strong";
  if (score >= 65) return "Steady";
  if (score >= 40) return "Building";
  return "Needs Attention";
}

export function computeFinancialHealthScore(
  vitals: VitalSignsResult
): FinancialHealthScoreResult {
  const rawPillars: Array<{
    key: "runway" | "savingsRate" | "budgetAdherence" | "dti";
    score: number;
    baseWeight: number;
  }> = [
    {
      key: "savingsRate",
      score: scoreSavingsRate(vitals.savingsRatePct, vitals.savingsRateTargetPct),
      baseWeight: 30,
    },
  ];

  if (vitals.emergencyRunwayMonths !== null) {
    rawPillars.push({
      key: "runway",
      score: scoreRunway(
        vitals.emergencyRunwayMonths,
        vitals.emergencyRunwayTargetMonths
      ),
      baseWeight: 30,
    });
  }

  if (vitals.budgetAdherencePct !== null) {
    rawPillars.push({
      key: "budgetAdherence",
      score: clamp(vitals.budgetAdherencePct, 0, 100),
      baseWeight: 25,
    });
  }

  const dtiIncluded = vitals.dtiPct !== null;
  if (vitals.dtiPct !== null) {
    rawPillars.push({
      key: "dti",
      score: scoreDti(vitals.dtiPct),
      baseWeight: 15,
    });
  }

  const totalBaseWeight = rawPillars.reduce((sum, p) => sum + p.baseWeight, 0);
  const pillars = rawPillars.map((p) => ({
    key: p.key,
    score: Math.round(p.score),
    weight: Math.round((p.baseWeight / totalBaseWeight) * 100),
  }));

  const weightedSum = rawPillars.reduce(
    (sum, p) => sum + p.score * (p.baseWeight / totalBaseWeight),
    0
  );
  const score = clamp(Math.round(weightedSum), 0, 100);

  return {
    score,
    scoreOutOf10: round1(score / 10),
    band: getHealthScoreBand(score),
    dtiIncluded,
    pillars,
  };
}

export interface MonthEndForecastResult {
  daysElapsed: number;
  daysInMonth: number;
  dailyPace: number;
  projectedTotalExpenses: number;
  projectedOverages: Array<{
    category: string;
    spent: number;
    limit: number;
    projectedSpent: number;
    projectedOverage: number;
  }>;
}

export function computeMonthEndForecast(input: {
  isCurrentCycle: boolean;
  totalExpenses: number;
  budgetComparison: ReadonlyArray<ReportBudgetComparisonRow>;
  referenceDate: string;
}): MonthEndForecastResult | null {
  if (!input.isCurrentCycle) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate)) return null;

  const [yStr, mStr, dStr] = input.referenceDate.split("-");
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const daysElapsed = Math.max(1, parseInt(dStr, 10));
  const daysInMonth = new Date(year, month, 0).getDate();

  const dailyPace = roundCents(Math.max(0, input.totalExpenses) / daysElapsed);
  const projectedTotalExpenses = roundCents(dailyPace * daysInMonth);

  const projectedOverages = input.budgetComparison
    .map((row) => {
      const projectedSpent = roundCents((row.spent / daysElapsed) * daysInMonth);
      return {
        category: row.category,
        spent: row.spent,
        limit: row.limit,
        projectedSpent,
        projectedOverage: roundCents(projectedSpent - row.limit),
      };
    })
    .filter((row) => row.projectedOverage > 0)
    .sort((a, b) => b.projectedOverage - a.projectedOverage);

  return {
    daysElapsed,
    daysInMonth,
    dailyPace,
    projectedTotalExpenses,
    projectedOverages,
  };
}

export interface SahodCycleSplitResult {
  firstHalfSpent: number;
  secondHalfSpent: number;
  firstHalfSharePct: number;
  secondHalfSharePct: number;
}

export function computeSahodCycleSplit(
  transactions: ReadonlyArray<{
    type: "income" | "expense";
    amount: number;
    category: string;
    date: string;
    entryKind?: TransactionEntryKind;
  }>
): SahodCycleSplitResult {
  let firstHalfSpent = 0;
  let secondHalfSpent = 0;

  for (const tx of transactions) {
    if (!isStandardTransaction(tx)) continue;
    if (tx.type !== "expense") continue;
    if (tx.category.trim().toLowerCase() === "savings") continue;
    const day = parseInt(tx.date.slice(8, 10), 10);
    if (!Number.isFinite(day)) continue;
    if (day <= 15) {
      firstHalfSpent += tx.amount;
    } else {
      secondHalfSpent += tx.amount;
    }
  }

  firstHalfSpent = roundCents(firstHalfSpent);
  secondHalfSpent = roundCents(secondHalfSpent);
  const total = firstHalfSpent + secondHalfSpent;
  const firstHalfSharePct = total > 0 ? Math.round((firstHalfSpent / total) * 100) : 0;
  const secondHalfSharePct = total > 0 ? 100 - firstHalfSharePct : 0;

  return {
    firstHalfSpent,
    secondHalfSpent,
    firstHalfSharePct,
    secondHalfSharePct,
  };
}

export interface LifestyleCreepResult {
  incomeGrowthPct: number;
  expenseGrowthPct: number;
  creepGapPct: number;
  hasCreep: boolean;
}

export function computeLifestyleCreep(input: {
  currentIncome: number;
  previousIncome: number;
  currentExpenses: number;
  previousExpenses: number;
}): LifestyleCreepResult | null {
  if (input.previousIncome <= 0 || input.previousExpenses <= 0) {
    return null;
  }
  const incomeGrowthPct = round1(
    ((input.currentIncome - input.previousIncome) / input.previousIncome) * 100
  );
  const expenseGrowthPct = round1(
    ((input.currentExpenses - input.previousExpenses) / input.previousExpenses) * 100
  );
  const creepGapPct = round1(expenseGrowthPct - incomeGrowthPct);

  return {
    incomeGrowthPct,
    expenseGrowthPct,
    creepGapPct,
    hasCreep: creepGapPct > 0 && expenseGrowthPct > 0,
  };
}
