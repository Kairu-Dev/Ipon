import { describe, it, expect } from "vitest";
import {
  computeTokenSegments,
  pdfRectToCss,
  PdfLineGeometry,
} from "./pdf-geometry";
import { tokenizeStatementLine } from "./grammar-induction";

const geometry: PdfLineGeometry = {
  page: 1,
  x: 40,
  y: 700,
  width: 520,
  height: 10,
  items: [
    { text: "2026-11-05 08:22 AM", x: 40, width: 100 },
    { text: "Payment to Jollibee", x: 150, width: 190 },
    { text: "6046901710982", x: 360, width: 80 },
    { text: "300.00", x: 480, width: 40 },
    { text: "9386.18", x: 520, width: 40 },
  ],
};
const text = geometry.items.map((i) => i.text).join(" ");

describe("pdf-geometry", () => {
  it("maps tokens to the real horizontal span of their text items", () => {
    const tokens = tokenizeStatementLine(text);
    const segments = computeTokenSegments(text, tokens, geometry);

    const amount = segments.find((s) => s.token.raw === "300.00");
    expect(amount).toBeDefined();
    expect(amount!.x).toBeCloseTo(480, 5);
    expect(amount!.width).toBeCloseTo(40, 5);

    const ref = segments.find((s) => s.token.raw === "6046901710982");
    expect(ref!.x).toBeCloseTo(360, 5);
    expect(ref!.width).toBeCloseTo(80, 5);

    const date = segments.find((s) => s.token.type === "DATE");
    expect(date!.x).toBeCloseTo(40, 5);
  });

  it("converts PDF baseline coordinates into CSS pixels from the top-left of the page", () => {
    const rect = pdfRectToCss(
      { x: 40, y: 700, width: 100, height: 10 },
      { width: 600, height: 800, originX: 0, originY: 0 },
      2
    );
    // glyphTop = 700 + 9.2 = 709.2 -> top = (800 - 709.2) * 2 - 1
    expect(rect.top).toBeCloseTo((800 - 709.2) * 2 - 1, 5);
    expect(rect.left).toBeCloseTo(40 * 2 - 1, 5);
    expect(rect.width).toBeCloseTo(100 * 2 + 2, 5);
    expect(rect.height).toBeGreaterThan(20);
  });
});
