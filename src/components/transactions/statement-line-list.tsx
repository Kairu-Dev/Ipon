"use client";

import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import {
  GrammarToken,
  GrammarTokenType,
  RuleMatchCandidate,
  tokenizeStatementLine,
} from "@/lib/import/grammar-induction";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Flag, CheckCircle2, FileText, Sparkles } from "lucide-react";

const TOKEN_OVERLAY_STYLES: Record<GrammarTokenType, string> = {
  DATE: "bg-sky-100/90 text-sky-950 border-sky-300",
  TIME: "bg-slate-200/80 text-slate-800 border-slate-300",
  TEXT: "bg-violet-100/90 text-violet-950 border-violet-300",
  AMOUNT: "bg-emerald-100/90 text-emerald-950 border-emerald-300 font-semibold",
  REF: "bg-amber-100/90 text-amber-950 border-amber-300",
  IGNORE:
    "bg-surface-container text-on-surface-variant/50 border-outline-variant/40 line-through",
};

interface StatementLineListProps {
  rawLines: RawStatementLineInfo[];
  flaggedLineIndex: number | null;
  flaggedTokens: GrammarToken[] | null;
  matchByLineIndex: Map<number, RuleMatchCandidate>;
  onFlagLine: (index: number) => void;
  /** Optional: called when a line that is already imported is clicked. */
  onSelectImportedLine?: (index: number) => void;
  className?: string;
}

/** Text view of the extracted statement lines, used for CSV/image sources and the inline inspector. */
export function StatementLineList({
  rawLines,
  flaggedLineIndex,
  flaggedTokens,
  matchByLineIndex,
  onFlagLine,
  onSelectImportedLine,
  className,
}: StatementLineListProps) {
  return (
    <div className={cn("space-y-2 overflow-y-auto pr-1", className)}>
      {rawLines.map((line, idx) => {
        const isFlagged = flaggedLineIndex === idx;
        const isMatched = line.status === "matched";
        const isHeader = line.status === "header";
        const previewCandidate = matchByLineIndex.get(idx);
        const tokens =
          isFlagged && flaggedTokens
            ? flaggedTokens
            : tokenizeStatementLine(line.text);

        return (
          <div
            key={line.lineNumber}
            data-testid={`raw-line-item-${line.lineNumber}`}
            onClick={() => {
              if (isMatched) onSelectImportedLine?.(idx);
              else onFlagLine(idx);
            }}
            className={cn(
              "p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5",
              (!isMatched || onSelectImportedLine) && "cursor-pointer",
              isMatched
                ? "bg-emerald-50/60 border-emerald-300/80 text-on-surface"
                : isFlagged
                  ? "bg-primary/[0.06] border-primary ring-2 ring-primary/20 text-on-surface shadow-2xs"
                  : previewCandidate
                    ? "bg-amber-50/80 border-amber-400 text-on-surface"
                    : isHeader
                      ? "bg-surface-container-low/50 border-outline-variant/35 text-on-surface-variant"
                      : "bg-surface-container-lowest border-outline-variant/60 hover:border-primary/40 text-on-surface"
            )}
          >
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant">
                  L{line.lineNumber}
                </span>
                {isMatched ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-label-xs text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {t.LINE_STATUS_MATCHED}
                    {line.matchedRowIndex !== undefined
                      ? ` (#${line.matchedRowIndex + 1})`
                      : ""}
                  </span>
                ) : previewCandidate ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-label-xs text-[11px] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Rule match · {formatCurrency(previewCandidate.row.amount)}
                  </span>
                ) : isHeader ? (
                  <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-xs text-[11px] flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {t.LINE_STATUS_HEADER}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100/70 text-amber-900 font-label-xs text-[11px]">
                    {t.LINE_STATUS_UNMATCHED}
                  </span>
                )}
              </div>

              {(isFlagged || previewCandidate) && tokens.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {tokens.map((tok, tIdx) => (
                    <span
                      key={`${line.lineNumber}-overlay-${tIdx}`}
                      className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-xs",
                        TOKEN_OVERLAY_STYLES[tok.type]
                      )}
                    >
                      <span className="font-sans text-[10px] uppercase tracking-wider opacity-75">
                        {tok.type === "TEXT" ? "Title" : tok.type}:
                      </span>
                      <span>{tok.raw}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-xs break-words leading-relaxed">
                  {line.text}
                </p>
              )}

              {!isFlagged &&
                !previewCandidate &&
                tokens.length > 0 &&
                !isHeader && (
                  <div className="flex flex-wrap gap-1">
                    {tokens.map((tok, tIdx) => (
                      <span
                        key={`${line.lineNumber}-tok-${tIdx}`}
                        className="px-1.5 py-0.5 rounded bg-surface-container-low border border-outline-variant/50 text-[10px] font-label-xs text-on-surface-variant"
                      >
                        {tok.label}
                      </span>
                    ))}
                  </div>
                )}
            </div>

            {!isMatched && (
              <button
                type="button"
                aria-label={`${t.BTN_FLAG_MISSING_LINE} ${line.lineNumber}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onFlagLine(idx);
                }}
                className={cn(
                  "min-h-11 min-w-11 px-2.5 py-2 rounded-xl border font-label-xs text-xs flex items-center justify-center gap-1 shrink-0 transition-colors",
                  isFlagged
                    ? "bg-primary text-on-primary border-primary shadow-2xs"
                    : "bg-surface-container-lowest border-outline-variant text-on-surface hover:border-primary/60 hover:bg-primary/5"
                )}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t.BTN_FLAG_SHORT}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
