"use client";

import { useState, useMemo } from "react";
import { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import {
  synthesizeRuleFromLine,
  compileRuleFromTokens,
  evaluateRuleAcrossLines,
  tokenizeStatementLine,
  RuleMatchCandidate,
  GrammarToken,
  GrammarTokenType,
} from "@/lib/import/grammar-induction";
import { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { RegexSandboxCard } from "./regex-sandbox-card";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { formatCurrency } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Flag,
  CheckCircle2,
  FileText,
  Sparkles,
  FileSearch,
} from "lucide-react";

interface RawLineInspectorProps {
  rawLines: RawStatementLineInfo[];
  categories?: readonly { value: string; label: string }[];
  defaultPaymentMethod?: string;
  isFullStudio?: boolean;
  onApplyCapturedRows: (
    capturedRows: ParsedStatementRow[],
    matchedLineNumbers: number[],
    activeRegex: string
  ) => void;
  onRequestSavePreset?: (regexSource: string) => void;
}

const TOKEN_OVERLAY_STYLES: Record<GrammarTokenType, string> = {
  DATE: "bg-sky-100/90 text-sky-950 border-sky-300",
  TIME: "bg-slate-200/80 text-slate-800 border-slate-300",
  TEXT: "bg-violet-100/90 text-violet-950 border-violet-300",
  AMOUNT: "bg-emerald-100/90 text-emerald-950 border-emerald-300 font-semibold",
  REF: "bg-amber-100/90 text-amber-950 border-amber-300",
  IGNORE: "bg-surface-container text-on-surface-variant/50 border-outline-variant/40 line-through",
};

export function RawLineInspector({
  rawLines,
  categories = [],
  defaultPaymentMethod = "GCash",
  isFullStudio = false,
  onApplyCapturedRows,
  onRequestSavePreset,
}: RawLineInspectorProps) {
  const [flaggedLineIndex, setFlaggedLineIndex] = useState<number | null>(() => {
    const firstUnmatched = rawLines.findIndex((l) => l.status === "unmatched");
    return isFullStudio && firstUnmatched !== -1 ? firstUnmatched : null;
  });
  const [editableTokens, setEditableTokens] = useState<GrammarToken[] | null>(
    null
  );
  const [customRegex, setCustomRegex] = useState<string>("");
  const [previewOverride, setPreviewOverride] = useState<
    Partial<ParsedStatementRow>
  >({});

  const inducedRule = useMemo(() => {
    if (flaggedLineIndex === null || !rawLines[flaggedLineIndex]) return null;
    if (editableTokens && editableTokens.length > 0) {
      return compileRuleFromTokens(
        editableTokens,
        rawLines[flaggedLineIndex].text
      );
    }
    return synthesizeRuleFromLine(rawLines[flaggedLineIndex].text);
  }, [flaggedLineIndex, rawLines, editableTokens]);

  const activeRegex = customRegex || inducedRule?.regexSource || "";

  const matches: RuleMatchCandidate[] = useMemo(() => {
    if (!activeRegex) return [];
    const all = evaluateRuleAcrossLines(
      rawLines.map((l) => l.text),
      activeRegex,
      { defaultPaymentMethod }
    );
    return all.filter((m) => rawLines[m.lineIndex]?.status !== "matched");
  }, [rawLines, activeRegex, defaultPaymentMethod]);

  const matchedLineIndexMap = useMemo(
    () => new Map(matches.map((m) => [m.lineIndex, m])),
    [matches]
  );

  const handleFlagLine = (idx: number) => {
    setFlaggedLineIndex(idx);
    setPreviewOverride({});
    const initialTokens = tokenizeStatementLine(rawLines[idx].text);
    setEditableTokens(initialTokens);
    const synthesized = compileRuleFromTokens(initialTokens, rawLines[idx].text);
    setCustomRegex(synthesized.regexSource);
  };

  const handleChangeTokenRole = (
    tokenIndex: number,
    nextRole: GrammarTokenType
  ) => {
    if (flaggedLineIndex === null || !rawLines[flaggedLineIndex]) return;
    const currentTokens =
      editableTokens ?? tokenizeStatementLine(rawLines[flaggedLineIndex].text);
    const updated = currentTokens.map((tok, idx) =>
      idx === tokenIndex ? { ...tok, type: nextRole } : tok
    );
    setEditableTokens(updated);
    const recompiled = compileRuleFromTokens(
      updated,
      rawLines[flaggedLineIndex].text
    );
    setCustomRegex(recompiled.regexSource);
  };

  const handleApplyRule = () => {
    if (matches.length === 0) return;
    const capturedRows = matches.map((m, idx) => {
      if (idx === 0) {
        return {
          ...m.row,
          ...(previewOverride.title !== undefined
            ? { title: previewOverride.title }
            : {}),
          ...(previewOverride.amount !== undefined
            ? { amount: previewOverride.amount }
            : {}),
          ...(previewOverride.category !== undefined
            ? { category: previewOverride.category }
            : {}),
        };
      }
      return {
        ...m.row,
        ...(previewOverride.category !== undefined
          ? { category: previewOverride.category }
          : {}),
      };
    });
    const matchedLineNumbers = matches.map(
      (m) => rawLines[m.lineIndex]?.lineNumber ?? m.lineIndex + 1
    );
    onApplyCapturedRows(capturedRows, matchedLineNumbers, activeRegex);
  };

  return (
    <div
      className={cn(
        "gap-4",
        isFullStudio
          ? "grid grid-cols-1 lg:grid-cols-12 items-start h-full"
          : "space-y-3"
      )}
      data-testid="raw-line-inspector"
    >
      {/* Left Pane in Full Studio (or Top in Inline): Full Document Preview with Live Highlight Overlays */}
      <div
        className={cn(
          "flex flex-col rounded-xl border border-outline-variant/60 bg-surface-container-lowest overflow-hidden",
          isFullStudio ? "lg:col-span-7 h-full max-h-[72vh]" : ""
        )}
      >
        <div className="px-4 py-2.5 bg-surface-container-low/70 border-b border-outline-variant/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-primary" />
            <span className="font-label-xs text-xs font-semibold text-on-surface uppercase tracking-wider">
              {t.STUDIO_DOC_PREVIEW_HEADING}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-label-xs">
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
              Matched
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">
              Live Overlay
            </span>
          </div>
        </div>

        <p className="px-4 py-2 font-body-sm text-xs text-on-surface-variant bg-surface-container-low/25 border-b border-outline-variant/25">
          {t.INSPECTOR_SUBTITLE}
        </p>

        <div
          className={cn(
            "divide-y divide-outline-variant/25 overflow-y-auto",
            isFullStudio ? "flex-1 p-3 space-y-2" : "max-h-[340px] p-2.5 space-y-2"
          )}
        >
          {rawLines.map((line, idx) => {
            const isFlagged = flaggedLineIndex === idx;
            const isMatched = line.status === "matched";
            const isHeader = line.status === "header";
            const previewCandidate = matchedLineIndexMap.get(idx);
            const tokens =
              isFlagged && editableTokens
                ? editableTokens
                : tokenizeStatementLine(line.text);

            return (
              <div
                key={line.lineNumber}
                data-testid={`raw-line-item-${line.lineNumber}`}
                onClick={() => {
                  if (!isMatched) handleFlagLine(idx);
                }}
                className={cn(
                  "p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5",
                  !isMatched && "cursor-pointer",
                  isMatched
                    ? "bg-emerald-50/60 border-emerald-300/80 text-on-surface"
                    : isFlagged
                      ? "bg-primary/[0.06] border-primary ring-2 ring-primary/20 text-on-surface shadow-2xs"
                      : previewCandidate
                        ? "bg-amber-50/80 border-amber-400 text-on-surface"
                        : isHeader
                          ? "bg-surface-container-low/50 border-outline-variant/35 text-on-surface-variant"
                          : "bg-white border-outline-variant/60 hover:border-primary/40 text-on-surface"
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
                        Live Rule Match ·{" "}
                        {formatCurrency(previewCandidate.row.amount)}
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

                  {/* Live Color-Coded Token Overlay on the Document Line */}
                  {(isFlagged || previewCandidate) && tokens.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {tokens.map((tok, tIdx) => (
                        <span
                          key={`${line.lineNumber}-overlay-${tIdx}`}
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-xs transition-all",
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

                  {!isFlagged && !previewCandidate && tokens.length > 0 && !isHeader && (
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
                      handleFlagLine(idx);
                    }}
                    className={cn(
                      "min-h-11 min-w-11 px-2.5 py-2 rounded-xl border font-label-xs text-xs flex items-center justify-center gap-1 shrink-0 transition-colors",
                      isFlagged
                        ? "bg-primary text-on-primary border-primary shadow-2xs"
                        : "bg-white border-outline-variant text-on-surface hover:border-primary/60 hover:bg-primary/5"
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
      </div>

      {/* Right Pane in Full Studio: Visual Rule Builder + Live Matched Transactions Table */}
      <div
        className={cn(
          "space-y-4",
          isFullStudio ? "lg:col-span-5 flex flex-col h-full" : ""
        )}
      >
        {inducedRule ? (
          <>
            <RegexSandboxCard
              inducedRule={inducedRule}
              regexSource={activeRegex}
              onRegexChange={setCustomRegex}
              onChangeTokenRole={handleChangeTokenRole}
              matches={matches}
              categories={categories}
              previewOverride={previewOverride}
              onPreviewOverrideChange={setPreviewOverride}
              onApplyRule={handleApplyRule}
              onSavePresetClick={
                onRequestSavePreset
                  ? () => onRequestSavePreset(activeRegex)
                  : undefined
              }
            />

            {/* Live Captured Transactions List */}
            {matches.length > 0 && (
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest overflow-hidden">
                <div className="px-3.5 py-2 bg-surface-container-low/65 border-b border-outline-variant/40 flex items-center justify-between">
                  <span className="font-label-xs text-[11px] font-semibold text-on-surface uppercase tracking-wider">
                    {t.STUDIO_LIVE_MATCHES_HEADING.replace(
                      "{count}",
                      String(matches.length)
                    )}
                  </span>
                </div>
                <div className="divide-y divide-outline-variant/25 max-h-52 overflow-y-auto">
                  {matches.map((m, mIdx) => {
                    const displayTitle =
                      mIdx === 0 && previewOverride.title !== undefined
                        ? previewOverride.title
                        : m.row.title;
                    const displayAmt =
                      mIdx === 0 && previewOverride.amount !== undefined
                        ? previewOverride.amount
                        : m.row.amount;
                    const displayCat =
                      previewOverride.category !== undefined
                        ? previewOverride.category
                        : m.row.category;

                    return (
                      <div
                        key={`match-row-${m.lineIndex}`}
                        className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant">
                              L{rawLines[m.lineIndex]?.lineNumber ?? m.lineIndex + 1}
                            </span>
                            <span className="font-medium text-on-surface truncate">
                              {displayTitle}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-on-surface-variant">
                            <span>{m.row.date}</span>
                            {displayCat && (
                              <Badge
                                variant="secondary"
                                className="h-4 px-1.5 rounded text-[10px]"
                              >
                                {displayCat}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="font-currency font-semibold text-primary shrink-0">
                          {formatCurrency(displayAmt, {
                            showDecimals: true,
                            showSign: true,
                            type: m.row.type,
                          })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="p-6 rounded-xl border border-dashed border-outline-variant bg-surface-container-low/30 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-primary mx-auto opacity-80" />
            <p className="font-body-sm text-xs text-on-surface-variant max-w-xs mx-auto">
              {t.STUDIO_EMPTY_SELECTION_PROMPT}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
