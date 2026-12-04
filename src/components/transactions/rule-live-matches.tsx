"use client";

import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import type { RuleMatchCandidate } from "@/lib/import/grammar-induction";
import type { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { formatCurrency } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

interface RuleLiveMatchesProps {
  matches: RuleMatchCandidate[];
  rawLines: RawStatementLineInfo[];
  previewOverride: Partial<ParsedStatementRow>;
}

/** Live list of the transactions the current rule would capture. */
export function RuleLiveMatches({
  matches,
  rawLines,
  previewOverride,
}: RuleLiveMatchesProps) {
  if (matches.length === 0) return null;

  return (
    <div
      data-testid="rule-live-matches"
      className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest overflow-hidden"
    >
      <div className="px-3.5 py-2 bg-surface-container-low/65 border-b border-outline-variant/40">
        <span className="font-label-xs text-[11px] font-semibold text-on-surface uppercase tracking-wider">
          {t.STUDIO_LIVE_MATCHES_HEADING.replace(
            "{count}",
            String(matches.length)
          )}
        </span>
      </div>
      <div className="divide-y divide-outline-variant/25 max-h-56 overflow-y-auto">
        {matches.map((m, mIdx) => {
          const title =
            mIdx === 0 && previewOverride.title !== undefined
              ? previewOverride.title
              : m.row.title;
          const amount =
            mIdx === 0 && previewOverride.amount !== undefined
              ? previewOverride.amount
              : m.row.amount;
          const category =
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
                    {title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-on-surface-variant">
                  <span>{m.row.date}</span>
                  {category && (
                    <Badge
                      variant="secondary"
                      className="h-4 px-1.5 rounded text-[10px]"
                    >
                      {category}
                    </Badge>
                  )}
                </div>
              </div>
              <span className="font-currency font-semibold text-primary shrink-0">
                {formatCurrency(amount, {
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
  );
}
