import {
  ParsedStatementRow,
  UncertainCsvField,
} from "./parse-statement-csv";
import { normalizeDateToken } from "./grammar-induction";
import type { PdfLineGeometry } from "./pdf-geometry";

export interface LocalParseOptions {
  availableCategories?: string[];
  availablePaymentMethods?: string[];
  defaultPaymentMethod?: string;
}

export interface RawStatementLineInfo {
  lineNumber: number;
  text: string;
  status: "matched" | "unmatched" | "header";
  matchedRowIndex?: number;
  /** Where this line sits on its PDF page (PDF sources only). */
  geometry?: PdfLineGeometry;
  /** Identifies which uploaded PDF the geometry belongs to. */
  sourceId?: string;
}

export interface StatementBalanceSummary {
  startingBalance: number | null;
  endingBalance: number | null;
  earliestDate: string | null;
}

/**
 * Scans raw statement lines (PDF, OCR, or CSV lines) for STARTING BALANCE
 * and ENDING BALANCE summary values so the user can optionally include the
 * starting balance as a carry-over income entry during import review.
 */
export function extractStatementBalanceSummary(
  lines: string[],
  rows: ParsedStatementRow[] = []
): StatementBalanceSummary {
  let startingBalance: number | null = null;
  let endingBalance: number | null = null;

  for (const raw of lines) {
    const cleaned = raw.replace(/["']/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned) continue;

    if (startingBalance === null) {
      const startMatch = cleaned.match(
        /STARTING\s+BALANCE[\s,;:₱PHP]*([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})/i
      );
      if (startMatch) {
        const val = parseFloat(startMatch[1].replace(/,/g, ""));
        if (Number.isFinite(val) && val > 0) {
          startingBalance = Math.round(val * 100) / 100;
        }
      }
    }

    if (endingBalance === null) {
      const endMatch = cleaned.match(
        /ENDING\s+BALANCE[\s,;:₱PHP]*([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})/i
      );
      if (endMatch) {
        const val = parseFloat(endMatch[1].replace(/,/g, ""));
        if (Number.isFinite(val) && val >= 0) {
          endingBalance = Math.round(val * 100) / 100;
        }
      }
    }
  }

  const validDates = rows
    .map((r) => r.date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const earliestDate = validDates[0] ?? null;

  return {
    startingBalance,
    endingBalance,
    earliestDate,
  };
}

export interface StatementParseDetailedResult {
  rows: ParsedStatementRow[];
  rawLines: RawStatementLineInfo[];
  normalizedLines: string[];
  startingBalance?: number | null;
  endingBalance?: number | null;
}

function inferCategoryFromText(
  text: string,
  availableCategories: string[] = []
): string {
  const lower = text.toLowerCase();
  let candidate = "";

  if (
    /foodpanda|jollibee|mcdonald|grabfood|chowking|mang inasal|starbucks|cafe|restaurant|coffee|pizza|burger|bakery|tea/.test(
      lower
    )
  ) {
    candidate = "Food & Dining";
  } else if (
    /lazada|shopee|tiktok shop|zalora|mall|uniqlo|watsons|sm |robinsons|puregold|grocery|supermarket/.test(
      lower
    )
  ) {
    candidate = "Shopping";
  } else if (
    /buy load|meralco|maynilad|pldt|globe|smart|converge|bill|electric|water|internet/.test(
      lower
    )
  ) {
    candidate = "Bills & Utilities";
  } else if (
    /grabcar|angkas|joyride|beep|lrt|mrt|fuel|petron|shell|caltex|parking|toll/.test(
      lower
    )
  ) {
    candidate = "Transportation";
  } else if (/netflix|spotify|steam|cinema|disney|apple|google play/.test(lower)) {
    candidate = "Entertainment";
  } else if (/payroll|salary/.test(lower)) {
    candidate = "Salary";
  }

  if (!candidate) return "";
  if (availableCategories.length === 0) return candidate;

  const exact = availableCategories.find(
    (c) => c.toLowerCase() === candidate.toLowerCase()
  );
  if (exact) return exact;

  // Also check "Load & Bills" vs "Bills & Utilities"
  if (candidate === "Bills & Utilities") {
    const billsAlt = availableCategories.find((c) => /bill|load/i.test(c));
    if (billsAlt) return billsAlt;
  }

  return "";
}

function inferPaymentMethodFromText(
  text: string,
  availablePaymentMethods: string[] = []
): string {
  const lower = text.toLowerCase();
  let candidate = "";

  if (/gcash|g-cash/.test(lower)) {
    candidate = "GCash";
  } else if (/maya|paymaya/.test(lower)) {
    candidate = "Maya";
  } else if (/debit|visa|mastercard|card/.test(lower)) {
    candidate = "Debit Card";
  } else if (/bank transfer|instapay|pesonet|bdo|bpi|landbank|unionbank/.test(lower)) {
    candidate = "Bank Transfer";
  } else if (/cash\s+tendered|cash/.test(lower)) {
    candidate = "Cash";
  }

  if (!candidate) return "";
  if (availablePaymentMethods.length === 0) return candidate;

  const matched = availablePaymentMethods.find(
    (pm) => pm.toLowerCase() === candidate.toLowerCase()
  );
  return matched ?? "";
}

function extractDateFromText(text: string): string {
  return normalizeDateToken(text);
}

/**
 * Pure deterministic parser that extracts a single receipt/screenshot transaction
 * from local OCR text (zero AI calls).
 */
export function parseReceiptOcrText(
  ocrText: string,
  options: LocalParseOptions = {}
): ParsedStatementRow {
  const lines = ocrText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 1. Extract merchant / title (first non-metadata line with letters)
  let title = "";
  for (const line of lines.slice(0, 6)) {
    if (
      /^(receipt|official receipt|sales invoice|transaction|gcash|maya|date|time|tin|vat|tel)/i.test(
        line
      )
    ) {
      continue;
    }
    if (/[A-Za-z]{3,}/.test(line)) {
      title = line.replace(/[^A-Za-z0-9\s&.,'-]/g, "").trim().slice(0, 50);
      if (title) break;
    }
  }

  // 2. Extract total amount (prefer lines matching TOTAL DUE / GRAND TOTAL / AMOUNT PAID / TOTAL)
  let amount = 0;
  const totalLinePatterns = [
    /(?:total\s+due|grand\s+total|amount\s+due|total\s+amount|amount\s+paid|total)\s*[:₱P$]*\s*(?:PHP\s*)?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})|[0-9]+\.[0-9]{2})/i,
    /(?:₱|PHP)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})|[0-9]+\.[0-9]{2})/i,
  ];

  for (const pattern of totalLinePatterns) {
    for (const line of lines) {
      if (/subtotal|sub-total|change|tendered|vat|tax|discount/i.test(line)) {
        continue;
      }
      const m = line.match(pattern);
      if (m && m[1]) {
        const val = parseFloat(m[1].replace(/,/g, ""));
        if (Number.isFinite(val) && val > 0) {
          amount = Math.round(val * 100) / 100;
          break;
        }
      }
    }
    if (amount > 0) break;
  }

  // Fallback: largest decimal number not on a CASH/TENDERED/CHANGE line
  if (amount <= 0) {
    let maxFound = 0;
    for (const line of lines) {
      if (/tendered|change|cash|tin|ref|no\./i.test(line)) continue;
      const matches = line.match(/\b[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}\b/g);
      if (matches) {
        for (const token of matches) {
          const val = parseFloat(token.replace(/,/g, ""));
          if (Number.isFinite(val) && val > maxFound && val < 1000000) {
            maxFound = val;
          }
        }
      }
    }
    amount = Math.round(maxFound * 100) / 100;
  }

  // 3. Date
  const date = extractDateFromText(ocrText);

  // 4. Category & Payment Method
  const category = inferCategoryFromText(
    `${title} ${ocrText}`,
    options.availableCategories
  );
  const paymentMethod =
    inferPaymentMethodFromText(ocrText, options.availablePaymentMethods) ||
    options.defaultPaymentMethod ||
    "";

  const type: "income" | "expense" =
    /received\s+from|money\s+received|credited/i.test(ocrText)
      ? "income"
      : "expense";

  const uncertainFields: UncertainCsvField[] = [];
  if (!title) uncertainFields.push("title");
  if (amount <= 0) uncertainFields.push("amount");
  if (!date) uncertainFields.push("date");
  if (!category) uncertainFields.push("category");
  if (!paymentMethod) uncertainFields.push("paymentMethod");

  return {
    type,
    title,
    amount,
    date,
    category,
    paymentMethod,
    uncertainFields,
  };
}

function cleanStatementDescription(rawDesc: string): {
  title: string;
  isExplicitIncome: boolean;
  isExplicitExpense: boolean;
} {
  const desc = rawDesc.replace(/\s+/g, " ").trim();

  const paymentToMatch = desc.match(
    /^Payment\s+to\s+([^,]+)(?:,\s*Merchant\s+Transaction\s+Number:.*)?$/i
  );
  if (paymentToMatch) {
    return {
      title: paymentToMatch[1].trim().slice(0, 50),
      isExplicitIncome: false,
      isExplicitExpense: true,
    };
  }

  if (/^Buy\s+Load\s+Transaction/i.test(desc)) {
    return {
      title: "Buy Load",
      isExplicitIncome: false,
      isExplicitExpense: true,
    };
  }

  const receivedMatch = desc.match(
    /^Received\s+GCash\s+from\s+(.+?)(?:\s+with\s+account\s+ending\s+in\s+.*)?$/i
  );
  if (receivedMatch) {
    return {
      title: `Received from ${receivedMatch[1].trim()}`.slice(0, 50),
      isExplicitIncome: true,
      isExplicitExpense: false,
    };
  }

  const sentMatch = desc.match(
    /^Sent\s+GCash\s+to\s+(.+?)(?:\s+with\s+account\s+ending\s+in\s+.*)?$/i
  );
  if (sentMatch) {
    return {
      title: `Transfer to ${sentMatch[1].trim()}`.slice(0, 50),
      isExplicitIncome: false,
      isExplicitExpense: true,
    };
  }

  if (/^Transfer\s+from\s+\d+\s+to\s+\d+/i.test(desc)) {
    return {
      title: "GCash Transfer",
      isExplicitIncome: false,
      isExplicitExpense: false,
    };
  }

  return {
    title: desc.slice(0, 50),
    isExplicitIncome: /^(received|credit|deposit|payroll|refund)/i.test(desc),
    isExplicitExpense: /^(payment|sent|purchase|debit|withdrawal|fee)/i.test(desc),
  };
}

/**
 * Pure deterministic parser that converts extracted PDF/OCR statement lines
 * (such as GCash Transaction History PDF pages or bank statement text) into
 * structured transaction rows without any AI call.
 */
export function parseStatementLinesWithMeta(
  rawLines: string[],
  options: LocalParseOptions = {}
): StatementParseDetailedResult {
  // Merge multi-line descriptions where a line starts with YYYY-MM-DD HH:MM AM/PM
  // and wraps across 1-2 lines before the Reference No. + Debit/Credit + Balance
  const normalizedLines: string[] = [];
  const normalizedSourceLineIndices: number[][] = [];
  const rawLineInfos: RawStatementLineInfo[] = [];
  let runningBalance: number | null = null;

  rawLines.forEach((raw, idx) => {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) return;

    const infoIndex = rawLineInfos.length;
    const isHeader =
      /^STARTING\s+BALANCE\s+/i.test(line) ||
      /^(GCash Transaction History|Date and Time|ENDING BALANCE|Total Debit|Total Credit|\d{4}-\d{2}-\d{2}\s+to\s+\d{4}-\d{2}-\d{2})/i.test(
        line
      );

    rawLineInfos.push({
      lineNumber: idx + 1,
      text: line,
      status: isHeader ? "header" : "unmatched",
    });

    const startBalMatch = line.match(
      /^STARTING\s+BALANCE\s+([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})$/i
    );
    if (startBalMatch) {
      runningBalance = parseFloat(startBalMatch[1].replace(/,/g, ""));
      return;
    }

    if (isHeader) {
      return;
    }

    if (/^\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2}\s*(?:AM|PM))?/i.test(line)) {
      normalizedLines.push(line);
      normalizedSourceLineIndices.push([infoIndex]);
    } else if (normalizedLines.length > 0) {
      normalizedLines[normalizedLines.length - 1] += ` ${line}`;
      normalizedSourceLineIndices[normalizedSourceLineIndices.length - 1].push(
        infoIndex
      );
    } else {
      normalizedLines.push(line);
      normalizedSourceLineIndices.push([infoIndex]);
    }
  });

  const results: ParsedStatementRow[] = [];

  // Pattern for GCash/statement row:
  // <YYYY-MM-DD> [HH:MM AM/PM] <Description> <RefNo (9-16 digits)> <Amount> [<Balance>]
  const rowRegex =
    /^(\d{4}-\d{2}-\d{2})(?:\s+\d{1,2}:\d{2}\s*(?:AM|PM))?\s+(.+?)\s+(\d{8,16})\s+([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})(?:\s+([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2}))?$/i;

  // Simpler fallback row pattern without reference number:
  // <YYYY-MM-DD> <Description> <Amount>
  const simpleRowRegex =
    /^(\d{4}-\d{2}-\d{2})(?:\s+\d{1,2}:\d{2}\s*(?:AM|PM))?\s+(.+?)\s+(-?[0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|-?[0-9]+\.[0-9]{2})$/i;

  for (let nIdx = 0; nIdx < normalizedLines.length; nIdx++) {
    const line = normalizedLines[nIdx];
    const sourceInfoIndices = normalizedSourceLineIndices[nIdx] ?? [];
    const match = line.match(rowRegex);
    if (match) {
      const date = match[1];
      const rawDesc = match[2].trim();
      const refNo = match[3].trim();
      const amount = parseFloat(match[4].replace(/,/g, ""));
      const newBalance =
        match[5] !== undefined
          ? parseFloat(match[5].replace(/,/g, ""))
          : null;

      const { title, isExplicitIncome, isExplicitExpense } =
        cleanStatementDescription(rawDesc);

      let type: "income" | "expense" = "expense";
      if (isExplicitIncome) {
        type = "income";
      } else if (isExplicitExpense) {
        type = "expense";
      } else if (
        runningBalance !== null &&
        newBalance !== null &&
        newBalance > 0
      ) {
        const diff = newBalance - runningBalance;
        if (Math.abs(diff - amount) < 0.05) {
          type = "income";
        } else if (Math.abs(diff + amount) < 0.05) {
          type = "expense";
        }
      }

      if (newBalance !== null && newBalance > 0) {
        runningBalance = newBalance;
      }

      const category = inferCategoryFromText(
        `${title} ${rawDesc}`,
        options.availableCategories
      );
      const paymentMethod = options.defaultPaymentMethod ?? "GCash";
      const note = `Ref: ${refNo}`;

      const uncertainFields: UncertainCsvField[] = [];
      if (!title) uncertainFields.push("title");
      if (amount <= 0) uncertainFields.push("amount");
      if (!date) uncertainFields.push("date");
      if (!category) uncertainFields.push("category");
      if (!paymentMethod) uncertainFields.push("paymentMethod");

      const rowIndex = results.length;
      results.push({
        type,
        title,
        amount: Math.round(amount * 100) / 100,
        date,
        category,
        paymentMethod,
        note,
        uncertainFields,
      });
      for (const infoIdx of sourceInfoIndices) {
        if (rawLineInfos[infoIdx]) {
          rawLineInfos[infoIdx].status = "matched";
          rawLineInfos[infoIdx].matchedRowIndex = rowIndex;
        }
      }
      continue;
    }

    const simpleMatch = line.match(simpleRowRegex);
    if (simpleMatch) {
      const date = simpleMatch[1];
      const rawDesc = simpleMatch[2].trim();
      const signedAmt = parseFloat(simpleMatch[3].replace(/,/g, ""));
      const amount = Math.round(Math.abs(signedAmt) * 100) / 100;
      const { title, isExplicitIncome } = cleanStatementDescription(rawDesc);
      const type: "income" | "expense" =
        signedAmt < 0 ? "expense" : isExplicitIncome ? "income" : "expense";
      const category = inferCategoryFromText(
        `${title} ${rawDesc}`,
        options.availableCategories
      );
      const paymentMethod = options.defaultPaymentMethod ?? "";

      const uncertainFields: UncertainCsvField[] = [];
      if (!title) uncertainFields.push("title");
      if (amount <= 0) uncertainFields.push("amount");
      if (!date) uncertainFields.push("date");
      if (!category) uncertainFields.push("category");
      if (!paymentMethod) uncertainFields.push("paymentMethod");

      const rowIndex = results.length;
      results.push({
        type,
        title,
        amount,
        date,
        category,
        paymentMethod,
        uncertainFields,
      });
      for (const infoIdx of sourceInfoIndices) {
        if (rawLineInfos[infoIdx]) {
          rawLineInfos[infoIdx].status = "matched";
          rawLineInfos[infoIdx].matchedRowIndex = rowIndex;
        }
      }
    }
  }

  const summary = extractStatementBalanceSummary(rawLines, results);

  return {
    rows: results,
    rawLines: rawLineInfos,
    normalizedLines,
    startingBalance: summary.startingBalance,
    endingBalance: summary.endingBalance,
  };
}

export function parseStatementLines(
  rawLines: string[],
  options: LocalParseOptions = {}
): ParsedStatementRow[] {
  return parseStatementLinesWithMeta(rawLines, options).rows;
}

export interface PdfExtractionOptions extends LocalParseOptions {
  yTolerance?: number;
  onPageProgress?: (current: number, total: number) => void;
  onRawLinesExtracted?: (rawLines: RawStatementLineInfo[]) => void;
  extractPageLines?: (
    file: File,
    onProgress?: (current: number, total: number) => void,
    yTolerance?: number,
    geometryOut?: PdfLineGeometry[][]
  ) => Promise<string[][]>;
}

async function defaultPdfJsExtractPageLines(
  file: File,
  onProgress?: (current: number, total: number) => void,
  yTolerance = 4.5,
  geometryOut?: PdfLineGeometry[][]
): Promise<string[][]> {
  const pdfjs = await import("pdfjs-dist");
  // Run in-thread in browser without external CDN worker fetch if workerSrc not configured
  if (typeof window !== "undefined" && pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
  });
  const pdfDoc = await loadingTask.promise;
  const pagesLines: string[][] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    onProgress?.(pageNum, pdfDoc.numPages);
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group items by Y coordinate (within yTolerance pt) and sort by X coordinate
    const lineBuckets: Array<{
      y: number;
      items: Array<{ x: number; str: string; width: number; height: number }>;
    }> = [];

    for (const rawItem of textContent.items) {
      if (!("str" in rawItem)) continue;
      const str = rawItem.str.trim();
      if (!str) continue;
      const transform = rawItem.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;

      // Group items by Y coordinate (within yTolerance pt tolerance to capture slightly offset table cells) and sort by X coordinate
      let bucket = lineBuckets.find((b) => Math.abs(b.y - y) <= yTolerance);
      if (!bucket) {
        bucket = { y, items: [] };
        lineBuckets.push(bucket);
      }
      bucket.items.push({
        x,
        str,
        width: typeof rawItem.width === "number" ? rawItem.width : 0,
        height: typeof rawItem.height === "number" ? rawItem.height : 0,
      });
    }

    // PDF Y coordinates run bottom-to-top
    lineBuckets.sort((a, b) => b.y - a.y);

    const lines = lineBuckets.map((b) =>
      b.items
        .sort((a, c) => a.x - c.x)
        .map((i) => i.str)
        .join(" ")
    );
    pagesLines.push(lines);

    if (geometryOut) {
      geometryOut.push(
        lineBuckets.map((b) => {
          const items = b.items.map((i) => ({
            text: i.str.replace(/\s+/g, " "),
            x: i.x,
            width: i.width,
          }));
          const minX = Math.min(...items.map((i) => i.x));
          const maxX = Math.max(...items.map((i) => i.x + i.width));
          return {
            page: pageNum,
            x: minX,
            y: b.y,
            width: Math.max(0, maxX - minX),
            height: Math.max(8, ...b.items.map((i) => i.height)),
            items,
          };
        })
      );
    }
  }

  return pagesLines;
}

/**
 * Extracts all statement rows from a PDF file 100% locally on the client via pdfjs-dist.
 */
export async function extractPdfStatementRows(
  file: File,
  options: PdfExtractionOptions = {}
): Promise<ParsedStatementRow[]> {
  const extractor = options.extractPageLines ?? defaultPdfJsExtractPageLines;
  const geometryPages: PdfLineGeometry[][] = [];
  const pagesLines = await extractor(
    file,
    options.onPageProgress,
    options.yTolerance ?? 4.5,
    geometryPages
  );
  const allLines = pagesLines.flat();
  const allGeometry = geometryPages.flat();
  const detailed = parseStatementLinesWithMeta(allLines, options);
  if (allGeometry.length === allLines.length) {
    detailed.rawLines.forEach((l) => {
      l.geometry = allGeometry[l.lineNumber - 1];
    });
  }
  options.onRawLinesExtracted?.(detailed.rawLines);
  return detailed.rows;
}

/**
 * Runs 100% client-side OCR via Tesseract.js on a receipt or screenshot File.
 */
export async function recognizeImageTextLocally(file: File): Promise<string> {
  const Tesseract = await import("tesseract.js");
  const recognizeFn = Tesseract.recognize ?? Tesseract.default?.recognize;
  if (!recognizeFn) {
    throw new Error("Local OCR unavailable");
  }
  const result = await recognizeFn(file, "eng");
  return result?.data?.text ?? "";
}
