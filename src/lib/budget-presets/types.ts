export const BUCKET_KINDS = [
  "need",
  "want",
  "save",
  "debt",
  "sinking",
  "give",
] as const;

export type BucketKind = (typeof BUCKET_KINDS)[number];

export const PRESET_METHODS = [
  "percent",
  "zero_based",
  "envelope",
  "kakeibo",
  "custom",
] as const;

export type PresetMethod = (typeof PRESET_METHODS)[number];

export const PRESET_TIERS = ["A", "B", "community"] as const;
export type PresetTier = (typeof PRESET_TIERS)[number];

export const PRESET_VISIBILITIES = [
  "system",
  "private",
  "unlisted",
  "public",
] as const;
export type PresetVisibility = (typeof PRESET_VISIBILITIES)[number];

export interface PresetBucket {
  key: string;
  label: string;
  kind: BucketKind;
  pct: number;
  categories: string[];
  color: string;
  icon: string;
}

export interface PresetRules {
  emergencyFundMonths?: number;
  reservePct?: number;
  alertAtPct?: number;
  basis: "net_income";
}

export interface PresetDefinition {
  slug: string;
  name: string;
  description: string;
  method: PresetMethod;
  tier: PresetTier;
  provenance?: string;
  buckets: PresetBucket[];
  rules?: PresetRules;
}

export interface PresetValidationInput {
  name: string;
  description: string;
  method: PresetMethod;
  buckets: PresetBucket[];
  authorHandle?: string;
}

export interface PresetValidationResult {
  valid: boolean;
  errors: string[];
}

export interface UserCategoryInput {
  name: string;
  type?: "expense" | "income";
  bucket?: BucketKind;
  icon?: string;
  archivedAt?: string;
}

export interface AppliedBucketAllocation {
  key: string;
  label: string;
  kind: BucketKind;
  pct: number;
  amount: number;
  categories: Array<{
    category: string;
    monthlyLimit: number;
    icon?: string;
    color: string;
  }>;
}

export interface ApplyPresetResult {
  totalAllocated: number;
  buckets: AppliedBucketAllocation[];
  categoryLimits: Array<{
    category: string;
    monthlyLimit: number;
    bucketKey: string;
    bucketKind: BucketKind;
    color: string;
    icon?: string;
  }>;
}

export interface SpendClassificationTransaction {
  type: "income" | "expense";
  amount: number;
  category: string;
  entryKind?: "standard" | "opening_balance" | "transfer" | "reconciliation";
}

export type SpendByBucket = Record<BucketKind, number>;

export interface RecommendPresetAnswers {
  hasHighInterestDebt?: boolean;
  incomeType?: "salaried" | "freelance" | "student" | "business";
  dislikesTracking?: boolean;
  highEssentialCosts?: boolean;
  supportsFamily?: boolean;
  prefersSemiMonthlySplit?: boolean;
  wantsStrictReset?: boolean;
}
