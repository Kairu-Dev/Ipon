"use client";

import { useCallback, useMemo, useState } from "react";
import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import {
  compileRuleFromTokens,
  evaluateRuleAcrossLines,
  GrammarToken,
  GrammarTokenType,
  RuleMatchCandidate,
  synthesizeRuleFromLine,
  tokenizeStatementLine,
} from "@/lib/import/grammar-induction";
import type { ParsedStatementRow } from "@/lib/import/parse-statement-csv";

export interface CapturedRuleResult {
  rows: ParsedStatementRow[];
  lineNumbers: number[];
  regex: string;
}

/**
 * Shared state for building a statement rule from a flagged line:
 * pick a line, re-role its word blocks, preview live matches, then capture.
 * Used by both the inline inspector and the full Statement Rule Studio page.
 */
export function useRuleBuilder({
  rawLines,
  defaultPaymentMethod = "GCash",
  initialFlaggedIndex = null,
}: {
  rawLines: RawStatementLineInfo[];
  defaultPaymentMethod?: string;
  initialFlaggedIndex?: number | null;
}) {
  const [flaggedLineIndex, setFlaggedLineIndex] = useState<number | null>(
    initialFlaggedIndex
  );
  const [editableTokens, setEditableTokens] = useState<GrammarToken[] | null>(
    null
  );
  const [customRegex, setCustomRegex] = useState("");
  const [previewOverride, setPreviewOverride] = useState<
    Partial<ParsedStatementRow>
  >({});

  const flaggedLine =
    flaggedLineIndex !== null ? (rawLines[flaggedLineIndex] ?? null) : null;

  const flaggedTokens: GrammarToken[] | null = useMemo(() => {
    if (!flaggedLine) return null;
    return editableTokens ?? tokenizeStatementLine(flaggedLine.text);
  }, [flaggedLine, editableTokens]);

  const inducedRule = useMemo(() => {
    if (!flaggedLine) return null;
    if (editableTokens && editableTokens.length > 0) {
      return compileRuleFromTokens(editableTokens, flaggedLine.text);
    }
    return synthesizeRuleFromLine(flaggedLine.text);
  }, [flaggedLine, editableTokens]);

  const activeRegex = customRegex || inducedRule?.regexSource || "";

  const matches: RuleMatchCandidate[] = useMemo(() => {
    if (!activeRegex) return [];
    return evaluateRuleAcrossLines(
      rawLines.map((l) => l.text),
      activeRegex,
      { defaultPaymentMethod }
    ).filter((m) => rawLines[m.lineIndex]?.status !== "matched");
  }, [rawLines, activeRegex, defaultPaymentMethod]);

  const matchByLineIndex = useMemo(
    () => new Map(matches.map((m) => [m.lineIndex, m])),
    [matches]
  );

  const flagLine = useCallback(
    (idx: number) => {
      const line = rawLines[idx];
      if (!line) return;
      setFlaggedLineIndex(idx);
      setPreviewOverride({});
      const tokens = tokenizeStatementLine(line.text);
      setEditableTokens(tokens);
      setCustomRegex(compileRuleFromTokens(tokens, line.text).regexSource);
    },
    [rawLines]
  );

  const changeTokenRole = useCallback(
    (tokenIndex: number, nextRole: GrammarTokenType) => {
      if (!flaggedLine) return;
      const current = editableTokens ?? tokenizeStatementLine(flaggedLine.text);
      const updated = current.map((tok, idx) =>
        idx === tokenIndex ? { ...tok, type: nextRole } : tok
      );
      setEditableTokens(updated);
      setCustomRegex(
        compileRuleFromTokens(updated, flaggedLine.text).regexSource
      );
    },
    [flaggedLine, editableTokens]
  );

  const resetSelection = useCallback(() => {
    setFlaggedLineIndex(null);
    setEditableTokens(null);
    setCustomRegex("");
    setPreviewOverride({});
  }, []);

  const buildCapture = useCallback((): CapturedRuleResult | null => {
    if (matches.length === 0) return null;
    const rows = matches.map((m, idx) => ({
      ...m.row,
      ...(idx === 0 && previewOverride.title !== undefined
        ? { title: previewOverride.title }
        : {}),
      ...(idx === 0 && previewOverride.amount !== undefined
        ? { amount: previewOverride.amount }
        : {}),
      ...(previewOverride.category !== undefined
        ? { category: previewOverride.category }
        : {}),
    }));
    const lineNumbers = matches.map(
      (m) => rawLines[m.lineIndex]?.lineNumber ?? m.lineIndex + 1
    );
    return { rows, lineNumbers, regex: activeRegex };
  }, [matches, previewOverride, rawLines, activeRegex]);

  return {
    flaggedLineIndex,
    flaggedTokens,
    inducedRule,
    activeRegex,
    setCustomRegex,
    matches,
    matchByLineIndex,
    previewOverride,
    setPreviewOverride,
    flagLine,
    changeTokenRole,
    resetSelection,
    buildCapture,
  };
}
