import { describe, expect, it } from "vitest";
import { detectFinancialLeaks, normalizeMerchant } from "./leaks";

describe("normalizeMerchant", () => {
  it("normalizes casing, whitespace, and trailing reference numbers", () => {
    expect(normalizeMerchant("  SPOTIFY   PH #4821 ")).toBe("spotify ph");
    expect(normalizeMerchant("Netflix.com 90210")).toBe("netflix.com");
    expect(normalizeMerchant("PLDT Fiber REF-123456")).toBe("pldt fiber");
  });
});

describe("detectFinancialLeaks", () => {
  it("returns clean empty state when fewer than 3 standard expense transactions exist", () => {
    const result = detectFinancialLeaks({
      trailing90DayTxs: [
        { type: "expense", title: "Spotify", amount: 149, category: "Entertainment", date: "2026-10-10", entryKind: "standard" },
        { type: "expense", title: "Spotify", amount: 149, category: "Entertainment", date: "2026-11-10", entryKind: "standard" },
      ],
      categoryBucketMap: { Entertainment: "want" },
    });

    expect(result.recurringSubscriptions).toEqual([]);
    expect(result.smallPurchaseLeaks.count).toBe(0);
    expect(result.feeLeaks.count).toBe(0);
  });

  it("detects recurring subscriptions across >=2 distinct months within ±15% variance while ignoring variable daily meals", () => {
    const result = detectFinancialLeaks({
      trailing90DayTxs: [
        { type: "expense", title: "Spotify PH #101", amount: 149, category: "Entertainment", date: "2026-09-15", entryKind: "standard" },
        { type: "expense", title: "Spotify PH #202", amount: 149, category: "Entertainment", date: "2026-10-15", entryKind: "standard" },
        { type: "expense", title: "Spotify PH #303", amount: 149, category: "Entertainment", date: "2026-11-15", entryKind: "standard" },
        // Variable daily meals with same merchant should NOT be flagged as fixed subscription
        { type: "expense", title: "GrabFood", amount: 180, category: "Food & Dining", date: "2026-10-02", entryKind: "standard" },
        { type: "expense", title: "GrabFood", amount: 650, category: "Food & Dining", date: "2026-11-04", entryKind: "standard" },
        // Single-month duplicate should NOT be flagged as multi-month recurring
        { type: "expense", title: "iCloud", amount: 179, category: "Entertainment", date: "2026-11-01", entryKind: "standard" },
        { type: "expense", title: "iCloud", amount: 179, category: "Entertainment", date: "2026-11-05", entryKind: "standard" },
      ],
      categoryBucketMap: {
        Entertainment: "want",
        "Food & Dining": "want",
      },
    });

    expect(result.recurringSubscriptions).toHaveLength(1);
    expect(result.recurringSubscriptions[0]).toMatchObject({
      normalizedKey: "spotify ph",
      averageAmount: 149,
      monthsDetected: 3,
      occurrences: 3,
    });
  });

  it("sums small discretionary purchases <= ₱300 and transfer/ATM fee leaks separately", () => {
    const result = detectFinancialLeaks({
      trailing90DayTxs: [
        { type: "expense", title: "Iced Coffee", amount: 165, category: "Coffee", date: "2026-11-01", entryKind: "standard" },
        { type: "expense", title: "Milk Tea", amount: 140, category: "Food & Dining", date: "2026-11-03", entryKind: "standard" },
        { type: "expense", title: "InstaPay Transfer Fee", amount: 15, category: "Other", date: "2026-11-04", entryKind: "standard" },
        { type: "expense", title: "BPI ATM Fee", amount: 18, category: "Bills & Utilities", date: "2026-11-06", entryKind: "standard" },
        // Non-standard transfer should be ignored
        { type: "expense", title: "Wallet Transfer", amount: 1000, category: "Transfer", date: "2026-11-07", entryKind: "transfer" },
      ],
      categoryBucketMap: {
        Coffee: "want",
        "Food & Dining": "want",
        Other: "want",
        "Bills & Utilities": "need",
      },
    });

    expect(result.smallPurchaseLeaks.count).toBe(3); // 165 + 140 + 15 (want <= 300)
    expect(result.smallPurchaseLeaks.total).toBe(320);
    expect(result.feeLeaks.count).toBe(2);
    expect(result.feeLeaks.total).toBe(33);
  });
});
