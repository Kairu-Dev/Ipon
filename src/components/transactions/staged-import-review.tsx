"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { IMPORT_STRINGS as im } from "@/locale/import";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import {
  ParsedStatementRow,
  CsvColumnMapping,
  ParsedCsvTable,
  applyColumnMappingToRows,
} from "@/lib/import/parse-statement-csv";
import {
  RawStatementLineInfo,
  extractStatementBalanceSummary,
} from "@/lib/import/local-document-parser";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/formatters";
import {
  loadStatementPresets,
  saveCustomStatementPreset,
  deleteCustomStatementPreset,
  StatementPreset,
} from "@/lib/import/statement-presets";
import { evaluateRuleAcrossLines } from "@/lib/import/grammar-induction";
import { mapMatchedLines } from "@/lib/import/staged-import-utils";
import { RawLineInspector } from "./raw-line-inspector";
import { useUIStore } from "@/store/ui-store";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Check,
  ArrowLeft,
  SlidersHorizontal,
  BookmarkPlus,
  Trash2,
  Maximize2,
} from "lucide-react";

export interface StagedImportRow extends ParsedStatementRow {
  id: string;
  selected: boolean;
}

interface StagedImportReviewProps {
  initialRows: ParsedStatementRow[];
  initialRawLines?: RawStatementLineInfo[];
  csvSource?: {
    table: ParsedCsvTable;
    mapping: CsvColumnMapping;
  } | null;
  progressText?: string | null;
  categories: readonly { value: string; label: string }[];
  paymentMethods: readonly string[];
  onBackToManual: () => void;
  onImportSuccess: () => void;
  /** Called with the current rows and raw lines right before navigating to the Statement Rule Studio page. */
  onOpenStudio?: (snapshot: {
    rows: ParsedStatementRow[];
    rawLines: RawStatementLineInfo[];
  }) => void;
}

export function StagedImportReview({
  initialRows,
  initialRawLines = [],
  csvSource,
  progressText,
  categories,
  paymentMethods,
  onBackToManual,
  onImportSuccess,
  onOpenStudio,
}: StagedImportReviewProps) {
  const addTransaction = useMutation(api.transactions.addTransaction);

  const [rows, setRows] = useState<StagedImportRow[]>(() =>
    initialRows.map((r, i) => ({
      ...r,
      id: `staged-${i}`,
      selected: true,
    }))
  );
  const [rawLines, setRawLines] = useState<RawStatementLineInfo[]>(() =>
    initialRawLines.length > 0
      ? initialRawLines
      : initialRows.map((r, idx) => ({
          lineNumber: idx + 1,
          text: `${r.date} ${r.title} ${r.amount.toFixed(2)}`,
          status: "matched" as const,
          matchedRowIndex: idx,
        }))
  );
  const [activeTab, setActiveTab] = useState<"rows" | "inspector">("rows");
  const [presets, setPresets] = useState<StatementPreset[]>(() =>
    loadStatementPresets()
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>("preset-default");
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  const [activeCustomRegex, setActiveCustomRegex] = useState<string>("");
  const [selectedByUser, setSelectedByUser] = useState<Record<string, boolean>>({});
  const [isMapperOpen, setIsMapperOpen] = useState(false);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(
    csvSource?.mapping ?? null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [includeStartingBalance, setIncludeStartingBalance] = useState(false);
  const [customOpeningInput, setCustomOpeningInput] = useState("");

  const balanceSummary = useMemo(
    () =>
      extractStatementBalanceSummary(
        rawLines.map((l) => l.text),
        rows
      ),
    [rawLines, rows]
  );

  const handleToggleStartingBalance = (checked: boolean, overrideAmount?: number) => {
    const targetAmt =
      overrideAmount ?? balanceSummary.startingBalance ?? 0;
    if (checked && targetAmt > 0) {
      const targetDate =
        balanceSummary.earliestDate ||
        new Date().toISOString().slice(0, 10);
      const defaultCat =
        categories.find((c) => /allowance|salary|other/i.test(c.value))?.value ??
        categories[0]?.value ??
        "Others";
      const defaultPm = paymentMethods.includes("GCash")
        ? "GCash"
        : (paymentMethods[0] ?? "Cash");

      const carryOverRow: StagedImportRow = {
        id: "staged-starting-balance",
        selected: true,
        type: "income",
        title: im.RECONCILE_ROW_TITLE,
        amount: targetAmt,
        date: targetDate,
        category: defaultCat,
        paymentMethod: defaultPm,
        note:
          balanceSummary.endingBalance !== null
            ? `Reconciles statement ending balance (${formatCurrency(balanceSummary.endingBalance, { showDecimals: true })})`
            : "Statement opening balance carry-over",
        uncertainFields: [],
      };

      setIncludeStartingBalance(true);
      setRows((prev) => [
        carryOverRow,
        ...prev.filter((r) => r.id !== "staged-starting-balance"),
      ]);
      setSelectedByUser((prev) => ({
        ...prev,
        "staged-starting-balance": true,
      }));
    } else {
      setIncludeStartingBalance(false);
      setRows((prev) =>
        prev.filter((r) => r.id !== "staged-starting-balance")
      );
    }
  };

  const candidatesForDedup = useMemo(
    () =>
      rows.map((r) => ({
        date: r.date,
        amount: r.amount,
        title: r.title,
      })),
    [rows]
  );

  const duplicateIndicesResult = useQuery(api.importer.findDuplicates, {
    candidates: candidatesForDedup,
  });

  const duplicateSet = useMemo(
    () => new Set<number>(duplicateIndicesResult ?? []),
    [duplicateIndicesResult]
  );

  const isRowSelected = (row: StagedImportRow, idx: number): boolean => {
    if (selectedByUser[row.id] !== undefined) {
      return selectedByUser[row.id];
    }
    if (duplicateSet.has(idx)) {
      return false;
    }
    return row.selected;
  };

  const toggleRowSelection = (row: StagedImportRow, idx: number) => {
    const currentlyChecked = isRowSelected(row, idx);
    setSelectedByUser((prev) => ({
      ...prev,
      [row.id]: !currentlyChecked,
    }));
  };

  const handleSelectAll = (checked: boolean) => {
    const nextMap: Record<string, boolean> = {};
    rows.forEach((r) => {
      nextMap[r.id] = checked;
    });
    setSelectedByUser(nextMap);
  };

  const updateRowField = <K extends keyof StagedImportRow>(
    id: string,
    field: K,
    value: StagedImportRow[K]
  ) => {
    setValidationError(null);
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const nextUncertain = r.uncertainFields.filter((f) => f !== field);
        return {
          ...r,
          [field]: value,
          uncertainFields: nextUncertain,
        };
      })
    );
  };

  const handleRemapCsv = (nextMapping: CsvColumnMapping) => {
    setMapping(nextMapping);
    if (!csvSource) return;
    const remapped = applyColumnMappingToRows(csvSource.table.rows, nextMapping, {
      defaultPaymentMethod: paymentMethods.includes("GCash")
        ? "GCash"
        : paymentMethods[0] ?? "",
      availableCategories: categories.map((c) => c.value),
    });
    setRows(
      remapped.map((r, i) => ({
        ...r,
        id: `staged-${i}`,
        selected: true,
      }))
    );
    setSelectedByUser({});
  };

  const selectedRows = rows.filter((r, idx) => isRowSelected(r, idx));

  const buildBaseRawLines = (): RawStatementLineInfo[] =>
    initialRawLines.length > 0
      ? initialRawLines.map((l) => ({ ...l }))
      : initialRows.map((r, idx) => ({
          lineNumber: idx + 1,
          text: `${r.date} ${r.title} ${r.amount.toFixed(2)}`,
          status: "matched" as const,
          matchedRowIndex: idx,
        }));

  const handleApplyCapturedRows = (
    capturedRows: ParsedStatementRow[],
    matchedLineNumbers: number[],
    regexSource: string,
    baseRows?: StagedImportRow[],
    baseRawLines?: RawStatementLineInfo[]
  ) => {
    setActiveCustomRegex(regexSource);
    const currentRows = baseRows ?? rows;
    const currentRawLines = baseRawLines ?? rawLines;
    const startIdx = currentRows.length;
    const appended: StagedImportRow[] = capturedRows.map((r, i) => ({
      ...r,
      id: `staged-${startIdx + i}-${Date.now()}`,
      selected: true,
    }));

    setRows([...currentRows, ...appended]);
    setRawLines(mapMatchedLines(currentRawLines, matchedLineNumbers, startIdx));
    setActiveTab("rows");
  };

  const handlePresetChange = (presetId: string) => {
    if (presetId === "__save_new__") {
      setIsSavingPreset(true);
      return;
    }
    setSelectedPresetId(presetId);
    const preset = presets.find((p) => p.id === presetId);
    if (!preset) return;

    const freshBaseRows: StagedImportRow[] = initialRows.map((r, i) => ({
      ...r,
      id: `staged-${i}`,
      selected: true,
    }));
    const freshBaseRawLines = buildBaseRawLines();

    if (preset.id === "preset-default") {
      setActiveCustomRegex("");
      setRows(freshBaseRows);
      setRawLines(freshBaseRawLines);
      setSelectedByUser({});
      return;
    }

    if (preset.columnMapping && csvSource && mapping) {
      handleRemapCsv({
        dateCol: preset.columnMapping.dateCol ?? mapping.dateCol,
        titleCol: preset.columnMapping.titleCol ?? mapping.titleCol,
        amountCol: preset.columnMapping.amountCol ?? mapping.amountCol,
        debitCol: preset.columnMapping.debitCol ?? mapping.debitCol,
        creditCol: preset.columnMapping.creditCol ?? mapping.creditCol,
      });
    } else if (preset.customRegex && freshBaseRawLines.length > 0) {
      setActiveCustomRegex(preset.customRegex);
      const defaultPm = paymentMethods.includes("GCash")
        ? "GCash"
        : paymentMethods[0] ?? "GCash";
      const candidates = evaluateRuleAcrossLines(
        freshBaseRawLines.map((l) => l.text),
        preset.customRegex,
        { defaultPaymentMethod: defaultPm }
      ).filter((c) => freshBaseRawLines[c.lineIndex]?.status !== "matched");

      if (candidates.length > 0) {
        handleApplyCapturedRows(
          candidates.map((c) => c.row),
          candidates.map(
            (c) => freshBaseRawLines[c.lineIndex]?.lineNumber ?? c.lineIndex + 1
          ),
          preset.customRegex,
          freshBaseRows,
          freshBaseRawLines
        );
      } else {
        setRows(freshBaseRows);
        setRawLines(freshBaseRawLines);
      }
    }
  };

  const activePreset = presets.find((p) => p.id === selectedPresetId);

  const handleDeleteActivePreset = () => {
    if (!activePreset || activePreset.isBuiltIn) return;
    deleteCustomStatementPreset(activePreset.id);
    const updated = loadStatementPresets();
    setPresets(updated);
    handlePresetChange("preset-default");
  };

  const handleConfirmSavePreset = () => {
    const trimmed = presetNameInput.trim();
    if (!trimmed) return;
    const saved = saveCustomStatementPreset({
      name: trimmed,
      fileType: csvSource ? "csv" : "pdf",
      customRegex: activeCustomRegex || undefined,
      columnMapping: mapping ?? undefined,
    });
    const updated = loadStatementPresets();
    setPresets(updated);
    setSelectedPresetId(saved.id);
    setPresetNameInput("");
    setIsSavingPreset(false);
  };

  const saveRows = (targetRows: StagedImportRow[]) => {
    if (targetRows.length === 0) return;

    const fallbackCat = categories[0]?.value ?? "Others";
    const fallbackPm = paymentMethods[0] ?? "Cash";

    for (const r of targetRows) {
      const title = r.title.trim();
      const date = r.date.trim();
      if (!title || r.amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        setValidationError(im.ERR_ROW_INCOMPLETE);
        return;
      }
    }

    setValidationError(null);
    setIsSaving(true);

    // Close the modal immediately so the user is never blocked while importing 50-200+ rows!
    onImportSuccess();

    const setBgTask = useUIStore.getState().setBackgroundImportTask;
    const total = targetRows.length;
    setBgTask({ status: "importing", completed: 0, total });

    void (async () => {
      try {
        // Process in parallel batches of 10 so 170 rows complete in ~1s instead of 170 sequential round-trips
        const BATCH_SIZE = 10;
        let completed = 0;
        for (let i = 0; i < targetRows.length; i += BATCH_SIZE) {
          const slice = targetRows.slice(i, i + BATCH_SIZE);
          await Promise.all(
            slice.map((r) =>
              addTransaction({
                type: r.type,
                title: r.title.trim().slice(0, 50),
                amount: r.amount,
                category: r.category.trim() || fallbackCat,
                paymentMethod: r.paymentMethod.trim() || fallbackPm,
                date: r.date.trim(),
                note: r.note?.trim() || undefined,
                ...(r.id === "staged-starting-balance"
                  ? { entryKind: "opening_balance" as const }
                  : {}),
              })
            )
          );
          completed += slice.length;
          setBgTask({ status: "importing", completed, total });
        }

        setBgTask({ status: "done", completed: total, total });
        setTimeout(() => {
          const current = useUIStore.getState().backgroundImportTask;
          if (current?.status === "done") {
            useUIStore.getState().setBackgroundImportTask(null);
          }
        }, 4000);
      } catch (err) {
        setBgTask({
          status: "error",
          completed: 0,
          total,
          errorMessage:
            err instanceof Error ? err.message : im.ERR_ROW_INCOMPLETE,
        });
      }
    })();
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-body-sm text-xs text-on-surface-variant">
            {im.REVIEW_SUBTITLE}
          </p>
          <button
            type="button"
            onClick={onBackToManual}
            className="min-h-11 px-3 py-1.5 rounded-lg border border-outline-variant/60 text-on-surface font-label-xs flex items-center gap-1 hover:bg-surface-container-low shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {im.BTN_BACK_TO_MANUAL}
          </button>
        </div>

        {/* Preset Selector & Inspector Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div className="flex p-1 bg-surface-container rounded-lg border border-outline-variant/30">
            <button
              type="button"
              onClick={() => setActiveTab("rows")}
              className={cn(
                "flex-1 min-h-11 px-3 py-1.5 rounded-md font-label-xs text-xs transition-all",
                activeTab === "rows"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-secondary hover:text-on-surface"
              )}
            >
              {t.TAB_REVIEW_ROWS} ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("inspector")}
              className={cn(
                "flex-1 min-h-11 px-3 py-1.5 rounded-md font-label-xs text-xs transition-all",
                activeTab === "inspector"
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-secondary hover:text-on-surface"
              )}
            >
              {t.TAB_INSPECT_LINES}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            <Link
              href="/dashboard/transactions/studio"
              onClick={() => onOpenStudio?.({ rows, rawLines })}
              className="min-h-11 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary font-label-xs text-xs flex items-center justify-center gap-1.5 hover:bg-primary/15 transition-colors flex-1 sm:flex-initial"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.BTN_OPEN_RULE_STUDIO}</span>
            </Link>

            <select
              aria-label={t.PRESET_SELECTOR_LABEL}
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-label-xs text-xs text-on-surface flex-1 sm:flex-initial min-w-[140px]"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value="__save_new__">{t.PRESET_OPTION_SAVE_NEW}</option>
            </select>
            {activePreset && !activePreset.isBuiltIn && (
              <button
                type="button"
                aria-label={t.BTN_DELETE_PRESET}
                onClick={handleDeleteActivePreset}
                className="min-h-11 min-w-11 p-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-error hover:bg-error-container/30 flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {isSavingPreset && (
          <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 flex items-center gap-2">
            <input
              type="text"
              aria-label={t.PRESET_NEW_NAME_ARIA}
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              placeholder={t.PRESET_SAVE_PROMPT_PLACEHOLDER}
              className="flex-1 min-h-11 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
            />
            <button
              type="button"
              onClick={handleConfirmSavePreset}
              className="min-h-11 px-3 py-1.5 bg-primary text-on-primary rounded-lg font-label-xs text-xs flex items-center gap-1"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {t.BTN_CONFIRM_SAVE_PRESET}
            </button>
            <button
              type="button"
              onClick={() => setIsSavingPreset(false)}
              className="min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-label-xs text-xs text-on-surface-variant"
            >
              {t.INLINE_BTN_CANCEL}
            </button>
          </div>
        )}

        {progressText && (
          <div
            role="status"
            className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs font-label-xs text-primary"
          >
            {progressText}
          </div>
        )}

        {/* Statement Starting & Ending Balance Reconciliation Banner */}
        <div
          data-testid="statement-reconcile-banner"
          className="p-3.5 rounded-xl bg-primary/[0.06] border border-primary/25 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label-xs text-xs font-semibold text-primary uppercase tracking-wider">
              {im.RECONCILE_CARD_TITLE}
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {balanceSummary.startingBalance !== null && (
                <span className="px-2 py-0.5 rounded-md bg-surface-container-lowest border border-outline-variant/50 font-label-xs text-on-surface">
                  {im.RECONCILE_STARTING_LABEL}:{" "}
                  <strong>
                    {formatCurrency(balanceSummary.startingBalance, {
                      showDecimals: true,
                    })}
                  </strong>
                </span>
              )}
              {balanceSummary.endingBalance !== null && (
                <span className="px-2 py-0.5 rounded-md bg-surface-container-lowest border border-outline-variant/50 font-label-xs text-on-surface">
                  {im.RECONCILE_ENDING_LABEL}:{" "}
                  <strong>
                    {formatCurrency(balanceSummary.endingBalance, {
                      showDecimals: true,
                    })}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {balanceSummary.startingBalance !== null ? (
            <label className="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
              <Checkbox
                checked={includeStartingBalance}
                onChange={(e) =>
                  handleToggleStartingBalance(e.target.checked)
                }
                aria-label="Include Starting Balance"
              />
              <span className="font-body-sm text-xs text-on-surface leading-snug">
                {im.RECONCILE_TOGGLE_LABEL.replace(
                  "{amount}",
                  balanceSummary.startingBalance.toLocaleString("en-PH", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                ).replace(
                  "{date}",
                  balanceSummary.earliestDate || "statement start"
                )}
              </span>
            </label>
          ) : (
            <div className="space-y-2">
              <p className="font-body-sm text-xs text-on-surface-variant">
                {im.RECONCILE_CUSTOM_OPENING_LABEL}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  aria-label="Custom opening balance amount"
                  value={customOpeningInput}
                  onChange={(e) => setCustomOpeningInput(e.target.value)}
                  placeholder={im.RECONCILE_OPENING_PLACEHOLDER}
                  className="flex-1 min-w-[160px] min-h-11 sm:min-h-9 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseFloat(customOpeningInput);
                    if (!isNaN(parsed) && parsed > 0) {
                      handleToggleStartingBalance(true, parsed);
                    }
                  }}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-xs text-xs hover:bg-primary-container transition-colors"
                >
                  {im.RECONCILE_BTN_ADD_OPENING}
                </button>
              </div>
            </div>
          )}
        </div>

        {csvSource && mapping && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIsMapperOpen((prev) => !prev)}
              className="min-h-11 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs font-label-xs text-on-surface flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
              {im.BTN_TOGGLE_CSV_MAPPER}
            </button>

            {isMapperOpen && (
              <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="font-label-xs text-on-surface-variant block mb-1">
                    {im.MAPPER_DATE_COL}
                  </label>
                  <select
                    aria-label={im.MAPPER_DATE_COL}
                    value={mapping.dateCol}
                    onChange={(e) =>
                      handleRemapCsv({ ...mapping, dateCol: e.target.value })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface"
                  >
                    {csvSource.table.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-label-xs text-on-surface-variant block mb-1">
                    {im.MAPPER_TITLE_COL}
                  </label>
                  <select
                    aria-label={im.MAPPER_TITLE_COL}
                    value={mapping.titleCol}
                    onChange={(e) =>
                      handleRemapCsv({ ...mapping, titleCol: e.target.value })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface"
                  >
                    {csvSource.table.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-label-xs text-on-surface-variant block mb-1">
                    {im.MAPPER_DEBIT_COL}
                  </label>
                  <select
                    aria-label={im.MAPPER_DEBIT_COL}
                    value={mapping.debitCol ?? ""}
                    onChange={(e) =>
                      handleRemapCsv({
                        ...mapping,
                        debitCol: e.target.value || undefined,
                      })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface"
                  >
                    <option value="">{im.MAPPER_NONE_OPTION}</option>
                    {csvSource.table.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-label-xs text-on-surface-variant block mb-1">
                    {im.MAPPER_CREDIT_COL}
                  </label>
                  <select
                    aria-label={im.MAPPER_CREDIT_COL}
                    value={mapping.creditCol ?? ""}
                    onChange={(e) =>
                      handleRemapCsv({
                        ...mapping,
                        creditCol: e.target.value || undefined,
                      })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface"
                  >
                    <option value="">{im.MAPPER_NONE_OPTION}</option>
                    {csvSource.table.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-label-xs text-on-surface-variant block mb-1">
                    {im.MAPPER_AMOUNT_COL}
                  </label>
                  <select
                    aria-label={im.MAPPER_AMOUNT_COL}
                    value={mapping.amountCol ?? ""}
                    onChange={(e) =>
                      handleRemapCsv({
                        ...mapping,
                        amountCol: e.target.value || undefined,
                      })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg text-on-surface"
                  >
                    <option value="">{im.MAPPER_NONE_OPTION}</option>
                    {csvSource.table.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="font-label-xs text-on-surface-variant">
            {selectedRows.length} / {rows.length} selected
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSelectAll(true)}
              className="min-h-11 px-3 py-1.5 rounded-lg font-label-xs text-primary hover:bg-primary/10"
            >
              {im.BTN_SELECT_ALL}
            </button>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="min-h-11 px-3 py-1.5 rounded-lg font-label-xs text-on-surface-variant hover:bg-surface-container"
            >
              {im.BTN_DESELECT_ALL}
            </button>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-error-container/40 border border-error/40 text-error font-body-sm text-xs"
          >
            {validationError}
          </div>
        )}

        {activeTab === "inspector" ? (
          <RawLineInspector
            rawLines={rawLines}
            categories={categories}
            defaultPaymentMethod={
              paymentMethods.includes("GCash")
                ? "GCash"
                : paymentMethods[0] ?? "GCash"
            }
            onApplyCapturedRows={handleApplyCapturedRows}
            onRequestSavePreset={(regex) => {
              setActiveCustomRegex(regex);
              setIsSavingPreset(true);
            }}
          />
        ) : (
        <div className="space-y-2.5">
          {rows.map((row, idx) => {
            const isDup = duplicateSet.has(idx);
            const checked = isRowSelected(row, idx);
            const hasUncertain = row.uncertainFields.length > 0;

            return (
              <div
                key={row.id}
                className={cn(
                  "p-3 sm:px-4 sm:py-3 rounded-xl border transition-all space-y-2 lg:space-y-0 lg:grid lg:grid-cols-[72px_minmax(180px,1.6fr)_128px_138px_108px_136px_124px] lg:items-center lg:gap-2.5",
                  checked
                    ? "bg-surface-container-lowest border-outline-variant/80 shadow-xs"
                    : "bg-surface-container-low/60 border-outline-variant/40 opacity-75"
                )}
              >
                <div className="flex items-center justify-between lg:justify-start gap-2">
                  <label className="flex items-center gap-2 min-h-10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRowSelection(row, idx)}
                      className="w-5 h-5 accent-primary rounded"
                    />
                    <span className="font-label-xs text-xs font-bold text-on-surface tabular-nums">
                      #{idx + 1}
                    </span>
                  </label>
                </div>

                {/* Title + duplicate/uncertain pill */}
                <div className="space-y-1 min-w-0">
                  <input
                    type="text"
                    aria-label={`Row title ${idx + 1}`}
                    value={row.title}
                    onChange={(e) =>
                      updateRowField(row.id, "title", e.target.value)
                    }
                    placeholder="Title"
                    className={cn(
                      "w-full min-h-10 px-3 py-1.5 bg-surface-container-lowest border rounded-lg font-body-sm text-sm font-semibold text-on-surface",
                      row.uncertainFields.includes("title")
                        ? "border-amber-500 bg-amber-50/40"
                        : "border-outline-variant"
                    )}
                  />
                  {(isDup || hasUncertain) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isDup && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-label-xs text-[10px] flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {im.BADGE_DUPLICATE}
                        </span>
                      )}
                      {hasUncertain && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-label-xs text-[10px]">
                          {im.BADGE_UNCERTAIN}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Amount & Date (2-col on mobile, inline cells on lg) */}
                <div className="grid grid-cols-2 gap-2 lg:contents">
                  <div>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      aria-label={`Row amount ${idx + 1}`}
                      value={row.amount || ""}
                      onChange={(e) =>
                        updateRowField(
                          row.id,
                          "amount",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      placeholder="0.00"
                      className={cn(
                        "w-full min-h-10 px-2.5 py-1.5 bg-surface-container-lowest border rounded-lg font-currency text-sm font-bold text-right text-on-surface tabular-nums",
                        row.uncertainFields.includes("amount")
                          ? "border-amber-500 bg-amber-50/40"
                          : "border-outline-variant"
                      )}
                    />
                  </div>
                  <div>
                    <input
                      type="date"
                      aria-label={`Row date ${idx + 1}`}
                      value={row.date}
                      onChange={(e) =>
                        updateRowField(row.id, "date", e.target.value)
                      }
                      className={cn(
                        "w-full min-h-10 px-2.5 py-1.5 bg-surface-container-lowest border rounded-lg font-body-sm text-xs font-semibold text-on-surface tabular-nums",
                        row.uncertainFields.includes("date")
                          ? "border-amber-500 bg-amber-50/40"
                          : "border-outline-variant"
                      )}
                    />
                  </div>
                </div>

                {/* Type, Category, Wallet (3-col on mobile, inline cells on lg) */}
                <div className="grid grid-cols-3 gap-2 lg:contents">
                  <select
                    aria-label={`Row type ${idx + 1}`}
                    value={row.type}
                    onChange={(e) =>
                      updateRowField(
                        row.id,
                        "type",
                        e.target.value as "income" | "expense"
                      )
                    }
                    className="w-full min-h-10 px-2 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs font-semibold text-on-surface"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>

                  <select
                    aria-label={`Row category ${idx + 1}`}
                    value={row.category}
                    onChange={(e) =>
                      updateRowField(row.id, "category", e.target.value)
                    }
                    className={cn(
                      "w-full min-h-10 px-2 py-1.5 bg-surface-container-lowest border rounded-lg font-body-sm text-xs font-semibold text-on-surface",
                      row.uncertainFields.includes("category")
                        ? "border-amber-500 bg-amber-50/40"
                        : "border-outline-variant"
                    )}
                  >
                    <option value="">Category...</option>
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Row wallet ${idx + 1}`}
                    value={row.paymentMethod}
                    onChange={(e) =>
                      updateRowField(row.id, "paymentMethod", e.target.value)
                    }
                    className={cn(
                      "w-full min-h-10 px-2 py-1.5 bg-surface-container-lowest border rounded-lg font-body-sm text-xs font-semibold text-on-surface",
                      row.uncertainFields.includes("paymentMethod")
                        ? "border-amber-500 bg-amber-50/40"
                        : "border-outline-variant"
                    )}
                  >
                    <option value="">Wallet...</option>
                    {paymentMethods.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      <div className="p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 border-t border-outline-variant/50 bg-surface-container-lowest rounded-b-2xl flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          disabled={isSaving || selectedRows.length === 0}
          onClick={() => void saveRows(selectedRows)}
          className="flex-1 min-h-11 py-3 px-4 bg-primary text-on-primary rounded-xl font-label-md shadow-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          {isSaving
            ? im.BTN_IMPORTING
            : im.BTN_ACCEPT_SELECTED.replace(
                "{count}",
                String(selectedRows.length)
              )}
        </button>
        {selectedRows.length < rows.length && (
          <button
            type="button"
            disabled={isSaving || rows.length === 0}
            onClick={() => void saveRows(rows)}
            className="min-h-11 py-3 px-4 bg-surface-container-low border border-outline-variant text-on-surface rounded-xl font-label-xs hover:bg-surface-container transition-colors disabled:opacity-50"
          >
            {im.BTN_ACCEPT_ALL.replace("{count}", String(rows.length))}
          </button>
        )}
      </div>
    </div>
  );
}
