"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RawStatementLineInfo } from "@/lib/import/local-document-parser";
import { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import { RawLineInspector } from "./raw-line-inspector";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Sparkles } from "lucide-react";

interface StatementRuleStudioModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rawLines: RawStatementLineInfo[];
  categories: readonly { value: string; label: string }[];
  defaultPaymentMethod?: string;
  onApplyCapturedRows: (
    capturedRows: ParsedStatementRow[],
    matchedLineNumbers: number[],
    activeRegex: string
  ) => void;
  onRequestSavePreset?: (regexSource: string) => void;
}

/**
 * Full-screen Popout Visual Statement Rule Studio.
 * Displays the complete statement document preview with live highlight overlays on the left,
 * and the no-code clickable word-block builder + live matched transactions table on the right.
 */
export function StatementRuleStudioModal({
  open,
  onOpenChange,
  rawLines,
  categories,
  defaultPaymentMethod = "GCash",
  onApplyCapturedRows,
  onRequestSavePreset,
}: StatementRuleStudioModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[94vw] lg:max-w-[1280px] w-full max-h-[92vh] bg-surface p-0 overflow-hidden border-outline-variant/40 flex flex-col rounded-2xl gap-0 shadow-2xl">
        <DialogHeader className="px-6 pr-12 py-4 border-b border-outline-variant/40 bg-surface-container-lowest flex flex-col items-start gap-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <DialogTitle className="font-h3 text-lg sm:text-h3 text-on-surface">
              {t.STUDIO_TITLE}
            </DialogTitle>
          </div>
          <p className="font-body-sm text-xs text-on-surface-variant">
            {t.STUDIO_SUBTITLE}
          </p>
        </DialogHeader>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-surface">
          <RawLineInspector
            rawLines={rawLines}
            categories={categories}
            defaultPaymentMethod={defaultPaymentMethod}
            isFullStudio={true}
            onApplyCapturedRows={(rows, lineNums, regex) => {
              onApplyCapturedRows(rows, lineNums, regex);
              onOpenChange(false);
            }}
            onRequestSavePreset={onRequestSavePreset}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
