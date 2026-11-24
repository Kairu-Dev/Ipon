import {
  ParsedStatementRow,
  UncertainCsvField,
} from "./parse-statement-csv";

export type GrammarTokenType = "DATE" | "TIME" | "AMOUNT" | "REF" | "TEXT";

export interface GrammarToken {
  type: GrammarTokenType;
  raw: string;
  label: string;
}

export interface InducedRule {
  tokens: GrammarToken[];
  regexSource: string;
  exampleLine: string;
  tokenSummary: string[];
}

export interface RuleMatchCandidate {
  lineIndex: number;
  rawLine: string;
  row: ParsedStatementRow;
  confidence: number;
}

const DATE_ISO_RE = /^\d{4}[-/]\d{2}[-/]\d{2}$/;
const DATE_SLASH_RE = /^\d{1,2}[-/]\d{1,2}[-/]20\d{2}$/;
const DATE_NAMED_RE =
  /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2}$/i;
const TIME_RE = /^\d{1,2}:\d{2}(?:\s*(?:AM|PM|am|pm))?$/;
const AMOUNT_RE = /^(?:₱|PHP\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}$|^(?:₱|PHP\s*)?-?[0-9]+\.[0-9]{2}$/i;
const REF_RE = /^\d{8,16}$/;

function normalizeDateToken(raw: string): string {
  const iso = raw.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const slash = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  if (slash) {
    const p1 = parseInt(slash[1], 10);
    const p2 = parseInt(slash[2], 10);
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    return `${slash[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const monthNames: Record<string, string> = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    oct: "10",
    nov: "11",
    dec: "12",
  };
  const named = raw.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})\b/i
  );
  if (named) {
    const m = monthNames[named[1].slice(0, 3).toLowerCase()] ?? "01";
    const d = String(parseInt(named[2], 10)).padStart(2, "0");
    return `${named[3]}-${m}-${d}`;
  }

  return "";
}

/**
 * Tokenizes a raw statement line into semantic segments:
 * DATE, TIME, AMOUNT, REF, and TEXT.
 */
export function tokenizeStatementLine(line: string): GrammarToken[] {
  const cleaned = line.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  // Pre-capture multi-word date or time patterns before whitespace splitting
  const compositeRegex =
    /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2}|\d{4}[-/]\d{2}[-/]\d{2}|\d{1,2}[-/]\d{1,2}[-/]20\d{2}|\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)|\d{1,2}:\d{2}|(?:₱|PHP\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|(?:₱|PHP\s*)?-?[0-9]+\.[0-9]{2}|\d{8,16}|\S+)/gi;

  const rawChunks = cleaned.match(compositeRegex) ?? [];
  const tokens: GrammarToken[] = [];

  for (const chunk of rawChunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    if (
      DATE_ISO_RE.test(trimmed) ||
      DATE_SLASH_RE.test(trimmed) ||
      DATE_NAMED_RE.test(trimmed)
    ) {
      tokens.push({ type: "DATE", raw: trimmed, label: "Date" });
    } else if (TIME_RE.test(trimmed)) {
      tokens.push({ type: "TIME", raw: trimmed, label: "Time" });
    } else if (AMOUNT_RE.test(trimmed)) {
      tokens.push({ type: "AMOUNT", raw: trimmed, label: "Amount" });
    } else if (REF_RE.test(trimmed)) {
      tokens.push({ type: "REF", raw: trimmed, label: "Ref #" });
    } else {
      const prev = tokens[tokens.length - 1];
      if (prev && prev.type === "TEXT") {
        prev.raw = `${prev.raw} ${trimmed}`;
      } else {
        tokens.push({ type: "TEXT", raw: trimmed, label: "Title" });
      }
    }
  }

  return tokens;
}

function tokenTypeToRegexFragment(
  type: GrammarTokenType,
  captureIndex: { date: boolean; title: boolean; ref: boolean; amountCount: number }
): string {
  switch (type) {
    case "DATE":
      if (!captureIndex.date) {
        captureIndex.date = true;
        return "(?<date>(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2},?\\s+20\\d{2}|\\d{4}[-/]\\d{2}[-/]\\d{2}|\\d{1,2}[-/]\\d{1,2}[-/]20\\d{2})";
      }
      return "(?:\\d{4}[-/]\\d{2}[-/]\\d{2}|\\d{1,2}[-/]\\d{1,2}[-/]20\\d{2})";
    case "TIME":
      return "(?:\\d{1,2}:\\d{2}(?:\\s*(?:AM|PM|am|pm))?)";
    case "REF":
      if (!captureIndex.ref) {
        captureIndex.ref = true;
        return "(?<ref>\\d{8,16})";
      }
      return "\\d{8,16}";
    case "AMOUNT":
      captureIndex.amountCount += 1;
      if (captureIndex.amountCount === 1) {
        return "(?:₱|PHP\\s*)?(?<amount>-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?[0-9]+\\.[0-9]{2})";
      }
      if (captureIndex.amountCount === 2) {
        return "(?:₱|PHP\\s*)?(?<balance>-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?[0-9]+\\.[0-9]{2})";
      }
      return "(?:₱|PHP\\s*)?(?:-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?[0-9]+\\.[0-9]{2})";
    case "TEXT":
      if (!captureIndex.title) {
        captureIndex.title = true;
        return "(?<title>.+?)";
      }
      return "(?:.+?)";
  }
}

/**
 * Synthesizes a reusable regex rule from an example unrecorded statement line.
 */
export function synthesizeRuleFromLine(line: string): InducedRule {
  const tokens = tokenizeStatementLine(line);
  const captureState = {
    date: false,
    title: false,
    ref: false,
    amountCount: 0,
  };

  const parts = tokens.map((t) => tokenTypeToRegexFragment(t.type, captureState));
  const regexSource = parts.length > 0 ? `^\\s*${parts.join("\\s+")}\\s*$` : "";

  const tokenSummary = tokens.map((t) => {
    switch (t.type) {
      case "DATE":
        return "[Date]";
      case "TIME":
        return "[Time]";
      case "TEXT":
        return "[Title]";
      case "REF":
        return "[Ref #]";
      case "AMOUNT":
        return "[Amount]";
    }
  });

  return {
    tokens,
    regexSource,
    exampleLine: line.replace(/\s+/g, " ").trim(),
    tokenSummary,
  };
}

export function extractRowFromLineWithRegex(
  line: string,
  regexSource: string,
  defaults: {
    defaultPaymentMethod?: string;
    defaultCategory?: string;
  } = {}
): { row: ParsedStatementRow; confidence: number } | null {
  if (!regexSource.trim()) return null;
  const cleaned = line.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;

  let re: RegExp;
  try {
    re = new RegExp(regexSource, "i");
  } catch {
    return null;
  }

  const m = cleaned.match(re);
  if (!m) return null;

  const groups = m.groups ?? {};
  const rawDate = groups.date ?? m[1] ?? "";
  const rawTitle = (groups.title ?? m[2] ?? "").trim();
  const rawRef = (groups.ref ?? "").trim();
  const rawAmt = (groups.amount ?? m[3] ?? "").replace(/[₱PHP,\s]/gi, "");

  const date = normalizeDateToken(rawDate);
  const signedAmount = parseFloat(rawAmt);
  if (!Number.isFinite(signedAmount) || Math.abs(signedAmount) <= 0) {
    return null;
  }

  const amount = Math.round(Math.abs(signedAmount) * 100) / 100;
  const title = rawTitle.slice(0, 50) || "Imported Transaction";
  const isIncome =
    signedAmount > 0 &&
    /\b(salary|payroll|received|credit|deposit|allowance|refund)\b/i.test(cleaned);
  const type: "income" | "expense" =
    signedAmount < 0 ? "expense" : isIncome ? "income" : "expense";

  let category = defaults.defaultCategory ?? "";
  if (!category) {
    if (/salary|payroll/i.test(cleaned)) category = "Salary";
    else if (/food|jollibee|mcdonald|cafe|restaurant/i.test(cleaned))
      category = "Food & Dining";
    else if (/load|bill|meralco|pldt|globe|smart/i.test(cleaned))
      category = "Bills & Utilities";
  }

  const paymentMethod = defaults.defaultPaymentMethod ?? "GCash";
  const note = rawRef ? `Ref: ${rawRef}` : undefined;

  const uncertainFields: UncertainCsvField[] = [];
  if (!date) uncertainFields.push("date");
  if (!category) uncertainFields.push("category");

  let confidence = 0.6;
  if (date) confidence += 0.2;
  if (rawTitle.length >= 3) confidence += 0.1;
  if (rawRef) confidence += 0.1;

  return {
    row: {
      type,
      title,
      amount,
      date: date || new Date().toISOString().slice(0, 10),
      category,
      paymentMethod,
      note,
      uncertainFields,
    },
    confidence: Math.min(1, Math.round(confidence * 100) / 100),
  };
}

/**
 * Tests a regex pattern across all raw statement lines and returns matching candidates.
 */
export function evaluateRuleAcrossLines(
  rawLines: string[],
  regexSource: string,
  defaults: {
    defaultPaymentMethod?: string;
    defaultCategory?: string;
  } = {}
): RuleMatchCandidate[] {
  const candidates: RuleMatchCandidate[] = [];
  rawLines.forEach((rawLine, lineIndex) => {
    const res = extractRowFromLineWithRegex(rawLine, regexSource, defaults);
    if (res) {
      candidates.push({
        lineIndex,
        rawLine,
        row: res.row,
        confidence: res.confidence,
      });
    }
  });
  return candidates;
}
