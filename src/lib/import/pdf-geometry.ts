import type { GrammarToken } from "./grammar-induction";

/** One text fragment inside a PDF line, in PDF user-space units. */
export interface PdfLineItemGeometry {
  /** Whitespace-normalized text, so item offsets match the normalized line text. */
  text: string;
  x: number;
  width: number;
}

/** Where a parsed statement line sits on its PDF page (PDF units, origin bottom-left). */
export interface PdfLineGeometry {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  items: PdfLineItemGeometry[];
}

export interface PdfPageBox {
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export interface CssRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TokenSegment {
  token: GrammarToken;
  index: number;
  /** Left edge in PDF units. */
  x: number;
  /** Width in PDF units. */
  width: number;
}

/** Converts a PDF-unit rectangle (baseline anchored) into CSS pixels over the rendered page. */
export function pdfRectToCss(
  rect: { x: number; y: number; width: number; height: number },
  box: PdfPageBox,
  scale: number
): CssRect {
  const h = rect.height > 0 ? rect.height : 10;
  const glyphTop = rect.y - box.originY + h * 0.92;
  return {
    left: (rect.x - box.originX) * scale - 1,
    top: (box.height - glyphTop) * scale - 1,
    width: rect.width * scale + 2,
    height: h * 1.2 * scale + 2,
  };
}

/**
 * Maps each token of a line to its horizontal span on the page by walking the
 * line's text items, so colored overlays land on the real words (not guessed by character count).
 */
export function computeTokenSegments(
  text: string,
  tokens: GrammarToken[],
  geometry: PdfLineGeometry
): TokenSegment[] {
  const ranges: Array<{ start: number; end: number; item: PdfLineItemGeometry }> = [];
  let pos = 0;
  for (const item of geometry.items) {
    ranges.push({ start: pos, end: pos + item.text.length, item });
    pos += item.text.length + 1;
  }

  const xAt = (c: number, isEnd: boolean): number => {
    for (const r of ranges) {
      const inside = isEnd ? c > r.start && c <= r.end : c >= r.start && c < r.end;
      if (inside) {
        const len = Math.max(1, r.end - r.start);
        return r.item.x + ((c - r.start) / len) * r.item.width;
      }
    }
    const last = ranges[ranges.length - 1];
    if (!last) return geometry.x;
    if (c >= last.end) return last.item.x + last.item.width;
    const next = ranges.find((r) => r.start >= c);
    return next ? next.item.x : geometry.x;
  };

  const segments: TokenSegment[] = [];
  let cursor = 0;
  tokens.forEach((token, index) => {
    const at = text.indexOf(token.raw, cursor);
    if (at === -1) return;
    cursor = at + token.raw.length;
    const x0 = xAt(at, false);
    const x1 = xAt(at + token.raw.length, true);
    segments.push({ token, index, x: x0, width: Math.max(2, x1 - x0) });
  });
  return segments;
}
