import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { AddTransactionModal } from "./add-transaction-modal";
import { useUIStore } from "@/store/ui-store";
import { api } from "@convex/_generated/api";
import { getFunctionName } from "convex/server";

const mockAddTransaction = vi.fn().mockResolvedValue("tx_new");
const mockExtractReceipt = vi.fn();
const mockExtractStatementPage = vi.fn();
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
  useAction: (a: unknown) => {
    const name = getFunctionName(a as never);
    if (name === getFunctionName(api.importer.extractReceipt)) {
      return mockExtractReceipt;
    }
    if (name === getFunctionName(api.importer.extractStatementPage)) {
      return mockExtractStatementPage;
    }
    return vi.fn().mockResolvedValue(null);
  },
}));

describe("Receipt Scan & Statement Import in AddTransactionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDuplicateIndices = [];
    useUIStore.getState().clearStore();
    useUIStore.setState({ isAddTransactionModalOpen: true });
  });

  afterEach(() => {
    cleanup();
  });

  it("pre-fills transaction form from a single receipt scan and highlights uncertain fields without auto-saving", async () => {
    mockExtractReceipt.mockResolvedValueOnce({
      ok: true,
      item: {
        type: "expense",
        title: "Jollibee Katipunan",
        amount: 245.5,
        date: "2026-11-20",
        category: "",
        paymentMethod: "GCash",
        note: "Chickenjoy Solo",
        uncertainFields: ["category"],
      },
    });

    render(<AddTransactionModal />);

    const receiptInput = screen.getByTestId("receipt-camera-input") as HTMLInputElement;
    const file = new File(["receipt-bytes"], "receipt.jpg", { type: "image/jpeg" });
    fireEvent.change(receiptInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(mockExtractReceipt).toHaveBeenCalledTimes(1);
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
    // Mark index 1 as duplicate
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

    // Row 0 is checked by default; Row 1 is flagged duplicate and unchecked
    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);
    expect(screen.getByText(/Possible duplicate/i)).toBeInTheDocument();

    // Edit row 0 title inline
    const rowTitleInputs = screen.getAllByLabelText(/Row title/i) as HTMLInputElement[];
    fireEvent.change(rowTitleInputs[0], { target: { value: "Foodpanda Dinner" } });

    // Click Import Selected (1)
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

  it("handles unsupported file format, oversized file, AI rate limit, and unreadable receipt with manual entry fallback", async () => {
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

    // 3. AI rate limit on receipt scan -> shows error & keeps manual form active
    mockExtractReceipt.mockResolvedValueOnce({
      ok: false,
      reason: "rate_limited",
    });
    const receiptInput = screen.getByTestId("receipt-camera-input") as HTMLInputElement;
    const validImg = new File(["img"], "receipt.png", { type: "image/png" });
    fireEvent.change(receiptInput, { target: { files: [validImg] } });

    await waitFor(() => {
      expect(
        screen.getByText(/AI extraction is temporarily rate-limited/i)
      ).toBeInTheDocument();
    });

    // 4. Unreadable receipt -> shows message & manual entry form remains usable
    mockExtractReceipt.mockResolvedValueOnce({
      ok: false,
      reason: "unreadable",
    });
    fireEvent.change(receiptInput, { target: { files: [validImg] } });

    await waitFor(() => {
      expect(
        screen.getByText(/Could not read clear transaction details/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });
});
