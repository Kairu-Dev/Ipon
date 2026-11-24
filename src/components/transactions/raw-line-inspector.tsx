"use client";

import { useState, useMemo } from "react";
import { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import {
  synthesizeRuleFromLine,
  evaluateRuleAcrossLines,
  tokenizeStatementLine,
  RuleMatchCandidate,
} from "@/lib/import/grammar-induction";
import { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { RegexSandboxCard } from "./regex-sandbox-card";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { cn } from "@/lib/utils";
import { Flag, CheckCircle2, FileText } from "lucide-react";

interface RawLineInspectorProps {
  rawLines: RawStatementLineInfo[];
  categories?: readonly { value: string; label: string }[];
  defaultPaymentMethod?: string;
  onApplyCapturedRows: (
    capturedRows: ParsedStatementRow[],
    matchedLineNumbers: number[],
    activeRegex: string
  ) => void;
  onRequestSavePreset?: (regexSource: string) => void;
}

export function RawLineInspector({
  rawLines,
  categories = [],
  defaultPaymentMethod = "GCash",
  onApplyCapturedRows,
  onRequestSavePreset,
}: RawLineInspectorProps) {
  const [flaggedLineIndex, setFlaggedLineIndex] = useState<number | null>(null);
  const [customRegex, setCustomRegex] = useState<string>("");
  const [previewOverride, setPreviewOverride] = useState<
    Partial<ParsedStatementRow>
  >({});

  const inducedRule = useMemo(() => {
    if (flaggedLineIndex === null || !rawLines[flaggedLineIndex]) return null;
    return synthesizeRuleFromLine(rawLines[flaggedLineIndex].text);
  }, [flaggedLineIndex, rawLines]);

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

  const handleFlagLine = (idx: number) => {
    setFlaggedLineIndex(idx);
    setPreviewOverride({});
    const synthesized = synthesizeRuleFromLine(rawLines[idx].text);
    setCustomRegex(synthesized.regexSource);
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
    <div className="space-y-3" data-testid="raw-line-inspector">
      <p className="font-body-sm text-xs text-on-surface-variant">
        {t.INSPECTOR_SUBTITLE}
      </p>

      {inducedRule && (
        <RegexSandboxCard
          inducedRule={inducedRule}
          regexSource={activeRegex}
          onRegexChange={setCustomRegex}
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
      )}

      <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
        {rawLines.map((line, idx) => {
          const isFlagged = flaggedLineIndex === idx;
          const isMatched = line.status === "matched";
          const isHeader = line.status === "header";
          const previewCandidate = matches.find((m) => m.lineIndex === idx);
          const tokens = tokenizeStatementLine(line.text);

          return (
            <div
              key={line.lineNumber}
              data-testid={`raw-line-item-${line.lineNumber}`}
              className={cn(
                "p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5",
                isMatched
                  ? "bg-emerald-50/70 border-emerald-300 text-on-surface"
                  : isFlagged || previewCandidate
                    ? "bg-amber-50/80 border-amber-400 text-on-surface"
                    : isHeader
                      ? "bg-surface-container-low/60 border-outline-variant/40 text-on-surface-variant"
                      : "bg-white border-outline-variant/70 text-on-surface"
              )}
            >
              <div className="space-y-1.5 min-w-0 flex-1">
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
                  ) : isHeader ? (
                    <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-xs text-[11px] flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      {t.LINE_STATUS_HEADER}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-label-xs text-[11px]">
                      {t.LINE_STATUS_UNMATCHED}
                    </span>
                  )}
                </div>

                <p className="font-mono text-xs break-words leading-relaxed">
                  {line.text}
                </p>

                {tokens.length > 0 && !isHeader && (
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
                  onClick={() => handleFlagLine(idx)}
                  className={cn(
                    "min-h-11 min-w-11 px-2.5 py-2 rounded-xl border font-label-xs text-xs flex items-center justify-center gap-1 shrink-0 transition-colors",
                    isFlagged
                      ? "bg-primary text-on-primary border-primary"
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
  );
}
