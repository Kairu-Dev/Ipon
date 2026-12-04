import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { AddTransactionModal } from "./add-transaction-modal";
import { useUIStore } from "@/store/ui-store";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockAddTransaction = vi.fn().mockResolvedValue("tx_new");
const mockRecognizeImageTextLocally = vi.fn();
const mockExtractPdfStatementRows = vi.fn();
let mockDuplicateIndices: number[] = [];

vi.mock("@/lib/import/compress-image", async () => {
  const actual = await vi.importActual<typeof import("@/lib/import/compress-image")>(
    "@/lib/import/compress-image"
  );
  return {
    ...actual,
    compressImageForImport: vi.fn(async (file: File) => {
      if (!file.type.startsWith("image/")) {
        return { ok: false, reason: "unsupported_type" };
      }
      if (file.size > actual.MAX_RAW_IMAGE_BYTES) {
        return { ok: false, reason: "file_too_large" };
      }
      return {
        ok: true,
        mimeType: "image/webp",
        base64Data: "UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=",
        width: 800,
        height: 600,
      };
    }),
  };
});

vi.mock("@/lib/import/local-document-parser", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/import/local-document-parser")
  >("@/lib/import/local-document-parser");
  return {
    ...actual,
    recognizeImageTextLocally: (...args: unknown[]) =>
      mockRecognizeImageTextLocally(...args),
    extractPdfStatementRows: (...args: unknown[]) =>
      mockExtractPdfStatementRows(...args),
  };
});

vi.mock("convex/react", () => ({
  useQuery: (q: unknown) => {
    const name = getFunctionName(q as never);
    if (name === getFunctionName(api.importer.findDuplicates)) {
      return mockDuplicateIndices;
    }
    if (name === getFunctionName(api.exchangeRates.getLatestRates)) {
      return {
        ratesToPhp: { PHP: 1, USD: 58.5 },
        source: "open.er-api.com",
        rateDate: "2026-11-22",
      };
    }
    return [];
  },
  useMutation: (m: unknown) => {
    const name = getFunctionName(m as never);
    if (name === getFunctionName(api.transactions.addTransaction)) {
      return mockAddTransaction;
    }
    return vi.fn().mockResolvedValue(undefined);
  },
  useAction: () => vi.fn().mockResolvedValue(null),
}));

describe("Receipt Scan & Statement Import in AddTransactionModal (100% Local, Zero AI)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDuplicateIndices = [];
    useUIStore.getState().clearStore();
    useUIStore.setState({ isAddTransactionModalOpen: true });
  });

  afterEach(() => {
    cleanup();
  });

  it("pre-fills transaction form from a single receipt scan using local OCR without any AI call or auto-save", async () => {
    mockRecognizeImageTextLocally.mockResolvedValueOnce(`
      Jollibee Katipunan
      Date: 2026-11-20
      TOTAL DUE PHP 245.50
      Paid via GCash
    `);

    render(<AddTransactionModal />);

    const receiptInput = screen.getByTestId("receipt-camera-input") as HTMLInputElement;
    const file = new File(["receipt-bytes"], "receipt.jpg", { type: "image/jpeg" });
    fireEvent.change(receiptInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(mockRecognizeImageTextLocally).toHaveBeenCalledTimes(1);
    });

    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    expect(titleInput.value).toBe("Jollibee Katipunan");

    const phpInput = screen.getByLabelText("Amount in PHP") as HTMLInputElement;
    expect(phpInput.value).toBe("245.5");

    expect(
      screen.getByText(/Receipt fields pre-filled below/i)
    ).toBeInTheDocument();

    // Nothing auto-saved
    expect(mockAddTransaction).not.toHaveBeenCalled();
  });

  it("imports a GCash CSV statement into the staged review list with duplicates unchecked and saves only accepted rows", async () => {
    mockDuplicateIndices = [1];

    render(<AddTransactionModal />);

    const statementInput = screen.getByTestId("statement-file-input") as HTMLInputElement;
    const csvContent = `GCash Transaction History
Date and Time,Description,Reference No.,Debit,Credit,Balance
2026-09-29 12:45 PM,"Payment to Foodpanda, Merchant Transaction Number: xxxx",00001000004,343.63,,382.82
2026-10-03 06:41 PM,Payment to Lazada,00001000005,374.70,,8.12`;

    const csvFile = new File([csvContent], "gcash.csv", { type: "text/csv" });
    fireEvent.change(statementInput, { target: { files: [csvFile] } });

    await waitFor(() => {
      expect(screen.getByText("Review Imported Transactions")).toBeInTheDocument();
    });

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);
    expect(screen.getByText(/Possible duplicate/i)).toBeInTheDocument();

    const rowTitleInputs = screen.getAllByLabelText(/Row title/i) as HTMLInputElement[];
    fireEvent.change(rowTitleInputs[0], { target: { value: "Foodpanda Dinner" } });

    const importBtn = screen.getByRole("button", { name: /Import Selected \(1\)/i });
    fireEvent.click(importBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(1);
    });
    expect(mockAddTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Foodpanda Dinner",
        amount: 343.63,
        date: "2026-09-29",
        type: "expense",
      })
    );
  });

  it("handles unsupported file format, oversized file, and unreadable receipt with manual entry fallback", async () => {
    render(<AddTransactionModal />);

    const statementInput = screen.getByTestId("statement-file-input") as HTMLInputElement;

    // 1. Unsupported file type
    const badFile = new File(["exe"], "malware.exe", {
      type: "application/x-msdownload",
    });
    fireEvent.change(statementInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Unsupported file format/i)).toBeInTheDocument();
    });

    // 2. Oversized file (> 10MB)
    const hugePdf = new File(["x"], "huge.pdf", { type: "application/pdf" });
    Object.defineProperty(hugePdf, "size", { value: 12 * 1024 * 1024 });
    fireEvent.change(statementInput, { target: { files: [hugePdf] } });

    await waitFor(() => {
      expect(screen.getByText(/File is too large/i)).toBeInTheDocument();
    });

    // 3. Unreadable receipt -> shows message & manual entry form remains usable
    mockRecognizeImageTextLocally.mockResolvedValueOnce("");
    const receiptInput = screen.getByTestId("receipt-camera-input") as HTMLInputElement;
    const validImg = new File(["img"], "receipt.png", { type: "image/png" });
    fireEvent.change(receiptInput, { target: { files: [validImg] } });

    await waitFor(() => {
      expect(
        screen.getByText(/Could not read clear transaction details/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("allows inspecting raw statement lines, flagging an unrecorded line to induce a rule, saving a preset, and importing captured rows", async () => {
    mockExtractPdfStatementRows.mockImplementationOnce(
      async (_file: File, options?: { onRawLinesExtracted?: (lines: unknown[]) => void }) => {
        options?.onRawLinesExtracted?.([
          {
            lineNumber: 1,
            text: "GCash Transaction History",
            status: "header",
          },
          {
            lineNumber: 2,
            text: "2026-11-01 12:19 PM Payment to Foodpanda 0000100000001 245.50 1754.50",
            status: "matched",
            matchedRowIndex: 0,
          },
          {
            lineNumber: 3,
            text: "Nov 05, 2026 Monthly Salary Credit 12000.00",
            status: "unmatched",
          },
        ]);
        return [
          {
            type: "expense",
            title: "Foodpanda",
            amount: 245.5,
            date: "2026-11-01",
            category: "Food & Dining",
            paymentMethod: "GCash",
            uncertainFields: [],
          },
        ];
      }
    );

    render(<AddTransactionModal />);

    const statementInput = screen.getByTestId("statement-file-input") as HTMLInputElement;
    const pdfFile = new File(["%PDF-1.4"], "statement.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(statementInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByText("Review Imported Transactions")).toBeInTheDocument();
    });

    // Switch to Raw Lines Inspector tab
    const inspectTab = screen.getByRole("button", {
      name: /Inspect Raw Lines & Rules/i,
    });
    fireEvent.click(inspectTab);

    expect(screen.getByTestId("raw-line-inspector")).toBeInTheDocument();

    // Flag the unrecorded salary line (Line 3)
    const flagBtn = screen.getByRole("button", {
      name: /Flag as Transaction 3/i,
    });
    fireEvent.click(flagBtn);

    expect(screen.getByTestId("regex-sandbox-card")).toBeInTheDocument();

    // Save as a custom preset
    const savePresetBtn = screen.getByRole("button", {
      name: /Save as Preset/i,
    });
    fireEvent.click(savePresetBtn);

    const presetNameInput = screen.getByLabelText("New preset name");
    fireEvent.change(presetNameInput, { target: { value: "My Salary Format" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save Preset$/i }));

    const presetSelect = screen.getByLabelText("Statement Preset") as HTMLSelectElement;
    expect(
      Array.from(presetSelect.options).some((o) => o.text === "My Salary Format")
    ).toBe(true);

    // Apply the induced rule to capture the salary row
    const captureBtn = screen.getByRole("button", {
      name: /Capture 1 Row\(s\)/i,
    });
    fireEvent.click(captureBtn);

    // Now back on Review Rows tab with 2 rows
    const importBtn = screen.getByRole("button", {
      name: /Import Selected \(2\)/i,
    });
    fireEvent.click(importBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(2);
    });
    expect(mockAddTransaction).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        title: "Monthly Salary Credit",
        amount: 12000,
        date: "2026-11-05",
        type: "income",
      })
    );
  });

  it("assigns distinct matchedRowIndex values (#2, #3) when capturing multiple rows and supports preset reset and deletion", async () => {
    mockExtractPdfStatementRows.mockImplementationOnce(
      async (_file: File, options?: { onRawLinesExtracted?: (lines: unknown[]) => void }) => {
        options?.onRawLinesExtracted?.([
          {
            lineNumber: 1,
            text: "2026-11-01 12:19 PM Payment to Foodpanda 0000100000001 245.50 1754.50",
            status: "matched",
            matchedRowIndex: 0,
          },
          {
            lineNumber: 2,
            text: "Nov 05, 2026 Monthly Salary Credit 12000.00",
            status: "unmatched",
          },
          {
            lineNumber: 3,
            text: "Nov 06, 2026 GrabCar Ride 320.00",
            status: "unmatched",
          },
        ]);
        return [
          {
            type: "expense",
            title: "Foodpanda",
            amount: 245.5,
            date: "2026-11-01",
            category: "Food & Dining",
            paymentMethod: "GCash",
            uncertainFields: [],
          },
        ];
      }
    );

    render(<AddTransactionModal />);

    const statementInput = screen.getByTestId("statement-file-input") as HTMLInputElement;
    const pdfFile = new File(["%PDF-1.4"], "statement.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(statementInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByText("Review Imported Transactions")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Inspect Raw Lines & Rules/i })
    );

    // Flag Line 2 (also matches Line 3)
    fireEvent.click(
      screen.getByRole("button", { name: /Flag as Transaction 2/i })
    );

    // Save custom preset
    fireEvent.click(screen.getByRole("button", { name: /Save as Preset/i }));
    fireEvent.change(screen.getByLabelText("New preset name"), {
      target: { value: "Custom Dual Rule" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save Preset$/i }));

    // Capture both rows
    fireEvent.click(
      screen.getByRole("button", { name: /Capture 2 Row\(s\)/i })
    );

    // Re-open inspector and verify L2 -> Matched (#2) and L3 -> Matched (#3)
    fireEvent.click(
      screen.getByRole("button", { name: /Inspect Raw Lines & Rules/i })
    );
    expect(screen.getByText("Matched (#2)")).toBeInTheDocument();
    expect(screen.getByText("Matched (#3)")).toBeInTheDocument();

    // Switching back to Default Auto-Detect resets captured rows back to initial 1 row
    const presetSelect = screen.getByLabelText("Statement Preset") as HTMLSelectElement;
    fireEvent.change(presetSelect, { target: { value: "preset-default" } });
    expect(
      screen.getByRole("button", { name: /Review Rows \(1\)/i })
    ).toBeInTheDocument();

    // Select custom preset again and delete it via the UI delete button
    const customOpt = Array.from(presetSelect.options).find(
      (o) => o.text === "Custom Dual Rule"
    );
    expect(customOpt).toBeDefined();
    fireEvent.change(presetSelect, { target: { value: customOpt!.value } });

    const deletePresetBtn = screen.getByRole("button", {
      name: /Delete preset/i,
    });
    fireEvent.click(deletePresetBtn);

    expect(
      Array.from(presetSelect.options).some((o) => o.text === "Custom Dual Rule")
    ).toBe(false);
  });

  it("detects STARTING BALANCE and ENDING BALANCE on an imported statement and lets the user toggle 'Include Starting Balance' to prevent balance drift", async () => {
    mockExtractPdfStatementRows.mockImplementationOnce(
      async (_file: File, options?: { onRawLinesExtracted?: (lines: unknown[]) => void }) => {
        options?.onRawLinesExtracted?.([
          {
            lineNumber: 1,
            text: "STARTING BALANCE 20000.00",
            status: "header",
          },
          {
            lineNumber: 2,
            text: "2026-11-05 12:19 PM Payment to Jollibee 0000100000001 300.00 19700.00",
            status: "matched",
            matchedRowIndex: 0,
          },
          {
            lineNumber: 3,
            text: "ENDING BALANCE 19700.00",
            status: "header",
          },
        ]);
        return [
          {
            type: "expense",
            title: "Jollibee",
            amount: 300,
            date: "2026-11-05",
            category: "Food & Dining",
            paymentMethod: "GCash",
            uncertainFields: [],
          },
        ];
      }
    );

    render(<AddTransactionModal />);

    const statementInput = screen.getByTestId("statement-file-input") as HTMLInputElement;
    const pdfFile = new File(["%PDF-1.4"], "gcash.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(statementInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByTestId("statement-reconcile-banner")).toBeInTheDocument();
    });

    const banner = screen.getByTestId("statement-reconcile-banner");
    expect(banner).toHaveTextContent("₱20,000.00");
    expect(banner).toHaveTextContent("₱19,700.00");

    // Toggle "Include Starting Balance" checkbox
    const includeCheckbox = screen.getByLabelText("Include Starting Balance");
    fireEvent.click(includeCheckbox);

    // Selected count increases from 1 to 2 (carry-over income row + Jollibee expense row)
    const importBtn = screen.getByRole("button", {
      name: /Import Selected \(2\)/i,
    });
    fireEvent.click(importBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(2);
    });
    expect(mockAddTransaction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: "income",
        title: "Starting Balance (Statement Carry-Over)",
        amount: 20000,
        date: "2026-11-05",
      })
    );
  });
});
