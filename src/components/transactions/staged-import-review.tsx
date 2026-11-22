"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { IMPORT_STRINGS as im } from "@/locale/import";
import {
  ParsedStatementRow,
  CsvColumnMapping,
  ParsedCsvTable,
  applyColumnMappingToRows,
} from "@/lib/import/parse-statement-csv";
import { cn } from "@/lib/utils";
import { AlertTriangle, Check, ArrowLeft, SlidersHorizontal } from "lucide-react";

export interface StagedImportRow extends ParsedStatementRow {
  id: string;
  selected: boolean;
}

interface StagedImportReviewProps {
  initialRows: ParsedStatementRow[];
  csvSource?: {
    table: ParsedCsvTable;
    mapping: CsvColumnMapping;
  } | null;
  progressText?: string | null;
  categories: readonly { value: string; label: string }[];
  paymentMethods: readonly string[];
  onBackToManual: () => void;
  onImportSuccess: () => void;
}

export function StagedImportReview({
  initialRows,
  csvSource,
  progressText,
  categories,
  paymentMethods,
  onBackToManual,
  onImportSuccess,
}: StagedImportReviewProps) {
  const addTransaction = useMutation(api.transactions.addTransaction);

  const [rows, setRows] = useState<StagedImportRow[]>(() =>
    initialRows.map((r, i) => ({
      ...r,
      id: `staged-${i}`,
      selected: true,
    }))
  );
  const [unselectedByUser, setUnselectedByUser] = useState<Record<string, boolean>>({});
  const [selectedByUser, setSelectedByUser] = useState<Record<string, boolean>>({});
  const [isMapperOpen, setIsMapperOpen] = useState(false);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(
    csvSource?.mapping ?? null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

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
    if (unselectedByUser[row.id] !== undefined) {
      return !unselectedByUser[row.id];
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
    setUnselectedByUser({});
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
    setUnselectedByUser({});
  };

  const selectedRows = rows.filter((r, idx) => isRowSelected(r, idx));

  const saveRows = async (targetRows: StagedImportRow[]) => {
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

    setIsSaving(true);
    setValidationError(null);
    try {
      for (const r of targetRows) {
        await addTransaction({
          type: r.type,
          title: r.title.trim().slice(0, 50),
          amount: r.amount,
          category: r.category.trim() || fallbackCat,
          paymentMethod: r.paymentMethod.trim() || fallbackPm,
          date: r.date.trim(),
          note: r.note?.trim() || undefined,
        });
      }
      onImportSuccess();
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : im.ERR_ROW_INCOMPLETE
      );
    } finally {
      setIsSaving(false);
    }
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

        {progressText && (
          <div
            role="status"
            className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs font-label-xs text-primary"
          >
            {progressText}
          </div>
        )}

        {csvSource && mapping && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIsMapperOpen((prev) => !prev)}
              className="min-h-9 px-3 py-1 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs font-label-xs text-on-surface flex items-center gap-1.5"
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
                    className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg text-on-surface"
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
                    className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg text-on-surface"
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
                    className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg text-on-surface"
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
                    className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg text-on-surface"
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
                    className="w-full min-h-11 px-2.5 py-1.5 bg-white border border-outline-variant rounded-lg text-on-surface"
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
              className="min-h-9 px-2.5 py-1 rounded-lg font-label-xs text-primary hover:bg-primary/10"
            >
              {im.BTN_SELECT_ALL}
            </button>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="min-h-9 px-2.5 py-1 rounded-lg font-label-xs text-on-surface-variant hover:bg-surface-container"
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

        <div className="space-y-3">
          {rows.map((row, idx) => {
            const isDup = duplicateSet.has(idx);
            const checked = isRowSelected(row, idx);
            const hasUncertain = row.uncertainFields.length > 0;

            return (
              <div
                key={row.id}
                className={cn(
                  "p-3 rounded-xl border space-y-2.5 transition-all",
                  checked
                    ? "bg-white border-outline-variant/80 shadow-xs"
                    : "bg-surface-container-low/60 border-outline-variant/40 opacity-75"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 min-h-11 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRowSelection(row, idx)}
                      className="w-5 h-5 accent-primary rounded"
                    />
                    <span className="font-label-xs text-on-surface">
                      #{idx + 1}
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isDup && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-label-xs text-[11px] flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        {im.BADGE_DUPLICATE}
                      </span>
                    )}
                    {hasUncertain && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-label-xs text-[11px]">
                        {im.BADGE_UNCERTAIN}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mobile-first vertical/2-col grid without horizontal scroll at 360px */}
                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    aria-label={`Row title ${idx + 1}`}
                    value={row.title}
                    onChange={(e) =>
                      updateRowField(row.id, "title", e.target.value)
                    }
                    placeholder="Title"
                    className={cn(
                      "w-full min-h-11 px-3 py-2 bg-white border rounded-lg font-body-sm text-on-surface",
                      row.uncertainFields.includes("title")
                        ? "border-amber-500 bg-amber-50/40"
                        : "border-outline-variant"
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="number"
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
                        "w-full min-h-11 px-2.5 py-2 bg-white border rounded-lg font-body-sm text-on-surface",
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
                        "w-full min-h-11 px-2.5 py-2 bg-white border rounded-lg font-body-sm text-on-surface",
                        row.uncertainFields.includes("date")
                          ? "border-amber-500 bg-amber-50/40"
                          : "border-outline-variant"
                      )}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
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
                    className="w-full min-h-11 px-2 py-2 bg-white border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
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
                      "w-full min-h-11 px-2 py-2 bg-white border rounded-lg font-body-sm text-xs text-on-surface",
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
                      "w-full min-h-11 px-2 py-2 bg-white border rounded-lg font-body-sm text-xs text-on-surface",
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
      </div>

      <div className="p-4 sm:p-6 border-t border-outline-variant/50 bg-white/50 rounded-b-2xl flex flex-col sm:flex-row gap-2">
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
