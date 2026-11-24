import "@testing-library/jest-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { RawLineInspector } from "./raw-line-inspector";
import { RawStatementLineInfo } from "@/lib/import/local-document-parser";

describe("RawLineInspector & RegexSandboxCard", () => {
  afterEach(() => {
    cleanup();
  });

  const sampleRawLines: RawStatementLineInfo[] = [
    {
      lineNumber: 1,
      text: "GCash Transaction History",
      status: "header",
    },
    {
      lineNumber: 2,
      text: "2026-11-01 10:00 AM Payment to Jollibee 9001122331 199.00 1801.00",
      status: "matched",
      matchedRowIndex: 0,
    },
    {
      lineNumber: 3,
      text: "Nov 05, 2026 Monthly Salary Credit 12000.00",
      status: "unmatched",
    },
  ];

  it("renders raw lines with color-coded statuses and >= 44px touch-friendly flag buttons", () => {
    const onApply = vi.fn();
    render(
      <RawLineInspector
        rawLines={sampleRawLines}
        onApplyCapturedRows={onApply}
      />
    );

    expect(screen.getByText("Skipped Header")).toBeInTheDocument();
    expect(screen.getByText(/Matched \(#1\)/i)).toBeInTheDocument();
    expect(screen.getByText("Unrecorded")).toBeInTheDocument();

    const flagBtn = screen.getByRole("button", {
      name: /Flag as Transaction 3/i,
    });
    expect(flagBtn.className).toContain("min-h-11");
    expect(flagBtn.className).toContain("min-w-11");
  });

  it("synthesizes a rule with token chips when an unrecorded line is flagged and captures the row", () => {
    const onApply = vi.fn();
    render(
      <RawLineInspector
        rawLines={sampleRawLines}
        onApplyCapturedRows={onApply}
      />
    );

    const flagBtn = screen.getByRole("button", {
      name: /Flag as Transaction 3/i,
    });
    fireEvent.click(flagBtn);

    expect(screen.getByTestId("regex-sandbox-card")).toBeInTheDocument();
    expect(screen.getByTestId("token-chips-list")).toHaveTextContent("[Date]");
    expect(screen.getByTestId("token-chips-list")).toHaveTextContent("[Title]");
    expect(screen.getByTestId("token-chips-list")).toHaveTextContent("[Amount]");
    expect(screen.getByTestId("live-match-counter")).toHaveTextContent(
      /Matches 1 line\(s\) in this document/i
    );

    const applyBtn = screen.getByRole("button", { name: /Capture 1 Row\(s\)/i });
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalledTimes(1);
    const [capturedRows, matchedLineNumbers] = onApply.mock.calls[0];
    expect(capturedRows).toHaveLength(1);
    expect(capturedRows[0]).toMatchObject({
      date: "2026-11-05",
      title: "Monthly Salary Credit",
      amount: 12000,
      type: "income",
    });
    expect(matchedLineNumbers).toEqual([3]);
  });

  it("previews editable title, amount, and category fields in RegexSandboxCard before capturing", () => {
    const onApply = vi.fn();
    render(
      <RawLineInspector
        rawLines={sampleRawLines}
        categories={[
          { value: "Salary", label: "Salary" },
          { value: "Food & Dining", label: "Food & Dining" },
        ]}
        onApplyCapturedRows={onApply}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Flag as Transaction 3/i })
    );

    const previewTitle = screen.getByLabelText("Preview row title") as HTMLInputElement;
    const previewAmount = screen.getByLabelText("Preview row amount") as HTMLInputElement;
    const previewCategory = screen.getByLabelText("Preview row category") as HTMLSelectElement;

    expect(previewTitle.value).toBe("Monthly Salary Credit");
    expect(previewAmount.value).toBe("12000");

    fireEvent.change(previewTitle, { target: { value: "Edited Salary Credit" } });
    fireEvent.change(previewAmount, { target: { value: "12500" } });
    fireEvent.change(previewCategory, { target: { value: "Salary" } });

    fireEvent.click(screen.getByRole("button", { name: /Capture 1 Row\(s\)/i }));

    expect(onApply).toHaveBeenCalledTimes(1);
    const [capturedRows] = onApply.mock.calls[0];
    expect(capturedRows[0]).toMatchObject({
      title: "Edited Salary Credit",
      amount: 12500,
      category: "Salary",
    });
  });

  it("allows non-technical users to reassign a token block role (e.g. changing a word block to Ignore) without writing regex", () => {
    const onApply = vi.fn();
    render(
      <RawLineInspector
        rawLines={sampleRawLines}
        isFullStudio={true}
        onApplyCapturedRows={onApply}
      />
    );

    // In Full Studio mode, first unmatched line (Line 3) is auto-selected
    expect(screen.getByTestId("regex-sandbox-card")).toBeInTheDocument();

    // Change Token 2 role from Title to Ignore via the visual dropdown
    const token2Select = screen.getByLabelText("Token 2 role") as HTMLSelectElement;
    expect(token2Select.value).toBe("TEXT");
    fireEvent.change(token2Select, { target: { value: "IGNORE" } });
    expect(token2Select.value).toBe("IGNORE");
  });
});
