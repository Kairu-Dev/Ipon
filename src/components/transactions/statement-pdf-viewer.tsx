"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import {
  GrammarToken,
  GrammarTokenType,
  RuleMatchCandidate,
  tokenizeStatementLine,
} from "@/lib/import/grammar-induction";
import {
  computeTokenSegments,
  pdfRectToCss,
  PdfPageBox,
} from "@/lib/import/pdf-geometry";
import { loadPdfDocument } from "@/lib/import/pdf-preview";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

const ROLE_COLORS: Record<
  GrammarTokenType,
  { bg: string; border: string; label: string }
> = {
  DATE: { bg: "rgba(14,165,233,0.28)", border: "#0284c7", label: "Date" },
  TIME: { bg: "rgba(100,116,139,0.28)", border: "#475569", label: "Time" },
  TEXT: { bg: "rgba(139,92,246,0.28)", border: "#7c3aed", label: "Title" },
  AMOUNT: { bg: "rgba(16,185,129,0.32)", border: "#059669", label: "Amount" },
  REF: { bg: "rgba(245,158,11,0.32)", border: "#d97706", label: "Ref #" },
  IGNORE: { bg: "rgba(148,163,184,0.18)", border: "#94a3b8", label: "Ignore" },
};

export interface StatementPdfSource {
  sourceId: string;
  file: File;
}

interface StatementPdfViewerProps {
  sources: StatementPdfSource[];
  rawLines: RawStatementLineInfo[];
  flaggedLineIndex: number | null;
  flaggedTokens: GrammarToken[] | null;
  matchByLineIndex: Map<number, RuleMatchCandidate>;
  onSelectLine: (lineIndex: number) => void;
  /** Imported line the user clicked to inspect (not a rule selection). */
  inspectedLineIndex?: number | null;
  /** Zoom multiplier applied on top of the fit-to-width size. */
  zoom?: number;
}

interface PageLineEntry {
  line: RawStatementLineInfo;
  index: number;
}

/**
 * Renders the uploaded PDF exactly as the user sees it, then paints the rule
 * on top: imported lines in green, rule matches in amber with colored role blocks.
 * Everything is drawn from in-memory data; nothing is uploaded.
 */
export function StatementPdfViewer({
  sources,
  rawLines,
  flaggedLineIndex,
  flaggedTokens,
  matchByLineIndex,
  onSelectLine,
  inspectedLineIndex = null,
  zoom = 1,
}: StatementPdfViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(760);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.floor(node.clientWidth);
      if (next > 120) setWidth(Math.min(next, 1100));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full space-y-6">
      {sources.map((source) => (
        <PdfSourceView
          key={source.sourceId}
          source={source}
          width={Math.round(width * zoom)}
          rawLines={rawLines}
          flaggedLineIndex={flaggedLineIndex}
          flaggedTokens={flaggedTokens}
          matchByLineIndex={matchByLineIndex}
          onSelectLine={onSelectLine}
          inspectedLineIndex={inspectedLineIndex}
        />
      ))}
    </div>
  );
}

function PdfSourceView({
  source,
  width,
  rawLines,
  flaggedLineIndex,
  flaggedTokens,
  matchByLineIndex,
  onSelectLine,
  inspectedLineIndex,
}: {
  source: StatementPdfSource;
  width: number;
} & Omit<StatementPdfViewerProps, "sources" | "zoom">) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let release: (() => void) | null = null;
    loadPdfDocument(source.file)
      .then((loaded) => {
        if (cancelled) {
          loaded.destroy();
          return;
        }
        release = loaded.destroy;
        setDoc(loaded.doc);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
      release?.();
    };
  }, [source.file]);

  const linesByPage = useMemo(() => {
    const map = new Map<number, PageLineEntry[]>();
    rawLines.forEach((line, index) => {
      if (line.sourceId !== source.sourceId || !line.geometry) return;
      const list = map.get(line.geometry.page) ?? [];
      list.push({ line, index });
      map.set(line.geometry.page, list);
    });
    return map;
  }, [rawLines, source.sourceId]);

  if (error) {
    return (
      <p role="alert" className="font-body-sm text-sm text-error">
        Could not render {source.file.name}. The extracted text lines are still available.
      </p>
    );
  }

  if (!doc) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-on-surface-variant font-body-sm text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-primary" />
        <span>Rendering {source.file.name}...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {Array.from({ length: doc.numPages }, (_, i) => i + 1).map((pageNumber) => (
        <PdfPageView
          key={`${source.sourceId}-${pageNumber}`}
          doc={doc}
          pageNumber={pageNumber}
          width={width}
          entries={linesByPage.get(pageNumber) ?? []}
          flaggedLineIndex={flaggedLineIndex}
          flaggedTokens={flaggedTokens}
          matchByLineIndex={matchByLineIndex}
          onSelectLine={onSelectLine}
          inspectedLineIndex={inspectedLineIndex ?? null}
        />
      ))}
    </div>
  );
}

function tokensForLine(
  line: RawStatementLineInfo,
  isFlagged: boolean,
  flaggedTokens: GrammarToken[] | null
): GrammarToken[] {
  if (isFlagged && flaggedTokens) return flaggedTokens;
  const own = tokenizeStatementLine(line.text);
  if (flaggedTokens && flaggedTokens.length === own.length) {
    // Same structure as the rule's example line: show the roles the user chose.
    return own.map((tok, i) => ({ ...tok, type: flaggedTokens[i].type }));
  }
  return own;
}

function PdfPageView({
  doc,
  pageNumber,
  width,
  entries,
  flaggedLineIndex,
  flaggedTokens,
  matchByLineIndex,
  onSelectLine,
  inspectedLineIndex,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  entries: PageLineEntry[];
  flaggedLineIndex: number | null;
  flaggedTokens: GrammarToken[] | null;
  matchByLineIndex: Map<number, RuleMatchCandidate>;
  onSelectLine: (lineIndex: number) => void;
  inspectedLineIndex: number | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [box, setBox] = useState<(PdfPageBox & { scale: number }) | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<unknown> } | null = null;

    (async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const view = page.view as number[];
      setBox({
        width: view[2] - view[0],
        height: view[3] - view[1],
        originX: view[0],
        originY: view[1],
        scale,
      });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      // Keep the backing canvas within browser limits when zoomed in.
      const crispness = Math.max(1, Math.min(dpr, 4096 / Math.max(width, 1)));
      const viewport = page.getViewport({ scale: scale * crispness });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${Math.floor(base.height * scale)}px`;

      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvas.getContext("2d");
      } catch {
        ctx = null;
      }
      if (!ctx) return;

      renderTask = page.render({ canvasContext: ctx, canvas, viewport });
      try {
        await renderTask.promise;
      } catch {
        // A cancelled render (resize or unmount) is expected.
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [doc, pageNumber, width]);

  const cssWidth = box ? box.width * box.scale : width;
  const cssHeight = box ? box.height * box.scale : Math.round(width * 1.3);

  return (
    <div
      data-testid={`studio-page-${pageNumber}`}
      className="relative mx-auto rounded-lg border border-outline-variant/60 bg-white shadow-sm overflow-hidden"
      style={{ width: cssWidth, height: cssHeight }}
    >
      <canvas ref={canvasRef} className="block" />

      {box &&
        entries.map(({ line, index }) => {
          const geometry = line.geometry!;
          const rect = pdfRectToCss(geometry, box, box.scale);
          const isFlagged = flaggedLineIndex === index;
          const isInspected = inspectedLineIndex === index;
          const candidate = matchByLineIndex.get(index);
          const isMatched = line.status === "matched";
          const isHeader = line.status === "header";
          const showTokens = isFlagged || isInspected || Boolean(candidate);
          const segments = showTokens
            ? computeTokenSegments(
                line.text,
                tokensForLine(line, isFlagged, flaggedTokens),
                geometry
              )
            : [];

          const state = isInspected
            ? "inspected"
            : isMatched
              ? "imported"
              : isFlagged
                ? "selected"
                : candidate
                  ? "rule-match"
                  : isHeader
                    ? "header"
                    : "unrecorded";

          return (
            <div key={line.lineNumber}>
              <button
                type="button"
                data-testid={`studio-line-${line.lineNumber}`}
                data-state={state}
                aria-label={`Line ${line.lineNumber}: ${line.text}`}
                onClick={() => onSelectLine(index)}
                className={cn(
                  "absolute rounded-[3px] transition-colors cursor-pointer",
                  state === "inspected" && "bg-emerald-500/20 ring-2 ring-emerald-600",
                  state === "imported" &&
                    "bg-emerald-500/15 ring-1 ring-emerald-500/40 hover:bg-emerald-500/25 hover:ring-emerald-600/70",
                  state === "selected" && "bg-primary/10 ring-2 ring-primary",
                  state === "rule-match" && "bg-amber-400/25 ring-1 ring-amber-500/70",
                  state === "unrecorded" &&
                    "ring-1 ring-dashed ring-amber-500/45 hover:bg-primary/10 hover:ring-primary/60",
                  state === "header" && "hover:bg-slate-500/10 hover:ring-1 hover:ring-slate-400"
                )}
                style={{
                  left: rect.left,
                  top: rect.top,
                  width: rect.width,
                  height: rect.height,
                }}
              />

              {segments.map((seg) => {
                const color = ROLE_COLORS[seg.token.type];
                const segRect = pdfRectToCss(
                  { x: seg.x, y: geometry.y, width: seg.width, height: geometry.height },
                  box,
                  box.scale
                );
                return (
                  <div
                    key={`${line.lineNumber}-seg-${seg.index}`}
                    data-testid={`studio-token-${line.lineNumber}-${seg.index}`}
                    className="absolute pointer-events-none rounded-[3px]"
                    style={{
                      left: segRect.left,
                      top: segRect.top,
                      width: segRect.width,
                      height: segRect.height,
                      background: color.bg,
                      boxShadow: `inset 0 0 0 1.5px ${color.border}`,
                    }}
                  >
                    {(isFlagged || isInspected) && (
                      <span
                        className="absolute -top-4 left-0 px-1 rounded-sm text-[9px] leading-4 font-semibold text-white whitespace-nowrap"
                        style={{ background: color.border }}
                      >
                        {color.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
    </div>
  );
}
