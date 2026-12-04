import { describe, it, expect } from "vitest";
import {
  parseStatementCsv,
  detectColumnMapping,
  applyColumnMappingToRows,
} from "./parse-statement-csv";

const GCASH_SYNTHETIC_CSV = `GCash Transaction History
2026-09-23 to 2026-11-21
Date and Time,Description,Reference No.,Debit,Credit,Balance
,STARTING BALANCE,,,,323.17
2026-09-23 12:19 PM,Payment to Bancnet P2M Send,00001000001,245.72,,77.45
2026-09-26 11:15 AM,"Received GCash from SampleBank with account ending in 0000 and invno:20260926SAMPLE",60450000002,,750.00,827.45
2026-09-27 09:07 AM,Buy Load Transaction for 09000000000,60000000003,101.00,,726.45
2026-09-29 12:45 PM,"Payment to Foodpanda, Merchant Transaction Number: xxxx-0000-yyyy",00001000004,343.63,,382.82
2026-10-03 06:41 PM,Payment to Lazada,00001000005,374.70,,8.12
,ENDING BALANCE,,,,8.12
,Total Debit,,1065.05,,
,Total Credit,,,750.00,
`;

const BANK_SINGLE_AMOUNT_CSV = `Transaction Date,Merchant / Particulars,Amount,Remarks
11/15/2026,Jollibee Foods,-285.50,Lunch
11/16/2026,Payroll Credit,18500.00,Salary deposit
`;

describe("src/lib/import/parse-statement-csv", () => {
  it("auto-detects GCash CSV header row (skipping metadata and summary rows) and maps Debit/Credit into structured rows", () => {
    const parsed = parseStatementCsv(GCASH_SYNTHETIC_CSV);

    expect(parsed.headers).toEqual([
      "Date and Time",
      "Description",
      "Reference No.",
      "Debit",
      "Credit",
      "Balance",
    ]);

    const mapping = detectColumnMapping(parsed.headers);
    expect(mapping.dateCol).toBe("Date and Time");
    expect(mapping.titleCol).toBe("Description");
    expect(mapping.debitCol).toBe("Debit");
    expect(mapping.creditCol).toBe("Credit");
    expect(mapping.referenceCol).toBe("Reference No.");

    const rows = applyColumnMappingToRows(parsed.rows, mapping, {
      defaultPaymentMethod: "GCash",
    });

    // Should exclude STARTING BALANCE, ENDING BALANCE, Total Debit, Total Credit
    expect(rows).toHaveLength(5);

    expect(rows[0]).toMatchObject({
      date: "2026-09-23",
      title: "Bancnet P2M Send",
      amount: 245.72,
      type: "expense",
      paymentMethod: "GCash",
      note: "Ref: 00001000001",
    });

    expect(rows[1]).toMatchObject({
      date: "2026-09-26",
      title: "Received from SampleBank",
      amount: 750.0,
      type: "income",
      paymentMethod: "GCash",
    });

    expect(rows[2]).toMatchObject({
      date: "2026-09-27",
      title: "Buy Load",
      amount: 101.0,
      type: "expense",
      category: "Bills & Utilities",
    });

    expect(rows[3]).toMatchObject({
      date: "2026-09-29",
      title: "Foodpanda",
      amount: 343.63,
      type: "expense",
      category: "Food & Dining",
    });

    expect(rows[4]).toMatchObject({
      date: "2026-10-03",
      title: "Lazada",
      amount: 374.7,
      type: "expense",
      category: "Shopping",
    });
  });

  it("supports single signed Amount column with MM/DD/YYYY dates and custom column remapping", () => {
    const parsed = parseStatementCsv(BANK_SINGLE_AMOUNT_CSV);
    const mapping = detectColumnMapping(parsed.headers);

    expect(mapping.dateCol).toBe("Transaction Date");
    expect(mapping.titleCol).toBe("Merchant / Particulars");
    expect(mapping.amountCol).toBe("Amount");

    const rows = applyColumnMappingToRows(parsed.rows, mapping, {
      defaultPaymentMethod: "Bank Transfer",
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      date: "2026-11-15",
      title: "Jollibee Foods",
      amount: 285.5,
      type: "expense",
      paymentMethod: "Bank Transfer",
    });
    expect(rows[1]).toMatchObject({
      date: "2026-11-16",
      title: "Payroll Credit",
      amount: 18500,
      type: "income",
      paymentMethod: "Bank Transfer",
    });
  });
});
