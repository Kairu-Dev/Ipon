import {
  ParsedStatementRow,
  UncertainCsvField,
} from "./parse-statement-csv";

export type GrammarTokenType =
  | "DATE"
  | "TIME"
  | "AMOUNT"
  | "REF"
  | "TEXT"
  | "IGNORE";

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
const AMOUNT_RE =
  /^-?(?:₱|PHP\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}$|^-?(?:₱|PHP\s*)?-?[0-9]+\.[0-9]{2}$/i;
const REF_RE = /^\d{8,16}$/;
const NESTED_QUANTIFIER_RE = /\((?!\?[a-z<:])[^()]*[+*]\)[+*]/;

export function getLocalDateIsoString(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isValidCalendarDate(
  year: number,
  month: number,
  day: number
): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 2000 ||
    year > 2099 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

export function normalizeDateToken(raw: string): string {
  const iso = raw.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (iso) {
    const year = parseInt(iso[1], 10);
    const month = parseInt(iso[2], 10);
    const day = parseInt(iso[3], 10);
    if (!isValidCalendarDate(year, month, day)) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const slash = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  if (slash) {
    const p1 = parseInt(slash[1], 10);
    const p2 = parseInt(slash[2], 10);
    const year = parseInt(slash[3], 10);
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (!isValidCalendarDate(year, month, day)) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const monthNames: Record<string, number> = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  };
  const named = raw.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})\b/i
  );
  if (named) {
    const month = monthNames[named[1].slice(0, 3).toLowerCase()] ?? 0;
    const day = parseInt(named[2], 10);
    const year = parseInt(named[3], 10);
    if (!isValidCalendarDate(year, month, day)) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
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
    /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2}|\d{4}[-/]\d{2}[-/]\d{2}|\d{1,2}[-/]\d{1,2}[-/]20\d{2}|\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)|\d{1,2}:\d{2}|-?(?:₱|PHP\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|-?(?:₱|PHP\s*)?-?[0-9]+\.[0-9]{2}|\d{8,16}|\S+)/gi;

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
        return "(?<amount>-?(?:₱|PHP\\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?(?:₱|PHP\\s*)?-?[0-9]+\\.[0-9]{2})";
      }
      if (captureIndex.amountCount === 2) {
        return "(?<balance>-?(?:₱|PHP\\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?(?:₱|PHP\\s*)?-?[0-9]+\\.[0-9]{2})";
      }
      return "(?:-?(?:₱|PHP\\s*)?-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?(?:₱|PHP\\s*)?-?[0-9]+\\.[0-9]{2})";
    case "TEXT":
      if (!captureIndex.title) {
        captureIndex.title = true;
        return "(?<title>.+?)";
      }
      return "(?:.+?)";
    case "IGNORE":
      return "(?:\\S+)";
  }
}

/**
 * Compiles an edited array of GrammarTokens into a named-group regex rule.
 * Allows users with zero regex knowledge to click any token block and reassign
 * its role (DATE, TIME, TEXT/Title, AMOUNT, REF, or IGNORE).
 */
export function compileRuleFromTokens(
  tokens: GrammarToken[],
  exampleLine = ""
): InducedRule {
  // Collapse adjacent TEXT tokens so two consecutive Title blocks match cleanly
  const normalizedTokens: GrammarToken[] = [];
  for (const tok of tokens) {
    const prev = normalizedTokens[normalizedTokens.length - 1];
    if (prev && prev.type === "TEXT" && tok.type === "TEXT") {
      prev.raw = `${prev.raw} ${tok.raw}`;
    } else {
      normalizedTokens.push({ ...tok });
    }
  }

  const captureState = {
    date: false,
    title: false,
    ref: false,
    amountCount: 0,
  };

  const parts = normalizedTokens.map((t) =>
    tokenTypeToRegexFragment(t.type, captureState)
  );
  const regexSource = parts.length > 0 ? `^\\s*${parts.join("\\s+")}\\s*$` : "";

  const tokenSummary = normalizedTokens.map((t) => {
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
      case "IGNORE":
        return "[Ignore]";
    }
  });

  return {
    tokens: normalizedTokens,
    regexSource,
    exampleLine:
      exampleLine || normalizedTokens.map((t) => t.raw).join(" ").trim(),
    tokenSummary,
  };
}

/**
 * Synthesizes a reusable regex rule from an example unrecorded statement line.
 */
export function synthesizeRuleFromLine(line: string): InducedRule {
  const tokens = tokenizeStatementLine(line);
  return compileRuleFromTokens(tokens, line.replace(/\s+/g, " ").trim());
}

export function extractRowFromLineWithRegex(
  line: string,
  regexSource: string,
  defaults: {
    defaultPaymentMethod?: string;
    defaultCategory?: string;
  } = {}
): { row: ParsedStatementRow; confidence: number } | null {
  const trimmedRegex = regexSource.trim();
  if (
    !trimmedRegex ||
    trimmedRegex.length > 500 ||
    NESTED_QUANTIFIER_RE.test(trimmedRegex)
  ) {
    return null;
  }

  const cleaned = line.replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length > 500) return null;

  let re: RegExp;
  try {
    re = new RegExp(trimmedRegex, "i");
  } catch {
    return null;
  }

  const m = cleaned.match(re);
  if (!m) return null;

  const groups = m.groups ?? {};
  const rawDate = groups.date ?? m[1] ?? "";
  const rawTitle = (groups.title ?? m[2] ?? "").trim();
  const rawRef = (groups.ref ?? "").trim();

  let rawAmtCandidate = groups.amount ?? "";
  if (!rawAmtCandidate) {
    // Find first positional capture group that looks like a decimal currency amount
    for (let i = 1; i < m.length; i++) {
      if (m[i] && AMOUNT_RE.test(m[i].trim())) {
        rawAmtCandidate = m[i];
        break;
      }
    }
  }

  const isNegative = rawAmtCandidate.includes("-");
  const numericStr = rawAmtCandidate.replace(/(?:PHP|₱|,|-|\s)/gi, "");

  const date = normalizeDateToken(rawDate);
  const absVal = parseFloat(numericStr);
  if (!Number.isFinite(absVal) || absVal <= 0) {
    return null;
  }

  const signedAmount = isNegative ? -absVal : absVal;
  const amount = Math.round(absVal * 100) / 100;
  const title = rawTitle.slice(0, 50) || "Imported Transaction";
  const isIncome =
    signedAmount > 0 &&
    /\b(salary|payroll|received|credit|deposit|allowance|refund)\b/i.test(cleaned);
  const type: "income" | "expense" =
    signedAmount < 0 ? "expense" : isIncome ? "income" : "expense";

  let category = defaults.defaultCategory ?? "";
  if (!category) {
    if (/salary|payroll/i.test(cleaned)) category = "Salary";
    else if (/food|jollibee|mcdonald|cafe|restaurant|coffee/i.test(cleaned))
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
      date: date || getLocalDateIsoString(),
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
