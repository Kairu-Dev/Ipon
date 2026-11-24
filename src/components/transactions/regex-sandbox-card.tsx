"use client";

import { useState } from "react";
import {
  InducedRule,
  RuleMatchCandidate,
} from "@/lib/import/grammar-induction";
import { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Check, Code2, Sparkles } from "lucide-react";

interface RegexSandboxCardProps {
  inducedRule: InducedRule;
  regexSource: string;
  onRegexChange: (nextRegex: string) => void;
  matches: RuleMatchCandidate[];
  categories?: readonly { value: string; label: string }[];
  previewOverride?: Partial<ParsedStatementRow>;
  onPreviewOverrideChange?: (patch: Partial<ParsedStatementRow>) => void;
  onApplyRule: () => void;
  onSavePresetClick?: () => void;
}

export function RegexSandboxCard({
  inducedRule,
  regexSource,
  onRegexChange,
  matches,
  categories = [],
  previewOverride = {},
  onPreviewOverrideChange,
  onApplyRule,
  onSavePresetClick,
}: RegexSandboxCardProps) {
  const [isAdvancedMode, setIsAdvancedMode] = useState(false);

  const firstCandidate = matches[0]?.row;
  const previewTitle = previewOverride.title ?? firstCandidate?.title ?? "";
  const previewAmount =
    previewOverride.amount !== undefined
      ? previewOverride.amount
      : (firstCandidate?.amount ?? 0);
  const previewCategory =
    previewOverride.category ?? firstCandidate?.category ?? "";

  return (
    <div
      data-testid="regex-sandbox-card"
      className="p-3.5 rounded-xl bg-surface-container-low border border-primary/30 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="font-label-xs text-on-surface uppercase tracking-wider">
            {t.RULE_SANDBOX_TITLE}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsAdvancedMode((prev) => !prev)}
          className="min-h-11 px-3 py-1.5 rounded-lg bg-white border border-outline-variant/60 font-label-xs text-xs text-on-surface flex items-center gap-1 hover:bg-surface-container transition-colors"
        >
          <Code2 className="w-3.5 h-3.5 text-primary" />
          {isAdvancedMode
            ? t.RULE_MODE_SIMPLE_TOKENS
            : t.RULE_MODE_ADVANCED_REGEX}
        </button>
      </div>

      {/* Friendly Token Chips */}
      <div className="space-y-1.5">
        <p className="font-body-sm text-xs text-on-surface-variant">
          {t.RULE_DETECTED_TOKENS_LABEL}
        </p>
        <div className="flex flex-wrap gap-1.5" data-testid="token-chips-list">
          {inducedRule.tokens.map((tok, idx) => (
            <span
              key={`${tok.type}-${idx}`}
              className="px-2.5 py-1 rounded-lg bg-white border border-outline-variant text-xs font-label-xs text-on-surface flex items-center gap-1.5"
            >
              <span className="text-primary font-semibold">[{tok.label}]</span>
              <span className="text-on-surface-variant truncate max-w-[140px]">
                {tok.raw}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Editable Preview of the Captured Row */}
      {firstCandidate && (
        <div className="p-2.5 rounded-xl bg-white border border-outline-variant/60 space-y-2">
          <span className="font-label-xs text-[11px] text-on-surface-variant block">
            {t.RULE_PREVIEW_ROW_LABEL}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              aria-label="Preview row title"
              value={previewTitle}
              onChange={(e) =>
                onPreviewOverrideChange?.({
                  ...previewOverride,
                  title: e.target.value,
                })
              }
              className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              aria-label="Preview row amount"
              value={previewAmount || ""}
              onChange={(e) =>
                onPreviewOverrideChange?.({
                  ...previewOverride,
                  amount: parseFloat(e.target.value) || 0,
                })
              }
              className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
            />
            <select
              aria-label="Preview row category"
              value={previewCategory}
              onChange={(e) =>
                onPreviewOverrideChange?.({
                  ...previewOverride,
                  category: e.target.value,
                })
              }
              className="w-full min-h-11 px-2 py-1.5 bg-white border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
            >
              <option value="">{t.PLACEHOLDER_SELECT}</option>
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {isAdvancedMode && (
        <div className="space-y-1">
          <label
            htmlFor="custom-regex-input"
            className="font-label-xs text-xs text-on-surface-variant block"
          >
            {t.RULE_REGEX_INPUT_LABEL}
          </label>
          <input
            id="custom-regex-input"
            type="text"
            aria-label={t.RULE_REGEX_INPUT_LABEL}
            value={regexSource}
            onChange={(e) => onRegexChange(e.target.value)}
            className="w-full min-h-11 px-3 py-2 bg-white border border-outline-variant rounded-lg font-mono text-xs text-on-surface"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span
          data-testid="live-match-counter"
          className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-label-xs text-xs"
        >
          {t.RULE_MATCH_COUNT.replace("{count}", String(matches.length))}
        </span>

        <div className="flex items-center gap-2">
          {onSavePresetClick && (
            <button
              type="button"
              onClick={onSavePresetClick}
              className="min-h-11 px-3 py-2 rounded-xl bg-white border border-outline-variant text-on-surface font-label-xs text-xs hover:bg-surface-container transition-colors"
            >
              {t.BTN_SAVE_AS_PRESET}
            </button>
          )}
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={onApplyRule}
            className="min-h-11 px-3.5 py-2 rounded-xl bg-primary text-on-primary font-label-xs text-xs flex items-center gap-1.5 hover:bg-primary-container transition-colors disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            {t.BTN_APPLY_INDUCED_RULE.replace("{count}", String(matches.length))}
          </button>
        </div>
      </div>
    </div>
  );
}
