"use client";

import { useState } from "react";
import {
  InducedRule,
  RuleMatchCandidate,
  GrammarTokenType,
} from "@/lib/import/grammar-induction";
import { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Check,
  Code2,
  Sparkles,
  Calendar,
  Clock,
  Store,
  Hash,
  Coins,
  EyeOff,
} from "lucide-react";

const ROLE_OPTIONS: {
  type: GrammarTokenType;
  label: string;
  badgeClass: string;
}[] = [
  {
    type: "DATE",
    label: "Date",
    badgeClass: "bg-secondary-container text-on-secondary-container border-outline-variant/60",
  },
  {
    type: "TIME",
    label: "Time",
    badgeClass: "bg-surface-container text-on-surface-variant border-outline-variant/60",
  },
  {
    type: "TEXT",
    label: "Title",
    badgeClass: "bg-primary-container text-on-primary-container border-primary/30",
  },
  {
    type: "AMOUNT",
    label: "Amount",
    badgeClass: "bg-primary-fixed text-on-primary-fixed border-primary/30",
  },
  {
    type: "REF",
    label: "Ref #",
    badgeClass: "bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/35",
  },
  {
    type: "IGNORE",
    label: "Ignore",
    badgeClass: "bg-surface-container text-on-surface-variant/60 border-outline-variant/50 line-through",
  },
];

function getTokenRoleMeta(type: GrammarTokenType) {
  return (
    ROLE_OPTIONS.find((r) => r.type === type) ?? {
      type: "TEXT",
      label: "Title",
      badgeClass: "bg-primary-container text-on-primary-container border-primary/30",
    }
  );
}

export function TokenRoleIcon({ type }: { type: GrammarTokenType }) {
  switch (type) {
    case "DATE":
      return <Calendar className="w-3 h-3 shrink-0" />;
    case "TIME":
      return <Clock className="w-3 h-3 shrink-0" />;
    case "TEXT":
      return <Store className="w-3 h-3 shrink-0" />;
    case "AMOUNT":
      return <Coins className="w-3 h-3 shrink-0" />;
    case "REF":
      return <Hash className="w-3 h-3 shrink-0" />;
    case "IGNORE":
      return <EyeOff className="w-3 h-3 shrink-0" />;
  }
}

interface RegexSandboxCardProps {
  inducedRule: InducedRule;
  regexSource: string;
  onRegexChange: (nextRegex: string) => void;
  onChangeTokenRole?: (tokenIndex: number, nextRole: GrammarTokenType) => void;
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
  onChangeTokenRole,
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
      className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/60 shadow-2xs space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="font-label-xs text-xs font-semibold text-on-surface uppercase tracking-wider">
            {t.RULE_SANDBOX_TITLE}
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsAdvancedMode((prev) => !prev)}
          className="min-h-9 h-9 px-3 rounded-lg bg-surface-container-lowest border-outline-variant/60 font-label-xs text-xs text-on-surface-variant hover:text-on-surface flex items-center gap-1.5"
        >
          <Code2 className="w-3.5 h-3.5 text-primary" />
          {isAdvancedMode
            ? t.RULE_MODE_SIMPLE_TOKENS
            : t.RULE_MODE_ADVANCED_REGEX}
        </Button>
      </div>

      {/* No-Code Interactive Word-Block Builder */}
      <div className="space-y-2">
        <p className="font-body-sm text-xs text-on-surface-variant">
          {onChangeTokenRole
            ? t.STUDIO_CLICK_WORD_HINT
            : t.RULE_DETECTED_TOKENS_LABEL}
        </p>

        <div className="flex flex-wrap gap-2" data-testid="token-chips-list">
          {inducedRule.tokens.map((tok, idx) => {
            const meta = getTokenRoleMeta(tok.type);
            return (
              <div
                key={`${tok.type}-${idx}`}
                className={cn(
                  "inline-flex flex-col rounded-lg border px-2.5 py-1.5 transition-all",
                  meta.badgeClass
                )}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 font-label-xs text-[10px] font-semibold uppercase tracking-wider">
                    <TokenRoleIcon type={tok.type} />
                    {onChangeTokenRole ? (
                      <select
                        aria-label={`Token ${idx + 1} role`}
                        value={tok.type}
                        onChange={(e) =>
                          onChangeTokenRole(
                            idx,
                            e.target.value as GrammarTokenType
                          )
                        }
                        className="bg-transparent font-semibold uppercase focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded cursor-pointer"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option
                            key={opt.type}
                            value={opt.type}
                            className="text-on-surface bg-surface-container-lowest normal-case"
                          >
                            [{opt.label}]
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>[{meta.label}]</span>
                    )}
                  </span>
                </div>
                <span className="font-mono text-xs truncate max-w-[180px] mt-0.5">
                  {tok.raw}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Editable Preview of the Captured Row */}
      {firstCandidate && (
        <div className="p-3 rounded-xl bg-surface-container-low/50 border border-outline-variant/50 space-y-2">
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
              className="w-full min-h-10 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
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
              className="w-full min-h-10 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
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
              className="w-full min-h-10 px-2 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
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

      {/* Optional Collapsible Expert Regex Formula */}
      {isAdvancedMode && (
        <div className="space-y-1.5 pt-1 border-t border-outline-variant/30">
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
            className="w-full min-h-10 px-3 py-2 bg-surface-container-low/60 border border-outline-variant rounded-lg font-mono text-xs text-on-surface"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Badge
          data-testid="live-match-counter"
          variant="secondary"
          className="h-7 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 font-label-xs text-xs"
        >
          {t.RULE_MATCH_COUNT.replace("{count}", String(matches.length))}
        </Badge>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {onSavePresetClick && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSavePresetClick}
              className="min-h-10 h-10 px-3 rounded-lg bg-surface-container-lowest border-outline-variant text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex-1 sm:flex-initial"
            >
              {t.BTN_SAVE_AS_PRESET}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={matches.length === 0}
            onClick={onApplyRule}
            className="min-h-10 h-10 px-4 rounded-lg bg-primary text-on-primary font-label-xs text-xs flex items-center justify-center gap-1.5 hover:bg-primary-container flex-1 sm:flex-initial"
          >
            <Check className="w-3.5 h-3.5" />
            {t.BTN_APPLY_INDUCED_RULE.replace("{count}", String(matches.length))}
          </Button>
        </div>
      </div>
    </div>
  );
}
