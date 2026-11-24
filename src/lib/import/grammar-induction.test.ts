import { describe, it, expect } from "vitest";
import {
  tokenizeStatementLine,
  synthesizeRuleFromLine,
  evaluateRuleAcrossLines,
} from "./grammar-induction";

describe("grammar-induction", () => {
  it("tokenizes a standard GCash statement line into DATE, TIME, TEXT, REF, AMOUNT, AMOUNT", () => {
    const line =
      "2026-11-05 09:30 AM Monthly Salary Credit from Company XYZ 9001122334455 12000.00 13249.50";
    const tokens = tokenizeStatementLine(line);

    expect(tokens.map((t) => t.type)).toEqual([
      "DATE",
      "TIME",
      "TEXT",
      "REF",
      "AMOUNT",
      "AMOUNT",
    ]);
    expect(tokens[0].raw).toBe("2026-11-05");
    expect(tokens[1].raw).toBe("09:30 AM");
    expect(tokens[2].raw).toBe("Monthly Salary Credit from Company XYZ");
    expect(tokens[3].raw).toBe("9001122334455");
    expect(tokens[4].raw).toBe("12000.00");
  });

  it("synthesizes a rule from an example line and matches sibling lines across a document", () => {
    const example =
      "2026-11-05 09:30 AM Monthly Salary Credit from Company XYZ 9001122334455 12000.00 13249.50";
    const rule = synthesizeRuleFromLine(example);

    expect(rule.tokenSummary).toEqual([
      "[Date]",
      "[Time]",
      "[Title]",
      "[Ref #]",
      "[Amount]",
      "[Amount]",
    ]);
    expect(rule.regexSource).toContain("(?<date>");
    expect(rule.regexSource).toContain("(?<title>");
    expect(rule.regexSource).toContain("(?<amount>");

    const docLines = [
      "GCash Transaction History",
      "STARTING BALANCE 2000.00",
      example,
      "2026-11-06 02:15 PM Payment to Jollibee Foods 9001122334456 245.50 13004.00",
    ];

    const matches = evaluateRuleAcrossLines(docLines, rule.regexSource, {
      defaultPaymentMethod: "GCash",
    });

    expect(matches).toHaveLength(2);
    expect(matches[0].lineIndex).toBe(2);
    expect(matches[0].row.type).toBe("income");
    expect(matches[0].row.amount).toBe(12000);
    expect(matches[0].row.category).toBe("Salary");
    expect(matches[0].confidence).toBeGreaterThanOrEqual(0.9);

    expect(matches[1].lineIndex).toBe(3);
    expect(matches[1].row.amount).toBe(245.5);
    expect(matches[1].row.category).toBe("Food & Dining");
  });

  it("handles named dates and lines without reference numbers", () => {
    const line = "Nov 15, 2026 GrabCar Ride to Office 320.00";
    const rule = synthesizeRuleFromLine(line);
    const matches = evaluateRuleAcrossLines([line], rule.regexSource);

    expect(matches).toHaveLength(1);
    expect(matches[0].row.date).toBe("2026-11-15");
    expect(matches[0].row.title).toBe("GrabCar Ride to Office");
    expect(matches[0].row.amount).toBe(320);
  });

  it("returns empty array safely when regex is invalid", () => {
    const matches = evaluateRuleAcrossLines(["2026-11-01 Test 100.00"], "([unclosed");
    expect(matches).toEqual([]);
  });

  it("rejects out-of-range calendar dates (e.g. 99/99/2026, Nov 99, 2026, 2026-02-31) and handles negative currency prefix -₱100.00", () => {
    const tokens = tokenizeStatementLine("2026-11-05 Coffee -₱150.25");
    expect(tokens.map((t) => t.type)).toEqual(["DATE", "TEXT", "AMOUNT"]);

    const rule = synthesizeRuleFromLine("2026-11-05 Coffee -₱150.25");
    const validMatches = evaluateRuleAcrossLines(["2026-11-05 Coffee -₱150.25"], rule.regexSource);
    expect(validMatches).toHaveLength(1);
    expect(validMatches[0].row.amount).toBe(150.25);
    expect(validMatches[0].row.type).toBe("expense");

    const invalidDateMatches = evaluateRuleAcrossLines(
      ["99/99/2026 Invalid Date 100.00", "2026-02-31 Impossible Feb 100.00"],
      rule.regexSource
    );
    expect(invalidDateMatches[0].row.uncertainFields).toContain("date");
    expect(invalidDateMatches[1].row.uncertainFields).toContain("date");
  });

  it("rejects ReDoS nested quantifier regex patterns and lines over 500 chars", () => {
    const evilRegex = "^(a+)+$";
    const longLine = "a".repeat(600);
    expect(evaluateRuleAcrossLines(["aaaa!"], evilRegex)).toEqual([]);
    expect(evaluateRuleAcrossLines([longLine], "^(?<title>.+)$")).toEqual([]);
  });
});
