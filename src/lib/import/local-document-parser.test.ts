import { describe, it, expect } from "vitest";
import {
  parseReceiptOcrText,
  parseStatementLines,
  extractPdfStatementRows,
  extractStatementBalanceSummary,
} from "./local-document-parser";

const SAMPLE_RECEIPT_OCR = `
JOLLIBEE FOODS CORP
Katipunan Ave, Quezon City
VAT Reg TIN: 000-111-222-000
Date: 2026-11-20 12:34 PM

1 C1 Chickenjoy Solo      99.00
1 Jolly Spaghetti         65.00
1 Peach Mango Pie         48.00
-------------------------------
SUBTOTAL                 212.00
VAT (12%)                 25.44
TOTAL DUE            PHP 237.44
CASH TENDERED            300.00
CHANGE                    62.56
`;

const SAMPLE_GCASH_PDF_TEXT_LINES = [
  "GCash Transaction History",
  "2026-09-23 to 2026-11-21",
  "Date and Time Description Reference No. Debit Credit Balance",
  "STARTING BALANCE 323.17",
  "2026-09-23 12:19 PM Payment to Bancnet P2M Send 0000100000001 245.72 77.45",
  "2026-09-26 11:15 AM Received GCash from SampleBank with account ending in 0000 and invno:20260926SAMPLE 6045000000002 750.00 827.45",
  "2026-09-27 09:07 AM Buy Load Transaction for 09000000000 6000000000003 101.00 726.45",
  "2026-09-29 12:45 PM Payment to Foodpanda, Merchant Transaction Number: xxxx-0000-yyyy 0000100000004 343.63 382.82",
  "2026-10-03 06:41 PM Payment to Lazada 0000100000005 374.70 8.12",
  "ENDING BALANCE 8.12",
  "Total Debit 1065.05",
  "Total Credit 750.00",
];

describe("src/lib/import/local-document-parser (100% local, zero AI)", () => {
  it("parses merchant, total amount, date, category, and payment method from local receipt OCR text", () => {
    const parsed = parseReceiptOcrText(SAMPLE_RECEIPT_OCR, {
      availableCategories: ["Food & Dining", "Shopping", "Transportation"],
      availablePaymentMethods: ["Cash", "GCash", "Debit Card"],
    });

    expect(parsed.title).toBe("JOLLIBEE FOODS CORP");
    expect(parsed.amount).toBe(237.44);
    expect(parsed.date).toBe("2026-11-20");
    expect(parsed.category).toBe("Food & Dining");
    expect(parsed.paymentMethod).toBe("Cash");
    expect(parsed.type).toBe("expense");
  });

  it("parses GCash PDF text lines and classifies Debit vs Credit using running balance and description rules", () => {
    const rows = parseStatementLines(SAMPLE_GCASH_PDF_TEXT_LINES, {
      availableCategories: [
        "Food & Dining",
        "Shopping",
        "Bills & Utilities",
        "Allowance",
        "Others",
      ],
      defaultPaymentMethod: "GCash",
    });

    expect(rows).toHaveLength(5);

    // 323.17 -> 77.45 (-245.72) => expense
    expect(rows[0]).toMatchObject({
      date: "2026-09-23",
      title: "Bancnet P2M Send",
      amount: 245.72,
      type: "expense",
      paymentMethod: "GCash",
      note: "Ref: 0000100000001",
    });

    // 77.45 -> 827.45 (+750.00) => income
    expect(rows[1]).toMatchObject({
      date: "2026-09-26",
      title: "Received from SampleBank",
      amount: 750.0,
      type: "income",
      paymentMethod: "GCash",
      note: "Ref: 6045000000002",
    });

    // 827.45 -> 726.45 (-101.00) => expense
    expect(rows[2]).toMatchObject({
      date: "2026-09-27",
      title: "Buy Load",
      amount: 101.0,
      type: "expense",
      category: "Bills & Utilities",
    });

    // Foodpanda
    expect(rows[3]).toMatchObject({
      date: "2026-09-29",
      title: "Foodpanda",
      amount: 343.63,
      type: "expense",
      category: "Food & Dining",
    });

    // Lazada
    expect(rows[4]).toMatchObject({
      date: "2026-10-03",
      title: "Lazada",
      amount: 374.7,
      type: "expense",
      category: "Shopping",
    });
  });

  it("extracts PDF statement rows via an injectable local PDF text extractor without network or AI calls", async () => {
    const fakePdfFile = new File(["%PDF-1.4"], "statement.pdf", {
      type: "application/pdf",
    });

    const rows = await extractPdfStatementRows(fakePdfFile, {
      defaultPaymentMethod: "GCash",
      availableCategories: ["Food & Dining", "Shopping"],
      extractPageLines: async () => [SAMPLE_GCASH_PDF_TEXT_LINES],
    });

    expect(rows).toHaveLength(5);
    expect(rows[3].title).toBe("Foodpanda");
  });

  it("attaches per-line PDF geometry to raw lines so the studio can overlay them on the page", async () => {
    const fakePdfFile = new File(["%PDF-1.4"], "statement.pdf", {
      type: "application/pdf",
    });
    const lines = [
      "GCash Transaction History",
      "2026-09-23 12:19 PM Payment to Lazada 0000100000005 374.70 8.12",
    ];
    let captured: Array<{ lineNumber: number; geometry?: { page: number } }> = [];

    await extractPdfStatementRows(fakePdfFile, {
      defaultPaymentMethod: "GCash",
      extractPageLines: async (_file, _onProgress, _tol, geometryOut) => {
        geometryOut?.push(
          lines.map((text, i) => ({
            page: 1,
            x: 40,
            y: 700 - i * 14,
            width: 400,
            height: 10,
            items: [{ text, x: 40, width: 400 }],
          }))
        );
        return [lines];
      },
      onRawLinesExtracted: (raw) => {
        captured = raw;
      },
    });

    expect(captured).toHaveLength(2);
    expect(captured[0].geometry?.page).toBe(1);
    expect(captured[1].geometry).toMatchObject({ y: 686, page: 1 });
  });

  it("correctly identifies incoming ₱20,000 salary bank transfers as income", () => {
    const lines = [
      "2026-11-02 11:49 AM Received GCash from Union Bank with account ending in 0673 and invno:20261102UBPH 1234567890 20000.00 27223.71",
    ];
    const rows = parseStatementLines(lines, {
      defaultPaymentMethod: "GCash",
      availableCategories: ["Salary", "Food & Dining"],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      date: "2026-11-02",
      type: "income",
      amount: 20000,
    });
    expect(rows[0].title).toContain("Received from Union Bank");
  });

  it("extracts STARTING BALANCE and ENDING BALANCE from statement lines for balance reconciliation", () => {
    const summary = extractStatementBalanceSummary(SAMPLE_GCASH_PDF_TEXT_LINES, [
      {
        type: "expense",
        title: "Bancnet P2M Send",
        amount: 245.72,
        date: "2026-09-23",
        category: "Others",
        paymentMethod: "GCash",
        uncertainFields: [],
      },
    ]);

    expect(summary).toEqual({
      startingBalance: 323.17,
      endingBalance: 8.12,
      earliestDate: "2026-09-23",
    });
  });
});
