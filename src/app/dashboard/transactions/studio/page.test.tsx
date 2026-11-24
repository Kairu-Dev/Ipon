import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import StatementStudioPage from "./page";
import { useImportStudioStore } from "@/store/import-studio-store";
import { useUIStore } from "@/store/ui-store";
import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  usePathname: () => "/dashboard/transactions/studio",
}));

vi.mock("@/lib/import/pdf-preview", () => ({
  loadPdfDocument: vi.fn(async () => ({
    destroy: vi.fn(),
    doc: {
      numPages: 1,
      getPage: async () => ({
        view: [0, 0, 600, 800],
        getViewport: ({ scale }: { scale: number }) => ({
          width: 600 * scale,
          height: 800 * scale,
        }),
        render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      }),
    },
  })),
}));

const SOURCE_ID = "pdf-0-statement.pdf";

function line(
  lineNumber: number,
  text: string,
  y: number,
  status: RawStatementLineInfo["status"],
  matchedRowIndex?: number
): RawStatementLineInfo {
  return {
    lineNumber,
    text,
    status,
    matchedRowIndex,
    sourceId: SOURCE_ID,
    geometry: {
      page: 1,
      x: 40,
      y,
      width: 500,
      height: 10,
      items: text.split(" ").map((word, i) => ({
        text: word,
        x: 40 + i * 70,
        width: 60,
      })),
    },
  };
}

const rawLines: RawStatementLineInfo[] = [
  line(1, "2026-11-01 Payment to Foodpanda 245.50", 700, "matched", 0),
  line(2, "Nov 05, 2026 Monthly Salary Credit 12000.00", 680, "unmatched"),
  line(3, "Nov 06, 2026 Quarterly Bonus Credit 5000.00", 660, "unmatched"),
];

describe("Statement Rule Studio page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useImportStudioStore.getState().clearAll();
    useUIStore.getState().clearStore();
    useImportStudioStore.getState().setSession({
      rows: [
        {
          type: "expense",
          title: "Foodpanda",
          amount: 245.5,
          date: "2026-11-01",
          category: "Food & Dining",
          paymentMethod: "GCash",
          uncertainFields: [],
        },
      ],
      rawLines,
      files: {
        [SOURCE_ID]: new File(["%PDF-1.4"], "statement.pdf", {
          type: "application/pdf",
        }),
      },
      categories: [{ value: "Salary", label: "Salary" }],
      defaultPaymentMethod: "GCash",
    });
  });

  afterEach(() => cleanup());

  it("shows an empty state when no import is in progress", () => {
    useImportStudioStore.getState().clearAll();
    render(<StatementStudioPage />);
    expect(screen.getByText("No import in progress")).toBeInTheDocument();
  });

  it("renders the PDF page with live overlays: imported, selected, and rule-matching lines", async () => {
    render(<StatementStudioPage />);

    await waitFor(() => {
      expect(screen.getByTestId("studio-line-1")).toBeInTheDocument();
    });

    expect(screen.getByTestId("studio-line-1")).toHaveAttribute("data-state", "imported");
    // First missed line is pre-selected, and its word blocks are overlaid on the page
    expect(screen.getByTestId("studio-line-2")).toHaveAttribute("data-state", "selected");
    expect(screen.getAllByTestId(/^studio-token-2-/).length).toBeGreaterThan(0);
    // The other similar line is highlighted as a live rule match
    expect(screen.getByTestId("studio-line-3")).toHaveAttribute("data-state", "rule-match");
  });

  it("captures all matching lines, turns them green, and returns them to the review sheet on Done", async () => {
    render(<StatementStudioPage />);
    await waitFor(() => screen.getByTestId("studio-line-1"));

    fireEvent.click(screen.getByRole("button", { name: /Capture 2 Row\(s\)/i }));

    await waitFor(() => {
      expect(screen.getByTestId("studio-line-2")).toHaveAttribute("data-state", "imported");
    });
    expect(screen.getByTestId("studio-line-3")).toHaveAttribute("data-state", "imported");
    expect(screen.getByRole("status")).toHaveTextContent(/Captured 2 row/i);

    fireEvent.click(screen.getByRole("button", { name: /Done, back to review/i }));

    const result = useImportStudioStore.getState().result;
    expect(result?.rows).toHaveLength(3);
    expect(result?.rawLines.find((l) => l.lineNumber === 2)?.matchedRowIndex).toBe(1);
    expect(result?.rawLines.find((l) => l.lineNumber === 3)?.matchedRowIndex).toBe(2);
    expect(useUIStore.getState().isAddTransactionModalOpen).toBe(true);
    expect(mockPush).toHaveBeenCalledWith("/dashboard/transactions");
  });

  it("lets a user click another line on the document to start a different rule", async () => {
    render(<StatementStudioPage />);
    await waitFor(() => screen.getByTestId("studio-line-1"));

    fireEvent.click(screen.getByTestId("studio-line-3"));
    expect(screen.getByTestId("studio-line-3")).toHaveAttribute("data-state", "selected");
  });
});
