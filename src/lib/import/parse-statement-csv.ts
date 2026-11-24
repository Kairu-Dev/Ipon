export type UncertainCsvField =
  | "title"
  | "amount"
  | "date"
  | "category"
  | "paymentMethod"
  | "type";

export interface ParsedStatementRow {
  type: "income" | "expense";
  title: string;
  amount: number;
  date: string;
  category: string;
  paymentMethod: string;
  note?: string;
  uncertainFields: UncertainCsvField[];
}

export interface CsvColumnMapping {
  dateCol: string;
  titleCol: string;
  debitCol?: string;
  creditCol?: string;
  amountCol?: string;
  referenceCol?: string;
  categoryCol?: string;
}

export interface ParsedCsvTable {
  headers: string[];
  rows: Record<string, string>[];
  headerLineIndex?: number;
  rawLines?: string[];
  rowSourceLineIndices?: number[];
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const HEADER_KEYWORDS = [
  "date",
  "description",
  "particulars",
  "merchant",
  "title",
  "debit",
  "credit",
  "amount",
  "reference",
];

/**
 * Parses a CSV statement text, automatically locating the first table header row
 * (skipping preamble rows such as "GCash Transaction History" or date range banners).
 */
export function parseStatementCsv(csvText: string): ParsedCsvTable {
  const rawLines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    return { headers: [], rows: [] };
  }

  let headerIdx = 0;
  for (let i = 0; i < Math.min(rawLines.length, 15); i++) {
    const cells = splitCsvLine(rawLines[i]);
    if (cells.length < 2) continue;
    const matchCount = cells.filter((c) =>
      HEADER_KEYWORDS.some((kw) => c.toLowerCase().includes(kw))
    ).length;
    if (matchCount >= 2) {
      headerIdx = i;
      break;
    }
  }

  const headers = splitCsvLine(rawLines[headerIdx]).map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  const rowSourceLineIndices: number[] = [];

  for (let i = headerIdx + 1; i < rawLines.length; i++) {
    const cells = splitCsvLine(rawLines[i]);
    // Skip repeated header rows on multi-page exports
    if (
      cells.length >= 2 &&
      cells[0].toLowerCase() === headers[0]?.toLowerCase() &&
      cells[1].toLowerCase() === headers[1]?.toLowerCase()
    ) {
      continue;
    }

    const rowObj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) {
        rowObj[h] = (cells[idx] ?? "").trim();
      }
    });
    rows.push(rowObj);
    rowSourceLineIndices.push(i);
  }

  return {
    headers,
    rows,
    headerLineIndex: headerIdx,
    rawLines,
    rowSourceLineIndices,
  };
}

export function detectColumnMapping(headers: string[]): CsvColumnMapping {
  const findHeader = (patterns: RegExp[]): string | undefined =>
    headers.find((h) => patterns.some((p) => p.test(h.trim())));

  const dateCol =
    findHeader([/^date/i, /date\s*and\s*time/i, /transaction\s*date/i, /posting\s*date/i]) ??
    headers[0] ??
    "";
  const titleCol =
    findHeader([/description/i, /particulars/i, /merchant/i, /title/i, /details/i, /narration/i]) ??
    headers[1] ??
    "";
  const debitCol = findHeader([/^debit$/i, /withdrawal/i, /money\s*out/i, /outflow/i]);
  const creditCol = findHeader([/^credit$/i, /deposit/i, /money\s*in/i, /inflow/i]);
  const amountCol = findHeader([/^amount$/i, /transaction\s*amount/i, /php\s*amount/i]);
  const referenceCol = findHeader([/reference/i, /ref\s*no/i, /remarks/i, /note/i]);
  const categoryCol = findHeader([/^category$/i]);

  return {
    dateCol,
    titleCol,
    debitCol,
    creditCol,
    amountCol,
    referenceCol,
    categoryCol,
  };
}

function normalizeDateString(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const isValidDate = (year: number, month: number, day: number) => {
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2099) {
      return false;
    }
    const dt = new Date(year, month - 1, day);
    return (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    );
  };

  // Match YYYY-MM-DD (with optional time suffix like "2026-09-23 12:19 PM")
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (!isValidDate(y, m, d)) return "";
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Match MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (slashMatch) {
    const p1 = parseInt(slashMatch[1], 10);
    const p2 = parseInt(slashMatch[2], 10);
    const year = parseInt(slashMatch[3], 10);
    // Assume MM/DD/YYYY unless p1 > 12
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (!isValidDate(year, month, day)) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return "";
}

function parseNumericAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₱$,\s]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

const SUMMARY_ROW_PATTERNS = [
  /^starting\s+balance$/i,
  /^ending\s+balance$/i,
  /^total\s+debit$/i,
  /^total\s+credit$/i,
  /^balance\s+forwarded$/i,
];

function cleanGcashAndBankDescription(rawDesc: string): {
  title: string;
  inferredCategory: string;
} {
  const desc = rawDesc.replace(/\s+/g, " ").trim();

  // Payment to <Merchant>, Merchant Transaction Number: ...
  const paymentToMatch = desc.match(
    /^Payment\s+to\s+([^,]+)(?:,\s*Merchant\s+Transaction\s+Number:.*)?$/i
  );
  if (paymentToMatch) {
    const merchant = paymentToMatch[1].trim();
    return {
      title: merchant.slice(0, 50),
      inferredCategory: inferCategoryFromTitle(merchant),
    };
  }

  // Buy Load Transaction for <number>
  if (/^Buy\s+Load\s+Transaction/i.test(desc)) {
    return {
      title: "Buy Load",
      inferredCategory: "Bills & Utilities",
    };
  }

  // Received GCash from <Bank> with account ending in ...
  const receivedMatch = desc.match(
    /^Received\s+GCash\s+from\s+(.+?)(?:\s+with\s+account\s+ending\s+in\s+.*)?$/i
  );
  if (receivedMatch) {
    const source = receivedMatch[1].trim();
    return {
      title: `Received from ${source}`.slice(0, 50),
      inferredCategory: "",
    };
  }

  // Sent GCash to <Bank/Wallet> with account ending in ...
  const sentMatch = desc.match(
    /^Sent\s+GCash\s+to\s+(.+?)(?:\s+with\s+account\s+ending\s+in\s+.*)?$/i
  );
  if (sentMatch) {
    const target = sentMatch[1].trim();
    return {
      title: `Transfer to ${target}`.slice(0, 50),
      inferredCategory: "",
    };
  }

  // Transfer from <num> to <num>
  if (/^Transfer\s+from\s+\d+\s+to\s+\d+/i.test(desc)) {
    return {
      title: "GCash Transfer",
      inferredCategory: "",
    };
  }

  return {
    title: desc.slice(0, 50),
    inferredCategory: inferCategoryFromTitle(desc),
  };
}

function inferCategoryFromTitle(title: string): string {
  const lower = title.toLowerCase();
  if (
    /foodpanda|jollibee|mcdonald|grabfood|chowking|mang inasal|starbucks|cafe|restaurant|coffee/.test(
      lower
    )
  ) {
    return "Food & Dining";
  }
  if (/lazada|shopee|tiktok shop|zalora|mall|uniqlo|watsons/.test(lower)) {
    return "Shopping";
  }
  if (/buy load|meralco|maynilad|pldt|globe|smart|converge|bill/.test(lower)) {
    return "Bills & Utilities";
  }
  if (/grabcar|angkas|joyride|beep|lrt|mrt|fuel|petron|shell/.test(lower)) {
    return "Transportation";
  }
  if (/netflix|spotify|steam|cinema|disney/.test(lower)) {
    return "Entertainment";
  }
  if (/payroll|salary/.test(lower)) {
    return "Salary";
  }
  return "";
}

export interface ApplyMappingOptions {
  defaultPaymentMethod?: string;
  availableCategories?: string[];
}

export function applyColumnMappingToRows(
  rows: Record<string, string>[],
  mapping: CsvColumnMapping,
  options: ApplyMappingOptions = {}
): ParsedStatementRow[] {
  const results: ParsedStatementRow[] = [];

  for (const row of rows) {
    const rawDesc = (row[mapping.titleCol] ?? "").trim();
    const rawDate = (row[mapping.dateCol] ?? "").trim();

    if (SUMMARY_ROW_PATTERNS.some((p) => p.test(rawDesc))) {
      continue;
    }

    let type: "income" | "expense" = "expense";
    let amount = 0;

    const debitVal = mapping.debitCol ? parseNumericAmount(row[mapping.debitCol]) : null;
    const creditVal = mapping.creditCol ? parseNumericAmount(row[mapping.creditCol]) : null;
    const singleAmtVal = mapping.amountCol ? parseNumericAmount(row[mapping.amountCol]) : null;

    if (debitVal !== null && Math.abs(debitVal) > 0) {
      type = "expense";
      amount = Math.round(Math.abs(debitVal) * 100) / 100;
    } else if (creditVal !== null && Math.abs(creditVal) > 0) {
      type = "income";
      amount = Math.round(Math.abs(creditVal) * 100) / 100;
    } else if (singleAmtVal !== null && Math.abs(singleAmtVal) > 0) {
      type = singleAmtVal < 0 ? "expense" : "income";
      amount = Math.round(Math.abs(singleAmtVal) * 100) / 100;
    }

    const cleanDate = normalizeDateString(rawDate);

    // Skip non-transaction lines without a valid date and without a positive amount
    if (!cleanDate && amount <= 0) {
      continue;
    }

    const { title, inferredCategory } = cleanGcashAndBankDescription(rawDesc);

    const explicitCategory = mapping.categoryCol
      ? (row[mapping.categoryCol] ?? "").trim()
      : "";
    let category = explicitCategory || inferredCategory;

    if (
      category &&
      options.availableCategories &&
      options.availableCategories.length > 0
    ) {
      const matched = options.availableCategories.find(
        (c) => c.toLowerCase() === category.toLowerCase()
      );
      category = matched ?? "";
    }

    const paymentMethod = options.defaultPaymentMethod ?? "";
    const rawRef = mapping.referenceCol ? (row[mapping.referenceCol] ?? "").trim() : "";
    const note = rawRef
      ? /^\d+$/.test(rawRef)
        ? `Ref: ${rawRef}`.slice(0, 150)
        : rawRef.slice(0, 150)
      : undefined;

    const uncertainFields: UncertainCsvField[] = [];
    if (!title) uncertainFields.push("title");
    if (amount <= 0) uncertainFields.push("amount");
    if (!cleanDate) uncertainFields.push("date");
    if (!category) uncertainFields.push("category");
    if (!paymentMethod) uncertainFields.push("paymentMethod");

    results.push({
      type,
      title,
      amount,
      date: cleanDate,
      category,
      paymentMethod,
      note,
      uncertainFields,
    });
  }

  return results;
}
