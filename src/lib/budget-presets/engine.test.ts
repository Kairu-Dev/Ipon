import { describe, expect, it } from "vitest";
import {
  STARTER_PRESETS,
  allocateBucketAmounts,
  applyPreset,
  classifySpend,
  computeWilsonScore,
  containsBlockedContent,
  getDefaultBucketForCategory,
  recommendPreset,
  sinkingFundMonthly,
  validatePreset,
} from "./index";
import type { PresetBucket, PresetDefinition } from "./types";

describe("STARTER_PRESETS catalogue", () => {
  it("ships all 14 starter presets and every starter passes validatePreset", () => {
    expect(STARTER_PRESETS).toHaveLength(14);
    const slugs = new Set(STARTER_PRESETS.map((p) => p.slug));
    expect(slugs.size).toBe(14);

    for (const preset of STARTER_PRESETS) {
      const result = validatePreset(preset);
      expect(result.valid, `Preset ${preset.slug} failed: ${result.errors.join(", ")}`).toBe(true);
      expect(result.errors).toEqual([]);
      expect(["A", "B"]).toContain(preset.tier);
      expect(preset.provenance?.trim().length).toBeGreaterThan(0);
    }
  });

  it("assigns sensible default buckets for built-in expense categories", () => {
    expect(getDefaultBucketForCategory("Rent")).toBe("need");
    expect(getDefaultBucketForCategory("Load & Bills")).toBe("need");
    expect(getDefaultBucketForCategory("Transportation")).toBe("need");
    expect(getDefaultBucketForCategory("Food & Dining")).toBe("want");
    expect(getDefaultBucketForCategory("Shopping")).toBe("want");
    expect(getDefaultBucketForCategory("Savings")).toBe("save");
  });
});

describe("validatePreset", () => {
  const validBuckets: PresetBucket[] = [
    {
      key: "needs",
      label: "Needs",
      kind: "need",
      pct: 50,
      categories: ["Rent", "Load & Bills"],
      color: "#0F766E",
      icon: "home",
    },
    {
      key: "wants",
      label: "Wants",
      kind: "want",
      pct: 30,
      categories: ["Food & Dining"],
      color: "#D97706",
      icon: "shopping-bag",
    },
    {
      key: "save",
      label: "Save",
      kind: "save",
      pct: 20,
      categories: ["Savings"],
      color: "#15803D",
      icon: "piggy-bank",
    },
  ];

  it("rejects presets whose bucket percentages do not sum to 100%", () => {
    const low = validatePreset({
      name: "Under 100",
      description: "Sums to 95%",
      method: "percent",
      buckets: [
        { ...validBuckets[0], pct: 50 },
        { ...validBuckets[1], pct: 25 },
        { ...validBuckets[2], pct: 20 },
      ],
    });
    expect(low.valid).toBe(false);
    expect(low.errors.some((e) => e.includes("100%"))).toBe(true);

    const high = validatePreset({
      name: "Over 100",
      description: "Sums to 110%",
      method: "percent",
      buckets: [
        { ...validBuckets[0], pct: 60 },
        { ...validBuckets[1], pct: 30 },
        { ...validBuckets[2], pct: 20 },
      ],
    });
    expect(high.valid).toBe(false);
    expect(high.errors.some((e) => e.includes("100%"))).toBe(true);
  });

  it("rejects more than 12 buckets or negative percentages", () => {
    const tooMany: PresetBucket[] = Array.from({ length: 13 }, (_, i) => ({
      key: `b${i}`,
      label: `Bucket ${i}`,
      kind: "need",
      pct: i === 0 ? 4 : 8,
      categories: [],
      color: "#0F766E",
      icon: "home",
    }));
    const res = validatePreset({
      name: "Too Many Buckets",
      description: "Has 13 buckets",
      method: "percent",
      buckets: tooMany,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("12"))).toBe(true);

    const neg = validatePreset({
      name: "Negative Bucket",
      description: "Contains negative pct",
      method: "percent",
      buckets: [
        { ...validBuckets[0], pct: 110 },
        { ...validBuckets[1], pct: -10 },
      ],
    });
    expect(neg.valid).toBe(false);
  });

  it("enforces title (<=50) and description (<=160) caps and deterministic blocklist", () => {
    const longTitle = validatePreset({
      name: "A".repeat(51),
      description: "Valid description",
      method: "percent",
      buckets: validBuckets,
    });
    expect(longTitle.valid).toBe(false);

    const longDesc = validatePreset({
      name: "Valid Name",
      description: "B".repeat(161),
      method: "percent",
      buckets: validBuckets,
    });
    expect(longDesc.valid).toBe(false);

    const blocked = validatePreset({
      name: "Free Crypto Scam Signals",
      description: "Join telegram for guaranteed returns",
      method: "percent",
      buckets: validBuckets,
    });
    expect(blocked.valid).toBe(false);
    expect(containsBlockedContent("Guaranteed crypto scam")).toBe(true);

    const emailPii = validatePreset({
      name: "My Budget",
      description: "Contact me at user@example.com",
      method: "percent",
      buckets: validBuckets,
    });
    expect(emailPii.valid).toBe(false);

    const categoryBypass = validatePreset({
      name: "Clean Title",
      description: "Clean description",
      method: "percent",
      buckets: [
        { ...validBuckets[0], categories: ["Contact scammer@example.com"] },
        validBuckets[1],
        validBuckets[2],
      ],
    });
    expect(categoryBypass.valid).toBe(false);

    const badColor = validatePreset({
      name: "Clean Title",
      description: "Clean description",
      method: "percent",
      buckets: [
        { ...validBuckets[0], color: "url(javascript:alert(1))" },
        validBuckets[1],
        validBuckets[2],
      ],
    });
    expect(badColor.valid).toBe(false);
  });
});

describe("allocateBucketAmounts", () => {
  it("allocates ₱10,005 across 50/30/20 losslessly without ₱1 rounding drift", () => {
    const amounts = allocateBucketAmounts(10005, [50, 30, 20]);
    expect(amounts).toEqual([5003, 3001, 2001]);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(10005);
  });
});

describe("applyPreset", () => {
  const balanced = STARTER_PRESETS.find((p) => p.slug === "balanced-50-30-20") as PresetDefinition;

  it("scales Balanced 50/30/20 to ₱40,000 without losing pesos to rounding", () => {
    const result = applyPreset(balanced, 40000, [
      { name: "Rent", type: "expense", bucket: "need", icon: "home" },
      { name: "Load & Bills", type: "expense", bucket: "need", icon: "wifi" },
      { name: "Transportation", type: "expense", bucket: "need", icon: "bus" },
      { name: "Food & Dining", type: "expense", bucket: "want", icon: "utensils" },
      { name: "Shopping", type: "expense", bucket: "want", icon: "shopping-bag" },
      { name: "Others", type: "expense", bucket: "want", icon: "more-horizontal" },
      { name: "Savings", type: "expense", bucket: "save", icon: "piggy-bank" },
    ]);

    expect(result.totalAllocated).toBe(40000);
    const needsBucket = result.buckets.find((b) => b.key === "needs");
    const wantsBucket = result.buckets.find((b) => b.key === "wants");
    const saveBucket = result.buckets.find((b) => b.key === "save");

    expect(needsBucket?.amount).toBe(20000);
    expect(wantsBucket?.amount).toBe(12000);
    expect(saveBucket?.amount).toBe(8000);

    // 20,000 split across 3 needs categories => 6667 + 6667 + 6666 = 20000 (lossless)
    const needsSum = needsBucket!.categories.reduce((acc, c) => acc + c.monthlyLimit, 0);
    expect(needsSum).toBe(20000);
    expect(wantsBucket!.categories.reduce((acc, c) => acc + c.monthlyLimit, 0)).toBe(12000);
    expect(saveBucket!.categories.reduce((acc, c) => acc + c.monthlyLimit, 0)).toBe(8000);
  });

  it("respects user-updated category buckets when mapping categories", () => {
    const result = applyPreset(balanced, 30000, [
      { name: "Rent", type: "expense", bucket: "need" },
      { name: "Food & Dining", type: "expense", bucket: "need" },
      { name: "Shopping", type: "expense", bucket: "want" },
      { name: "Savings", type: "expense", bucket: "save" },
    ]);

    const foodLimit = result.categoryLimits.find((c) => c.category === "Food & Dining");
    expect(foodLimit?.bucketKind).toBe("need");
    expect(foodLimit?.monthlyLimit).toBe(7500); // 15,000 / 2
  });

  it("handles zero or negative netIncome safely", () => {
    const result = applyPreset(balanced, 0, [{ name: "Rent", type: "expense", bucket: "need" }]);
    expect(result.totalAllocated).toBe(0);
    expect(result.categoryLimits).toEqual([]);
  });
});

describe("classifySpend", () => {
  it("groups standard expenses by category bucket and excludes transfers/opening balances/income", () => {
    const totals = classifySpend(
      [
        { type: "expense", amount: 10000, category: "Rent" },
        { type: "expense", amount: 2500, category: "Food & Dining" },
        { type: "expense", amount: 4000, category: "Savings" },
        { type: "expense", amount: 1500, category: "Food & Dining", entryKind: "transfer" },
        { type: "expense", amount: 500, category: "Rent", entryKind: "opening_balance" },
        { type: "income", amount: 30000, category: "Salary" },
      ],
      {
        Rent: "need",
        "Food & Dining": "need",
        Savings: "save",
      }
    );

    expect(totals.need).toBe(12500);
    expect(totals.want).toBe(0);
    expect(totals.save).toBe(4000);
    expect(totals.debt).toBe(0);
    expect(totals.sinking).toBe(0);
    expect(totals.give).toBe(0);
  });
});

describe("recommendPreset", () => {
  it("maps user quiz answers deterministically to starter preset slugs", () => {
    expect(recommendPreset({ hasHighInterestDebt: true, wantsStrictReset: true })).toBe(
      "financial-audit-lockdown"
    );
    expect(recommendPreset({ hasHighInterestDebt: true })).toBe("debt-crusher");
    expect(recommendPreset({ incomeType: "freelance" })).toBe("freelancer-irregular");
    expect(recommendPreset({ incomeType: "student" })).toBe("student-allowance");
    expect(recommendPreset({ dislikesTracking: true })).toBe("pay-yourself-first-80-20");
    expect(recommendPreset({ highEssentialCosts: true })).toBe("high-cost-70-20-10");
    expect(recommendPreset({ supportsFamily: true })).toBe("family-provider-padala");
    expect(recommendPreset({ prefersSemiMonthlySplit: true })).toBe("sahod-split-15-30");
    expect(recommendPreset({})).toBe("balanced-50-30-20");
  });
});

describe("sinkingFundMonthly", () => {
  it("computes ceiling monthly deposit rounded to centavos", () => {
    expect(sinkingFundMonthly(12000, "2027-05-01", "2026-11-01")).toBe(2000);
    expect(sinkingFundMonthly(10000, "2027-02-01", "2026-11-01")).toBe(3333.34);
    expect(sinkingFundMonthly(5000, "2026-11-01", "2026-11-15")).toBe(5000);
    expect(sinkingFundMonthly(0, "2027-05-01", "2026-11-01")).toBe(0);
  });
});

describe("computeWilsonScore", () => {
  it("returns 0 for zero votes and ranks higher-confidence positive ratios above tiny samples", () => {
    expect(computeWilsonScore(0, 0)).toBe(0);
    const smallSample = computeWilsonScore(1, 0);
    const largeSample = computeWilsonScore(20, 1);
    expect(largeSample).toBeGreaterThan(smallSample);
    expect(computeWilsonScore(0, 5)).toBe(0);
  });
});
