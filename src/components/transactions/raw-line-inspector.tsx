"use client";

import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import type { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { RegexSandboxCard } from "./regex-sandbox-card";
import { StatementLineList } from "./statement-line-list";
import { useRuleBuilder } from "./use-rule-builder";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";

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

/** Compact inline inspector. The full visual experience lives on the Statement Rule Studio page. */
export function RawLineInspector({
  rawLines,
  categories = [],
  defaultPaymentMethod = "GCash",
  onApplyCapturedRows,
  onRequestSavePreset,
}: RawLineInspectorProps) {
  const builder = useRuleBuilder({ rawLines, defaultPaymentMethod });

  const handleApplyRule = () => {
    const capture = builder.buildCapture();
    if (capture) {
      onApplyCapturedRows(capture.rows, capture.lineNumbers, capture.regex);
    }
  };

  return (
    <div className="space-y-3" data-testid="raw-line-inspector">
      <p className="font-body-sm text-xs text-on-surface-variant">
        {t.INSPECTOR_SUBTITLE}
      </p>

      {builder.inducedRule && (
        <RegexSandboxCard
          inducedRule={builder.inducedRule}
          regexSource={builder.activeRegex}
          onRegexChange={builder.setCustomRegex}
          onChangeTokenRole={builder.changeTokenRole}
          matches={builder.matches}
          categories={categories}
          previewOverride={builder.previewOverride}
          onPreviewOverrideChange={builder.setPreviewOverride}
          onApplyRule={handleApplyRule}
          onSavePresetClick={
            onRequestSavePreset
              ? () => onRequestSavePreset(builder.activeRegex)
              : undefined
          }
        />
      )}

      <StatementLineList
        rawLines={rawLines}
        flaggedLineIndex={builder.flaggedLineIndex}
        flaggedTokens={builder.flaggedTokens}
        matchByLineIndex={builder.matchByLineIndex}
        onFlagLine={builder.flagLine}
        className="max-h-[340px]"
      />
    </div>
  );
}
