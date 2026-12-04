import { getDefaultBucketForCategory } from "./starter-presets";
import {
  BUCKET_KINDS,
  type AppliedBucketAllocation,
  type ApplyPresetResult,
  type BucketKind,
  type PresetDefinition,
  type PresetValidationInput,
  type PresetValidationResult,
  type RecommendPresetAnswers,
  type SpendByBucket,
  type SpendClassificationTransaction,
  type UserCategoryInput,
} from "./types";

const MAX_TITLE_LENGTH = 50;
const MAX_DESCRIPTION_LENGTH = 160;
const MAX_BUCKETS = 12;
const MAX_BUCKET_LABEL_LENGTH = 40;
const MAX_BUCKET_CATEGORIES = 20;
const MAX_CATEGORY_NAME_LENGTH = 50;
const MAX_HANDLE_LENGTH = 30;
const PCT_TOLERANCE = 0.01;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{3,8}$/i;

const BLOCKED_TERMS = [
  "scam",
  "ponzi",
  "pyramid scheme",
  "crypto signal",
  "guaranteed returns",
  "double your money",
  "telegram",
  "whatsapp",
  "casino",
  "gambling",
  "porn",
  "nsfw",
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "putangina",
  "gago",
  "tanga",
  "ulol",
] as const;

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const URL_PATTERN = /(?:https?:\/\/|www\.)\S+/i;
const PH_PHONE_PATTERN = /(?:\+63|09)\d{9}\b/;

const VALID_BUCKET_KIND_SET = new Set<string>(BUCKET_KINDS);

export function containsBlockedContent(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return false;
  if (EMAIL_PATTERN.test(normalized)) return true;
  if (URL_PATTERN.test(normalized)) return true;
  if (PH_PHONE_PATTERN.test(normalized)) return true;
  return BLOCKED_TERMS.some((term) => normalized.includes(term));
}

export function validatePreset(
  input: PresetValidationInput
): PresetValidationResult {
  const errors: string[] = [];
  const name = input.name.trim();
  const description = input.description.trim();

  if (!name) {
    errors.push("Preset title is required.");
  } else if (name.length > MAX_TITLE_LENGTH) {
    errors.push(`Preset title cannot exceed ${MAX_TITLE_LENGTH} characters.`);
  }

  if (!description) {
    errors.push("Preset description is required.");
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(
      `Preset description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`
    );
  }

  if (input.authorHandle !== undefined) {
    const handle = input.authorHandle.trim();
    if (handle.length > MAX_HANDLE_LENGTH) {
      errors.push(`Author handle cannot exceed ${MAX_HANDLE_LENGTH} characters.`);
    }
    if (containsBlockedContent(handle)) {
      errors.push("Author handle contains disallowed or personal contact content.");
    }
  }

  if (containsBlockedContent(name) || containsBlockedContent(description)) {
    errors.push(
      "Preset title or description contains blocked terms, links, or personal contact details."
    );
  }

  if (!Array.isArray(input.buckets) || input.buckets.length === 0) {
    errors.push("Preset must include at least 1 bucket.");
  } else if (input.buckets.length > MAX_BUCKETS) {
    errors.push(`Preset cannot exceed ${MAX_BUCKETS} buckets.`);
  } else {
    let pctSum = 0;
    const seenKeys = new Set<string>();

    for (const bucket of input.buckets) {
      const key = bucket.key.trim();
      const label = bucket.label.trim();
      if (!key) {
        errors.push("Every bucket must have a non-empty key.");
      } else if (seenKeys.has(key)) {
        errors.push(`Duplicate bucket key "${key}".`);
      } else {
        seenKeys.add(key);
      }

      if (!label) {
        errors.push("Every bucket must have a label.");
      } else if (label.length > MAX_BUCKET_LABEL_LENGTH) {
        errors.push(
          `Bucket label "${label}" cannot exceed ${MAX_BUCKET_LABEL_LENGTH} characters.`
        );
      } else if (containsBlockedContent(label)) {
        errors.push(`Bucket label "${label}" contains disallowed content.`);
      }

      if (!HEX_COLOR_PATTERN.test(bucket.color.trim())) {
        errors.push(`Bucket "${label || key}" must use a valid hex color.`);
      }

      if (!Array.isArray(bucket.categories)) {
        errors.push(`Bucket "${label || key}" categories must be an array.`);
      } else if (bucket.categories.length > MAX_BUCKET_CATEGORIES) {
        errors.push(
          `Bucket "${label || key}" cannot exceed ${MAX_BUCKET_CATEGORIES} mapped categories.`
        );
      } else {
        for (const rawCat of bucket.categories) {
          const cat = rawCat.trim();
          if (!cat || cat.length > MAX_CATEGORY_NAME_LENGTH) {
            errors.push(
              `Mapped category names in "${label || key}" must be 1-${MAX_CATEGORY_NAME_LENGTH} characters.`
            );
            break;
          }
          if (containsBlockedContent(cat)) {
            errors.push(
              `Mapped category "${cat}" contains disallowed or personal contact content.`
            );
            break;
          }
        }
      }

      if (!VALID_BUCKET_KIND_SET.has(bucket.kind)) {
        errors.push(`Invalid bucket kind "${String(bucket.kind)}".`);
      }

      if (typeof bucket.pct !== "number" || !Number.isFinite(bucket.pct) || bucket.pct < 0) {
        errors.push(`Bucket "${label || key}" percentage must be a non-negative number.`);
      } else {
        pctSum += bucket.pct;
      }
    }

    if (Math.abs(pctSum - 100) > PCT_TOLERANCE) {
      errors.push(
        `Bucket percentages must total 100% (currently ${Number(pctSum.toFixed(2))}%).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Largest-remainder integer allocation so rounded weights sum exactly to `total`.
 */
function allocateIntegerWeights(total: number, weights: number[]): number[] {
  if (total <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }
  const weightSum = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (weightSum <= 0) {
    return weights.map(() => 0);
  }

  const exact = weights.map((w) => (Math.max(0, w) / weightSum) * total);
  const floors = exact.map((val) => Math.floor(val));
  const remainder = total - floors.reduce((acc, v) => acc + v, 0);

  const rankedIndices = exact
    .map((val, idx) => ({ idx, frac: val - floors[idx] }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < remainder; i++) {
    floors[rankedIndices[i % rankedIndices.length].idx] += 1;
  }
  return floors;
}

export function allocateBucketAmounts(
  netIncome: number,
  pcts: number[]
): number[] {
  if (!Number.isFinite(netIncome) || netIncome <= 0 || pcts.length === 0) {
    return pcts.map(() => 0);
  }
  return allocateIntegerWeights(Math.round(netIncome), pcts);
}

function splitEvenlyLossless(total: number, count: number): number[] {
  if (count <= 0 || total <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, idx) => base + (idx < remainder ? 1 : 0));
}

export function applyPreset(
  preset: Pick<PresetDefinition, "buckets">,
  netIncome: number,
  userCategories: UserCategoryInput[]
): ApplyPresetResult {
  if (!Number.isFinite(netIncome) || netIncome <= 0 || preset.buckets.length === 0) {
    return {
      totalAllocated: 0,
      buckets: [],
      categoryLimits: [],
    };
  }

  const roundedIncome = Math.round(netIncome);
  const bucketAmounts = allocateIntegerWeights(
    roundedIncome,
    preset.buckets.map((b) => b.pct)
  );

  const activeExpenseCategories = userCategories.filter(
    (c) =>
      c.type !== "income" &&
      !c.archivedAt &&
      c.name.trim().toLowerCase() !== "uncategorized"
  );

  // Assign each active user category to its best-matching bucket using the user's
  // explicit `bucket` (or default bucket) first, breaking ties by `bucket.categories`.
  const bucketAssignedCategories = new Map<string, UserCategoryInput[]>();
  for (const b of preset.buckets) {
    bucketAssignedCategories.set(b.key, []);
  }

  for (const cat of activeExpenseCategories) {
    const lowerName = cat.name.trim().toLowerCase();
    const effectiveKind = cat.bucket ?? getDefaultBucketForCategory(cat.name);

    const sameKindBuckets = preset.buckets.filter((b) => b.kind === effectiveKind);
    if (sameKindBuckets.length > 0) {
      const explicitMatch = sameKindBuckets.find((b) =>
        b.categories.some((name) => name.trim().toLowerCase() === lowerName)
      );
      const chosen = explicitMatch ?? sameKindBuckets[0];
      bucketAssignedCategories.get(chosen.key)!.push(cat);
      continue;
    }

    // Fallback: match by explicit preset category list (e.g. debt/give/sinking bucket)
    const fallbackBucket = preset.buckets.find(
      (b) =>
        (b.kind === "save" || lowerName !== "savings") &&
        b.categories.some((name) => name.trim().toLowerCase() === lowerName)
    );
    if (fallbackBucket) {
      bucketAssignedCategories.get(fallbackBucket.key)!.push(cat);
    }
  }

  const appliedBuckets: AppliedBucketAllocation[] = [];
  const mergedCategoryLimits = new Map<
    string,
    {
      category: string;
      monthlyLimit: number;
      bucketKey: string;
      bucketKind: BucketKind;
      color: string;
      icon?: string;
    }
  >();

  for (let i = 0; i < preset.buckets.length; i++) {
    const bucket = preset.buckets[i];
    const amount = bucketAmounts[i];
    let assigned = bucketAssignedCategories.get(bucket.key) ?? [];

    // If no user categories matched by kind, fall back to active categories named in bucket.categories
    if (assigned.length === 0 && bucket.categories.length > 0) {
      const wantedNames = new Set(
        bucket.categories.map((n) => n.trim().toLowerCase())
      );
      assigned = activeExpenseCategories.filter((c) => {
        const lower = c.name.trim().toLowerCase();
        if (lower === "savings" && bucket.kind !== "save") return false;
        return wantedNames.has(lower);
      });
    }

    const targets: Array<{ name: string; icon?: string }> =
      assigned.length > 0
        ? assigned.map((c) => ({ name: c.name, icon: c.icon }))
        : bucket.categories.length > 0
          ? [{ name: bucket.categories[0], icon: bucket.icon }]
          : [{ name: bucket.label, icon: bucket.icon }];

    const splits = splitEvenlyLossless(amount, targets.length);
    const bucketCategories = targets
      .map((target, idx) => ({
        category: target.name,
        monthlyLimit: splits[idx] ?? 0,
        icon: target.icon ?? bucket.icon,
        color: bucket.color,
      }))
      .filter((entry) => entry.monthlyLimit > 0);

    appliedBuckets.push({
      key: bucket.key,
      label: bucket.label,
      kind: bucket.kind,
      pct: bucket.pct,
      amount,
      categories: bucketCategories,
    });

    for (const entry of bucketCategories) {
      const lowerKey = entry.category.trim().toLowerCase();
      const existing = mergedCategoryLimits.get(lowerKey);
      if (existing) {
        existing.monthlyLimit += entry.monthlyLimit;
      } else {
        mergedCategoryLimits.set(lowerKey, {
          category: entry.category,
          monthlyLimit: entry.monthlyLimit,
          bucketKey: bucket.key,
          bucketKind: bucket.kind,
          color: entry.color,
          icon: entry.icon,
        });
      }
    }
  }

  return {
    totalAllocated: roundedIncome,
    buckets: appliedBuckets,
    categoryLimits: Array.from(mergedCategoryLimits.values()),
  };
}

export function classifySpend(
  transactions: SpendClassificationTransaction[],
  categoryBucketMap: Record<string, BucketKind>
): SpendByBucket {
  const totals: SpendByBucket = {
    need: 0,
    want: 0,
    save: 0,
    debt: 0,
    sinking: 0,
    give: 0,
  };

  const lowerBucketMap = new Map<string, BucketKind>();
  for (const [name, kind] of Object.entries(categoryBucketMap)) {
    lowerBucketMap.set(name.trim().toLowerCase(), kind);
  }

  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    if (
      tx.entryKind === "transfer" ||
      tx.entryKind === "opening_balance" ||
      tx.entryKind === "reconciliation"
    ) {
      continue;
    }
    if (typeof tx.amount !== "number" || !Number.isFinite(tx.amount) || tx.amount <= 0) {
      continue;
    }
    const lowerCat = tx.category.trim().toLowerCase();
    const bucket = lowerBucketMap.get(lowerCat) ?? getDefaultBucketForCategory(tx.category);
    totals[bucket] += tx.amount;
  }

  return totals;
}

export function recommendPreset(answers: RecommendPresetAnswers): string {
  if (answers.hasHighInterestDebt && answers.wantsStrictReset) {
    return "financial-audit-lockdown";
  }
  if (answers.hasHighInterestDebt) {
    return "debt-crusher";
  }
  if (answers.incomeType === "freelance" || answers.incomeType === "business") {
    return "freelancer-irregular";
  }
  if (answers.incomeType === "student") {
    return "student-allowance";
  }
  if (answers.dislikesTracking) {
    return "pay-yourself-first-80-20";
  }
  if (answers.highEssentialCosts) {
    return "high-cost-70-20-10";
  }
  if (answers.supportsFamily) {
    return "family-provider-padala";
  }
  if (answers.prefersSemiMonthlySplit) {
    return "sahod-split-15-30";
  }
  return "balanced-50-30-20";
}

function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function sinkingFundMonthly(
  cost: number,
  dueDate: string,
  today: string
): number {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  const due = parseYmd(dueDate);
  const now = parseYmd(today);
  if (!due || !now) return Math.ceil(cost * 100) / 100;

  const rawMonths = (due.year - now.year) * 12 + (due.month - now.month);
  const monthsUntilDue = Math.max(1, rawMonths);
  return Math.ceil((cost / monthsUntilDue) * 100) / 100;
}

export function computeWilsonScore(upvotes: number, downvotes: number): number {
  const up = Math.max(0, upvotes);
  const down = Math.max(0, downvotes);
  const n = up + down;
  if (n === 0) return 0;

  const z = 1.96; // 95% confidence interval
  const z2 = z * z;
  const p = up / n;
  const numerator =
    p + z2 / (2 * n) - z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n);
  const denominator = 1 + z2 / n;
  return Math.max(0, Number((numerator / denominator).toFixed(6)));
}
