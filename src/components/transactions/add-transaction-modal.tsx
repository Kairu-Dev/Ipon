"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUIStore } from "@/store/ui-store";
import { useMutation, useAction, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { transactionSchema, TransactionInput } from "@/lib/validation";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/constants/transactions";
import { ICON_MAP, CATEGORY_ICON_OPTIONS, IconKey } from "@/constants/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { IMPORT_STRINGS as im } from "@/locale/import";
import {
  compressImageForImport,
  MAX_RAW_IMAGE_BYTES,
} from "@/lib/import/compress-image";
import {
  parseStatementCsv,
  detectColumnMapping,
  applyColumnMappingToRows,
  ParsedStatementRow,
  ParsedCsvTable,
  CsvColumnMapping,
} from "@/lib/import/parse-statement-csv";
import {
  parseReceiptOcrText,
  parseStatementLinesWithMeta,
  extractPdfStatementRows,
  recognizeImageTextLocally,
  RawStatementLineInfo,
} from "@/lib/import/local-document-parser";
import { StagedImportReview } from "./staged-import-review";
import { useImportStudioStore } from "@/store/import-studio-store";
import {
  Plus,
  MoreHorizontal,
  ArrowRightLeft,
  Camera,
  Image as ImageIcon,
  FileSpreadsheet,
} from "lucide-react";

const FOREIGN_CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "SGD", "CAD"] as const;

const getLocalDateString = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function AddTransactionModal() {
  const isAddTransactionModalOpen = useUIStore((s) => s.isAddTransactionModalOpen);
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const transactionModalInitialMode = useUIStore(
    (s) => s.transactionModalInitialMode
  );
  const editingTransaction = useUIStore((s) => s.editingTransaction);
  const setEditingTransaction = useUIStore((s) => s.setEditingTransaction);

  const isEditMode = Boolean(editingTransaction);
  const hydratedTxIdRef = useRef<string | null>(null);

  const addTransaction = useMutation(api.transactions.addTransaction);
  const createTransfer = useMutation(api.transactions.createTransfer);
  const updateTransaction = useMutation(api.transactions.updateTransaction);
  const suggestCategory = useAction(api.transactions.suggestCategory);
  const createCategory = useMutation(api.categories.create);
  const createPaymentMethod = useMutation(api.paymentMethods.create);

  const latestRates = useQuery(api.exchangeRates.getLatestRates, {});
  const ensureDailyRates = useAction(api.exchangeRates.ensureDailyRates);

  // Ephemeral Scan / Import state (100% local on device, in-memory only)
  const receiptCameraInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);
  const statementFileInputRef = useRef<HTMLInputElement | null>(null);
  const statementImportButtonRef = useRef<HTMLButtonElement | null>(null);

  const [importProgressText, setImportProgressText] = useState<string | null>(null);
  const [importErrorText, setImportErrorText] = useState<string | null>(null);
  const [receiptPrefillNotice, setReceiptPrefillNotice] = useState<string | null>(null);
  const [receiptUncertainFields, setReceiptUncertainFields] = useState<string[]>([]);
  const [stagedRows, setStagedRows] = useState<ParsedStatementRow[] | null>(null);
  const [stagedRawLines, setStagedRawLines] = useState<RawStatementLineInfo[]>([]);
  const [stagedPdfFiles, setStagedPdfFiles] = useState<Record<string, File>>({});
  const [stagedRevision, setStagedRevision] = useState(0);
  const [isTransferMode, setIsTransferMode] = useState(false);
  const [transferFrom, setTransferFrom] = useState("Cash");
  const [transferTo, setTransferTo] = useState("GCash");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(getLocalDateString());
  const [transferNote, setTransferNote] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);

  // Pick up rows coming back from the Statement Rule Studio page (in-memory handoff only).
  useEffect(() => {
    return useImportStudioStore.subscribe((state, prev) => {
      if (!state.result || state.result === prev.result) return;
      const { rows, rawLines } = state.result;
      setStagedRows(rows);
      setStagedRawLines(rawLines);
      setStagedRevision((r) => r + 1);
      useImportStudioStore.getState().clearAll();
    });
  }, []);
  const [csvSourceState, setCsvSourceState] = useState<{
    table: ParsedCsvTable;
    mapping: CsvColumnMapping;
  } | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: "expense",
      amount: 0,
      title: "",
      category: "",
      paymentMethod: "",
      date: getLocalDateString(),
      note: "",
    },
  });

  useEffect(() => {
    if (!isAddTransactionModalOpen) {
      hydratedTxIdRef.current = null;
      return;
    }

    if (editingTransaction) {
      const targetId = String(editingTransaction._id);
      if (hydratedTxIdRef.current !== targetId) {
        hydratedTxIdRef.current = targetId;
        setIsTransferMode(false);
        reset({
          type: editingTransaction.type,
          amount: editingTransaction.amount,
          title: editingTransaction.title,
          category: editingTransaction.category,
          paymentMethod: editingTransaction.paymentMethod,
          date: editingTransaction.date,
          note: editingTransaction.note ?? "",
        });
      }
    } else {
      const createKey = `__create__:${transactionModalInitialMode ?? "default"}`;
      if (hydratedTxIdRef.current !== createKey) {
        hydratedTxIdRef.current = createKey;
        const nextIsTransfer = transactionModalInitialMode === "transfer";
        const nextType =
          transactionModalInitialMode === "income" ? "income" : "expense";
        setIsTransferMode(nextIsTransfer);
        reset({
          type: nextType,
          amount: 0,
          title: "",
          category: "",
          paymentMethod: "",
          date: getLocalDateString(),
          note: "",
        });
        if (transactionModalInitialMode === "import") {
          requestAnimationFrame(() => {
            statementImportButtonRef.current?.focus();
          });
        }
      }
    }
  }, [
    isAddTransactionModalOpen,
    editingTransaction,
    transactionModalInitialMode,
    reset,
  ]);

  const type = useWatch({ control, name: "type" });
  const note = useWatch({ control, name: "note" });
  const category = useWatch({ control, name: "category" });

  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);

  // Currency converter state
  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [foreignCurrency, setForeignCurrency] = useState<string>("USD");
  const [foreignAmount, setForeignAmount] = useState<string>("");
  const [customRateOverride, setCustomRateOverride] = useState<string>("");
  const [fetchedRateMap, setFetchedRateMap] = useState<Record<string, number> | null>(null);
  const [fetchedRateDate, setFetchedRateDate] = useState<string | null>(null);
  const [isRateOffline, setIsRateOffline] = useState(false);

  // Inline category creation state
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryIcon, setNewCategoryIcon] = useState<IconKey>("utensils");
  const [inlineCategoryError, setInlineCategoryError] = useState<string | null>(null);

  // Inline payment method creation state
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [newPaymentName, setNewPaymentName] = useState("");
  const [inlinePaymentError, setInlinePaymentError] = useState<string | null>(null);

  const dbCategories = useQuery(api.categories.list, { type, forPicker: true });
  const dbPaymentMethods = useQuery(api.paymentMethods.list, {});

  const categories = useMemo(() => {
    if (dbCategories && dbCategories.length > 0) {
      return dbCategories
        .filter((c) => c.value !== "Savings")
        .map((c) => ({
          value: c.value,
          label: c.label || c.name,
          icon: c.icon,
        }));
    }
    return type === "expense"
      ? EXPENSE_CATEGORIES.filter((c) => c.value !== "Savings")
      : INCOME_CATEGORIES;
  }, [dbCategories, type]);

  const paymentMethods = useMemo(() => {
    if (dbPaymentMethods && dbPaymentMethods.length > 0) {
      return dbPaymentMethods
        .filter((m) => m.name !== "Main Savings")
        .map((m) => m.name);
    }
    return PAYMENT_METHODS.filter((pm) => pm !== "Main Savings");
  }, [dbPaymentMethods]);

  const availableCategoriesKey = useMemo(
    () => categories.map((c) => c.value).join("\0"),
    [categories]
  );

  const trimmedNote = note?.trim() ?? "";

  useEffect(() => {
    if (!isAddTransactionModalOpen || trimmedNote.length <= 5) {
      return;
    }

    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const suggestion = await suggestCategory({
          note: trimmedNote,
          type,
          availableCategories: availableCategoriesKey ? availableCategoriesKey.split("\0") : [],
        });
        if (!isMounted) return;
        if (suggestion) {
          setAiSuggestion(suggestion);
        }
      } catch (error) {
        if (isMounted) {
          console.error("AI Suggestion Error:", error);
        }
      }
    }, 500);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isAddTransactionModalOpen, trimmedNote, type, suggestCategory, availableCategoriesKey]);

  const handleToggleConverter = async () => {
    const nextOpen = !isConverterOpen;
    setIsConverterOpen(nextOpen);
    if (nextOpen && !latestRates?.ratesToPhp && !fetchedRateMap) {
      try {
        const res = await ensureDailyRates({});
        if (res?.ratesToPhp) {
          setFetchedRateMap(res.ratesToPhp);
          setFetchedRateDate(res.rateDate);
          setIsRateOffline(false);
        } else {
          setIsRateOffline(true);
        }
      } catch {
        setIsRateOffline(true);
      }
    }
  };

  const activeRatesMap = latestRates?.ratesToPhp ?? fetchedRateMap;
  const activeRateDate = latestRates?.rateDate ?? fetchedRateDate ?? getLocalDateString();
  const defaultRateForCurrency = activeRatesMap?.[foreignCurrency] ?? null;

  const effectiveRate =
    customRateOverride.trim() !== ""
      ? parseFloat(customRateOverride)
      : defaultRateForCurrency;

  const parsedForeignAmount = parseFloat(foreignAmount);
  const convertedPhpAmount =
    !isNaN(parsedForeignAmount) &&
      parsedForeignAmount > 0 &&
      effectiveRate !== null &&
      !isNaN(effectiveRate) &&
      effectiveRate > 0
      ? Math.round(parsedForeignAmount * effectiveRate * 100) / 100
      : null;

  const handleForeignAmountChange = (val: string) => {
    setForeignAmount(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0 && effectiveRate && !isNaN(effectiveRate) && effectiveRate > 0) {
      const php = Math.round(num * effectiveRate * 100) / 100;
      setValue("amount", php, { shouldValidate: true });
    }
  };

  const handleCustomRateChange = (val: string) => {
    setCustomRateOverride(val);
    const rateNum = parseFloat(val);
    const amtNum = parseFloat(foreignAmount);
    if (!isNaN(amtNum) && amtNum > 0 && !isNaN(rateNum) && rateNum > 0) {
      const php = Math.round(amtNum * rateNum * 100) / 100;
      setValue("amount", php, { shouldValidate: true });
    }
  };

  const today = getLocalDateString();

  const handleInlineAddCategory = async () => {
    setInlineCategoryError(null);
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setInlineCategoryError("Enter a category name.");
      return;
    }
    try {
      await createCategory({
        name: trimmed,
        type,
        icon: newCategoryIcon,
      });
      setValue("category", trimmed, { shouldValidate: true });
      setNewCategoryName("");
      setIsAddingCategory(false);
    } catch (err) {
      setInlineCategoryError(err instanceof Error ? err.message : "Failed to create category.");
    }
  };

  const handleInlineAddPayment = async () => {
    setInlinePaymentError(null);
    const trimmed = newPaymentName.trim();
    if (!trimmed) {
      setInlinePaymentError("Enter a payment method name.");
      return;
    }
    try {
      await createPaymentMethod({ name: trimmed, icon: "wallet" });
      setValue("paymentMethod", trimmed, { shouldValidate: true });
      setNewPaymentName("");
      setIsAddingPayment(false);
    } catch (err) {
      setInlinePaymentError(err instanceof Error ? err.message : "Failed to add payment method.");
    }
  };

  const onSubmit = async (data: TransactionInput) => {
    try {
      if (isEditMode && editingTransaction) {
        await updateTransaction({
          id: editingTransaction._id,
          ...data,
        });
      } else {
        await addTransaction(data);
      }
      reset();
      setEditingTransaction(null);
      setIsConverterOpen(false);
      setForeignAmount("");
      setCustomRateOverride("");
      setAddTransactionModalOpen(false);
    } catch (error) {
      console.error(error);
    }
  };

  const mapImportReasonToMessage = (reason: string): string => {
    if (reason === "unsupported_type") return im.ERR_UNSUPPORTED_TYPE;
    if (reason === "file_too_large") return im.ERR_FILE_TOO_LARGE;
    return im.ERR_UNREADABLE;
  };

  const handleSingleReceiptScan = async (file: File | undefined) => {
    if (!file) return;
    setImportErrorText(null);
    setReceiptPrefillNotice(null);

    const compressed = await compressImageForImport(file);
    if (!compressed.ok) {
      setImportErrorText(mapImportReasonToMessage(compressed.reason));
      return;
    }

    setImportProgressText(im.STATUS_EXTRACTING_RECEIPT);
    try {
      const ocrText = await recognizeImageTextLocally(file);
      const item = parseReceiptOcrText(ocrText, {
        availableCategories: categories.map((c) => c.value),
        availablePaymentMethods: paymentMethods,
        defaultPaymentMethod: paymentMethods[0],
      });

      if (!item.title && item.amount <= 0) {
        setImportErrorText(im.ERR_UNREADABLE);
        return;
      }

      setValue("type", item.type, { shouldValidate: true });
      if (item.title) setValue("title", item.title, { shouldValidate: true });
      if (item.amount > 0) setValue("amount", item.amount, { shouldValidate: true });
      if (item.date) setValue("date", item.date, { shouldValidate: true });
      setValue("category", item.category || "", { shouldValidate: false });
      if (item.paymentMethod) {
        setValue("paymentMethod", item.paymentMethod, { shouldValidate: true });
      }
      if (item.note) {
        setValue("note", item.note, { shouldValidate: true });
      }

      setReceiptUncertainFields(item.uncertainFields ?? []);
      setReceiptPrefillNotice(im.STATUS_RECEIPT_PREFILLED);
    } catch {
      setImportErrorText(im.ERR_UNREADABLE);
    } finally {
      setImportProgressText(null);
    }
  };

  const handleMultiOrStatementImport = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setImportErrorText(null);
    setReceiptPrefillNotice(null);

    if (files.length === 1 && files[0].type.startsWith("image/")) {
      await handleSingleReceiptScan(files[0]);
      return;
    }

    const collectedRows: ParsedStatementRow[] = [];
    const collectedRawLines: RawStatementLineInfo[] = [];
    const collectedPdfFiles: Record<string, File> = {};
    let detectedCsvSource: {
      table: ParsedCsvTable;
      mapping: CsvColumnMapping;
    } | null = null;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const lowerName = f.name.toLowerCase();
      const mime = (f.type || "").toLowerCase();

      const isCsv = mime === "text/csv" || lowerName.endsWith(".csv");
      const isPdf = mime === "application/pdf" || lowerName.endsWith(".pdf");
      const isImg = mime.startsWith("image/");

      if (!isCsv && !isPdf && !isImg) {
        setImportErrorText(im.ERR_UNSUPPORTED_TYPE);
        setImportProgressText(null);
        return;
      }

      if (f.size > MAX_RAW_IMAGE_BYTES) {
        setImportErrorText(im.ERR_FILE_TOO_LARGE);
        setImportProgressText(null);
        return;
      }

      if (isCsv) {
        const text = await f.text();
        const table = parseStatementCsv(text);
        const mapping = detectColumnMapping(table.headers);
        const defaultPm = paymentMethods.includes("GCash")
          ? "GCash"
          : paymentMethods[0] ?? "";
        const parsedRows = applyColumnMappingToRows(table.rows, mapping, {
          defaultPaymentMethod: defaultPm,
          availableCategories: categories.map((c) => c.value),
        });
        if (parsedRows.length === 0) {
          setImportErrorText(im.ERR_UNREADABLE);
          return;
        }
        detectedCsvSource = { table, mapping };
        const rawCsvLines =
          table.rawLines ??
          text
            .replace(/\r\n/g, "\n")
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean);
        const headerIdx = table.headerLineIndex ?? 0;
        const baseRowOffset = collectedRows.length;
        let dataRowCounter = 0;
        rawCsvLines.forEach((lineText, idx) => {
          const isHeaderLine = idx <= headerIdx;
          const isMatchedRow = !isHeaderLine && dataRowCounter < parsedRows.length;
          const matchedIdx = isMatchedRow ? baseRowOffset + dataRowCounter : undefined;
          if (!isHeaderLine) dataRowCounter++;
          collectedRawLines.push({
            lineNumber: collectedRawLines.length + 1,
            text: lineText,
            status: isHeaderLine ? "header" : isMatchedRow ? "matched" : "unmatched",
            matchedRowIndex: matchedIdx,
          });
        });
        collectedRows.push(...parsedRows);
      } else if (isPdf) {
        setImportProgressText(
          im.STATUS_EXTRACTING_STATEMENT.replace("{current}", String(i + 1)).replace(
            "{total}",
            String(files.length)
          )
        );
        try {
          let extractedLinesForPdf: RawStatementLineInfo[] = [];
          const pdfRows = await extractPdfStatementRows(f, {
            availableCategories: categories.map((c) => c.value),
            availablePaymentMethods: paymentMethods,
            defaultPaymentMethod: paymentMethods.includes("GCash")
              ? "GCash"
              : paymentMethods[0],
            onRawLinesExtracted: (lines) => {
              extractedLinesForPdf = lines;
            },
            onPageProgress: (pageCur, pageTot) => {
              setImportProgressText(
                im.STATUS_EXTRACTING_STATEMENT.replace(
                  "{current}",
                  String(pageCur)
                ).replace("{total}", String(pageTot))
              );
            },
          });
          if (pdfRows.length === 0) {
            setImportErrorText(im.ERR_UNREADABLE);
            setImportProgressText(null);
            return;
          }
          const lineOffset = collectedRawLines.length;
          const rowOffset = collectedRows.length;
          const sourceId = `pdf-${i}-${f.name}`;
          collectedPdfFiles[sourceId] = f;
          collectedRawLines.push(
            ...extractedLinesForPdf.map((l) => ({
              ...l,
              sourceId,
              lineNumber: l.lineNumber + lineOffset,
              matchedRowIndex:
                l.matchedRowIndex !== undefined
                  ? l.matchedRowIndex + rowOffset
                  : undefined,
            }))
          );
          collectedRows.push(...pdfRows);
        } catch {
          setImportErrorText(im.ERR_UNREADABLE);
          setImportProgressText(null);
          return;
        }
      } else if (isImg) {
        setImportProgressText(
          im.STATUS_EXTRACTING_STATEMENT.replace("{current}", String(i + 1)).replace(
            "{total}",
            String(files.length)
          )
        );
        const compressed = await compressImageForImport(f);
        if (!compressed.ok) {
          setImportErrorText(mapImportReasonToMessage(compressed.reason));
          setImportProgressText(null);
          return;
        }
        try {
          const ocrText = await recognizeImageTextLocally(f);
          const detailed = parseStatementLinesWithMeta(ocrText.split(/\r?\n/), {
            availableCategories: categories.map((c) => c.value),
            availablePaymentMethods: paymentMethods,
            defaultPaymentMethod: paymentMethods[0],
          });
          if (detailed.rows.length > 0) {
            const lineOffset = collectedRawLines.length;
            const rowOffset = collectedRows.length;
            collectedRawLines.push(
              ...detailed.rawLines.map((l) => ({
                ...l,
                lineNumber: l.lineNumber + lineOffset,
                matchedRowIndex:
                  l.matchedRowIndex !== undefined
                    ? l.matchedRowIndex + rowOffset
                    : undefined,
              }))
            );
            collectedRows.push(...detailed.rows);
          } else {
            const single = parseReceiptOcrText(ocrText, {
              availableCategories: categories.map((c) => c.value),
              availablePaymentMethods: paymentMethods,
              defaultPaymentMethod: paymentMethods[0],
            });
            if (!single.title && single.amount <= 0) {
              setImportErrorText(im.ERR_UNREADABLE);
              setImportProgressText(null);
              return;
            }
            collectedRows.push(single);
          }
        } catch {
          setImportErrorText(im.ERR_UNREADABLE);
          setImportProgressText(null);
          return;
        }
      }
    }

    setImportProgressText(null);
    if (collectedRows.length > 0) {
      setCsvSourceState(detectedCsvSource);
      setStagedRawLines(collectedRawLines);
      setStagedPdfFiles(collectedPdfFiles);
      setStagedRows(collectedRows);
    }
  };

  const handleOpenStudio = (snapshot: {
    rows: ParsedStatementRow[];
    rawLines: RawStatementLineInfo[];
  }) => {
    useImportStudioStore.getState().setSession({
      rows: snapshot.rows,
      rawLines: snapshot.rawLines,
      files: stagedPdfFiles,
      categories,
      defaultPaymentMethod: paymentMethods.includes("GCash")
        ? "GCash"
        : (paymentMethods[0] ?? "GCash"),
    });
    // Hide the sheet without resetting the staged import, so it can be restored on return.
    setAddTransactionModalOpen(false);
  };

  const handleOpenChange = (open: boolean) => {
    setAddTransactionModalOpen(open);
    if (!open) {
      reset();
      setEditingTransaction(null);
      setAiSuggestion(null);
      setIsConverterOpen(false);
      setForeignAmount("");
      setCustomRateOverride("");
      setIsAddingCategory(false);
      setIsAddingPayment(false);
      setInlineCategoryError(null);
      setInlinePaymentError(null);
      setImportProgressText(null);
      setImportErrorText(null);
      setReceiptPrefillNotice(null);
      setReceiptUncertainFields([]);
      setStagedRows(null);
      setStagedRawLines([]);
      setStagedPdfFiles({});
      setCsvSourceState(null);
      setIsTransferMode(false);
      setTransferAmount("");
      setTransferNote("");
      setTransferError(null);
    }
  };

  return (
    <Dialog
      open={isAddTransactionModalOpen}
      onOpenChange={handleOpenChange}
      modal={Boolean(stagedRows)}
    >
      <DialogContent
        variant={stagedRows ? "center" : "drawer"}
        hideOverlayOnDesktop={!stagedRows}
        className={cn(
          "bg-surface p-0 overflow-hidden border-outline-variant/60 flex flex-col gap-0",
          stagedRows
            ? "max-h-[90dvh] rounded-t-2xl sm:rounded-2xl sm:max-w-4xl lg:max-w-5xl"
            : "sm:w-[440px]"
        )}
      >
        <DialogHeader className="px-5 pr-14 py-4 border-b border-outline-variant/50 flex flex-row justify-between items-center bg-surface-container-lowest">
          <DialogTitle className="font-h3 text-h3 text-on-surface">
            {stagedRows
              ? im.REVIEW_TITLE
              : isEditMode
                ? t.MODAL_TITLE_EDIT
                : t.MODAL_TITLE}
          </DialogTitle>
        </DialogHeader>

        {stagedRows ? (
          <StagedImportReview
            key={stagedRevision}
            initialRows={stagedRows}
            initialRawLines={stagedRawLines}
            csvSource={csvSourceState}
            progressText={importProgressText}
            categories={categories}
            paymentMethods={paymentMethods}
            onOpenStudio={handleOpenStudio}
            onBackToManual={() => {
              setStagedRows(null);
              setStagedRawLines([]);
              setStagedPdfFiles({});
              setCsvSourceState(null);
            }}
            onImportSuccess={() => {
              handleOpenChange(false);
            }}
          />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Quick Scan & Import Bar (Create mode only) */}
              {!isEditMode && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label-xs text-on-surface uppercase tracking-wider">
                      {im.SECTION_LABEL}
                    </span>
                    <span className="font-body-sm text-[11px] text-on-surface-variant">
                      {im.PRIVACY_BADGE}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => receiptCameraInputRef.current?.click()}
                      className="min-h-11 px-2.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-label-xs flex flex-col items-center justify-center gap-1 hover:border-primary/60 hover:bg-primary/5 transition-all"
                    >
                      <Camera className="w-4 h-4 text-primary" />
                      <span>{im.BTN_SCAN_RECEIPT}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => screenshotInputRef.current?.click()}
                      className="min-h-11 px-2.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-label-xs flex flex-col items-center justify-center gap-1 hover:border-primary/60 hover:bg-primary/5 transition-all"
                    >
                      <ImageIcon className="w-4 h-4 text-primary" />
                      <span>{im.BTN_UPLOAD_SCREENSHOT}</span>
                    </button>

                    <button
                      ref={statementImportButtonRef}
                      type="button"
                      onClick={() => statementFileInputRef.current?.click()}
                      className={cn(
                        "min-h-11 px-2.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-label-xs flex flex-col items-center justify-center gap-1 hover:border-primary/60 hover:bg-primary/5 transition-all",
                        transactionModalInitialMode === "import" &&
                          "ring-2 ring-primary/40 border-primary"
                      )}
                    >
                      <FileSpreadsheet className="w-4 h-4 text-primary" />
                      <span>{im.BTN_IMPORT_STATEMENT}</span>
                    </button>
                  </div>

                  {/* Hidden File Inputs */}
                  <input
                    ref={receiptCameraInputRef}
                    data-testid="receipt-camera-input"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      void handleSingleReceiptScan(f);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={screenshotInputRef}
                    data-testid="screenshot-gallery-input"
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleMultiOrStatementImport(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={statementFileInputRef}
                    data-testid="statement-file-input"
                    type="file"
                    accept=".csv,text/csv,application/pdf,.pdf,image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleMultiOrStatementImport(e.target.files);
                      e.target.value = "";
                    }}
                  />

                  {importProgressText && (
                    <p
                      role="status"
                      className="font-label-xs text-xs text-primary bg-primary/10 border border-primary/20 rounded-lg p-2"
                    >
                      {importProgressText}
                    </p>
                  )}

                  {importErrorText && (
                    <p
                      role="alert"
                      className="font-body-sm text-xs text-error bg-error-container/40 border border-error/40 rounded-lg p-2.5"
                    >
                      {importErrorText}
                    </p>
                  )}

                  {receiptPrefillNotice && (
                    <p
                      role="status"
                      className="font-body-sm text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5"
                    >
                      {receiptPrefillNotice}
                    </p>
                  )}
                </div>
              )}

              {/* Segmented Toggle */}
              <div className="flex p-1 bg-surface-container rounded-lg border border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => { setIsTransferMode(false); setValue("type", "expense"); setValue("category", ""); setAiSuggestion(null); }}
                  className={cn("flex-1 min-h-11 py-2 text-center rounded-md font-label-md transition-all", !isTransferMode && type === "expense" ? "bg-primary text-on-primary shadow-sm" : "text-secondary hover:text-on-surface")}
                >
                  {t.TYPE_EXPENSE}
                </button>
                <button
                  type="button"
                  onClick={() => { setIsTransferMode(false); setValue("type", "income"); setValue("category", ""); setAiSuggestion(null); }}
                  className={cn("flex-1 min-h-11 py-2 text-center rounded-md font-label-md transition-all", !isTransferMode && type === "income" ? "bg-primary text-on-primary shadow-sm" : "text-secondary hover:text-on-surface")}
                >
                  {t.TYPE_INCOME}
                </button>
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsTransferMode(true);
                      setTransferError(null);
                      if (paymentMethods.length >= 2) {
                        setTransferFrom(paymentMethods[0]);
                        setTransferTo(paymentMethods[1]);
                      }
                    }}
                    className={cn("flex-1 min-h-11 py-2 text-center rounded-md font-label-md transition-all", isTransferMode ? "bg-primary text-on-primary shadow-sm" : "text-secondary hover:text-on-surface")}
                  >
                    {t.TYPE_TRANSFER}
                  </button>
                )}
              </div>

              {isTransferMode && !isEditMode ? (
                <div className="space-y-4 py-2">
                  {transferError && (
                    <p role="alert" className="text-error font-body-sm bg-error-container/30 px-3 py-2 rounded-lg">
                      {transferError}
                    </p>
                  )}
                  <div className="space-y-1">
                    <label htmlFor="transfer-amount" className="font-label-md text-on-surface">
                      {t.LABEL_AMOUNT} (₱)
                    </label>
                    <input
                      id="transfer-amount"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-currency text-lg text-on-surface tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="transfer-from" className="font-label-md text-on-surface">
                        {t.LABEL_FROM_WALLET}
                      </label>
                      <select
                        id="transfer-from"
                        value={transferFrom}
                        onChange={(e) => setTransferFrom(e.target.value)}
                        className="w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                      >
                        {paymentMethods.map((pm) => (
                          <option key={pm} value={pm}>{pm}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="transfer-to" className="font-label-md text-on-surface">
                        {t.LABEL_TO_WALLET}
                      </label>
                      <select
                        id="transfer-to"
                        value={transferTo}
                        onChange={(e) => setTransferTo(e.target.value)}
                        className="w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                      >
                        {paymentMethods.map((pm) => (
                          <option key={pm} value={pm}>{pm}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="transfer-date" className="font-label-md text-on-surface">
                      {t.LABEL_DATE}
                    </label>
                    <input
                      id="transfer-date"
                      type="date"
                      max={today}
                      value={transferDate}
                      onChange={(e) => setTransferDate(e.target.value)}
                      className="w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="transfer-note" className="font-label-md text-on-surface">
                      {t.LABEL_NOTE}
                    </label>
                    <input
                      id="transfer-note"
                      type="text"
                      maxLength={150}
                      value={transferNote}
                      onChange={(e) => setTransferNote(e.target.value)}
                      placeholder="e.g. Cash-in to GCash"
                      className="w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isSubmittingTransfer}
                    onClick={async () => {
                      setTransferError(null);
                      const amt = parseFloat(transferAmount);
                      if (!Number.isFinite(amt) || amt <= 0) {
                        setTransferError("Enter a valid transfer amount greater than ₱0.");
                        return;
                      }
                      if (transferFrom.trim().toLowerCase() === transferTo.trim().toLowerCase()) {
                        setTransferError(t.ERROR_SAME_WALLET);
                        return;
                      }
                      setIsSubmittingTransfer(true);
                      try {
                        await createTransfer({
                          fromPaymentMethod: transferFrom,
                          toPaymentMethod: transferTo,
                          amount: amt,
                          date: transferDate,
                          note: transferNote.trim() || undefined,
                        });
                        handleOpenChange(false);
                      } catch (err) {
                        setTransferError(err instanceof Error ? err.message : "Failed to record transfer.");
                      } finally {
                        setIsSubmittingTransfer(false);
                      }
                    }}
                    className="w-full min-h-11 py-3.5 bg-primary text-on-primary rounded-xl font-label-md shadow-sm hover:bg-primary-container transition-colors disabled:opacity-50"
                  >
                    {isSubmittingTransfer ? t.BTN_SAVING : t.BTN_SAVE_TRANSFER}
                  </button>
                </div>
              ) : (
                <>

              {/* Amount Input (Peso) + Foreign Currency Converter Toggle */}
              <div className="flex flex-col items-center justify-center py-2 space-y-2">
                <p className="font-label-xs text-secondary uppercase tracking-wider">{t.LABEL_AMOUNT}</p>
                <div className="flex items-center justify-center gap-1 text-on-surface relative">
                  <span className="font-currency text-display text-primary">{t.CURRENCY_SYMBOL}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Amount in PHP"
                    {...register("amount", {
                      setValueAs: (v) => {
                        if (typeof v === "number") return v;
                        if (!v) return undefined;
                        const cleaned = String(v).replace(/,/g, "").trim();
                        const parsed = parseFloat(cleaned);
                        return isNaN(parsed) ? undefined : parsed;
                      },
                    })}
                    className="w-full text-center font-currency text-display text-on-surface bg-transparent border-none focus:outline-none focus:ring-0 rounded-lg max-w-[200px] caret-primary"
                    placeholder={t.PLACEHOLDER_AMOUNT}
                  />
                  <span className="font-currency text-display invisible pointer-events-none" aria-hidden="true">{t.CURRENCY_SYMBOL}</span>
                </div>
                {errors.amount && <span className="text-error font-body-sm">{errors.amount.message}</span>}

                <button
                  type="button"
                  onClick={() => void handleToggleConverter()}
                  className="min-h-11 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/50 text-primary font-label-xs flex items-center gap-1.5 hover:bg-surface-container transition-colors"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  {isConverterOpen ? t.BTN_HIDE_CONVERTER : t.BTN_CONVERT_CURRENCY}
                </button>

                {isConverterOpen && (
                  <div className="w-full mt-2 p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 space-y-3 text-left">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label htmlFor="foreign-currency-select" className="font-label-xs text-on-surface-variant block mb-1">
                          {t.LABEL_FOREIGN_CURRENCY}
                        </label>
                        <select
                          id="foreign-currency-select"
                          aria-label={t.LABEL_FOREIGN_CURRENCY}
                          value={foreignCurrency}
                          onChange={(e) => {
                            const nextCode = e.target.value;
                            setForeignCurrency(nextCode);
                            setCustomRateOverride("");
                            const nextRate = activeRatesMap?.[nextCode];
                            const num = parseFloat(foreignAmount);
                            if (nextRate && !isNaN(num) && num > 0) {
                              setValue("amount", Math.round(num * nextRate * 100) / 100, {
                                shouldValidate: true,
                              });
                            }
                          }}
                          className="w-full min-h-11 px-2.5 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg font-label-md text-on-surface"
                        >
                          {FOREIGN_CURRENCIES.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="foreign-amount-input" className="font-label-xs text-on-surface-variant block mb-1">
                          {t.LABEL_FOREIGN_AMOUNT}
                        </label>
                        <input
                          id="foreign-amount-input"
                          aria-label={t.LABEL_FOREIGN_AMOUNT}
                          type="number"
                          step="any"
                          min="0"
                          value={foreignAmount}
                          onChange={(e) => handleForeignAmountChange(e.target.value)}
                          placeholder="e.g. 50"
                          className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                        />
                      </div>
                    </div>

                    {defaultRateForCurrency !== null ? (
                      <div className="flex items-center justify-between text-xs text-on-surface-variant">
                        <span>
                          {t.CONVERTER_RATE_INFO
                            .replace("{code}", foreignCurrency)
                            .replace("{rate}", String(effectiveRate ?? defaultRateForCurrency))
                            .replace("{date}", activeRateDate)}
                        </span>
                        {convertedPhpAmount !== null && (
                          <span className="font-label-md text-primary">
                            = ₱{convertedPhpAmount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p role="status" className="font-body-sm text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                        {t.CONVERTER_OFFLINE_MSG}
                      </p>
                    )}

                    {(isRateOffline || defaultRateForCurrency === null || customRateOverride !== "") && (
                      <div>
                        <label htmlFor="custom-rate-input" className="font-label-xs text-on-surface-variant block mb-1">
                          {t.LABEL_CUSTOM_RATE.replace("{code}", foreignCurrency)}
                        </label>
                        <input
                          id="custom-rate-input"
                          aria-label={t.LABEL_CUSTOM_RATE.replace("{code}", foreignCurrency)}
                          type="number"
                          step="any"
                          min="0"
                          value={customRateOverride}
                          onChange={(e) => handleCustomRateChange(e.target.value)}
                          placeholder="e.g. 58.50"
                          className="w-full min-h-11 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Title Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="tx-title-input" className="font-label-md text-on-surface">{t.LABEL_TITLE}</label>
                  {receiptUncertainFields.includes("title") && (
                    <span className="font-label-xs text-xs text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      {im.FIELD_UNCERTAIN_HINT}
                    </span>
                  )}
                </div>
                <input
                  id="tx-title-input"
                  {...register("title")}
                  className={cn(
                    "w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary font-body-sm text-on-surface transition-all",
                    receiptUncertainFields.includes("title")
                      ? "border-warning bg-tertiary-fixed/25"
                      : "border-outline-variant"
                  )}
                  type="text"
                  placeholder={type === "expense" ? t.PLACEHOLDER_TITLE_EXPENSE : t.PLACEHOLDER_TITLE_INCOME}
                />
                {errors.title && <span className="text-error font-body-sm block">{errors.title.message}</span>}
              </div>

              {/* Category Grid */}
              <div className="space-y-3">
                <div className="flex justify-between items-end">
                  <div className="flex items-center gap-2">
                    <label className="font-label-md text-on-surface">{t.LABEL_CATEGORY}</label>
                    {receiptUncertainFields.includes("category") && (
                      <span className="font-label-xs text-xs text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                        {im.FIELD_UNCERTAIN_HINT}
                      </span>
                    )}
                  </div>
                  {trimmedNote.length > 5 && aiSuggestion && aiSuggestion !== category && (
                    <button
                      type="button"
                      onClick={() => setValue("category", aiSuggestion, { shouldValidate: true })}
                      className="bg-primary-container/20 text-primary-container px-3 py-1 rounded-full flex items-center gap-1.5 border border-primary-container/30 hover:bg-primary-container/40 active:scale-95 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                      <span className="font-label-xs">{t.AI_SUGGESTION_LABEL} {categories.find(c => c.value === aiSuggestion)?.label || aiSuggestion} ({t.AI_SUGGESTION_ACTION})</span>
                    </button>
                  )}
                </div>

                <div className={cn("grid gap-2", type === "expense" ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
                  {categories.map((cat) => {
                    const Icon = ICON_MAP[cat.icon as keyof typeof ICON_MAP] ?? MoreHorizontal;
                    const isSelected = category === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setValue("category", cat.value, { shouldValidate: true })}
                        className={cn(
                          "flex flex-col items-center justify-center min-h-11 p-2.5 sm:p-3 rounded-xl border transition-all min-w-0",
                          isSelected
                            ? "border-2 border-primary bg-primary/10 text-primary shadow-sm"
                            : "border-outline-variant bg-surface-container-lowest text-secondary hover:border-primary/50 hover:bg-primary/5"
                        )}
                      >
                        <Icon className="mb-1 w-5 h-5 shrink-0" />
                        <span className="font-label-xs truncate max-w-full">{cat.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory((prev) => !prev);
                      setInlineCategoryError(null);
                    }}
                    className="flex flex-col items-center justify-center min-h-11 p-3 rounded-xl border border-dashed border-primary/60 bg-primary/5 text-primary hover:bg-primary/10 transition-all"
                  >
                    <Plus className="mb-1 w-5 h-5" />
                    <span className="font-label-xs">{t.BTN_NEW_CATEGORY}</span>
                  </button>
                </div>

                {isAddingCategory && (
                  <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 space-y-3">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={t.INLINE_CATEGORY_NAME_PLACEHOLDER}
                      maxLength={50}
                      className="w-full min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORY_ICON_OPTIONS.slice(0, 12).map((opt) => {
                        const OptIcon = ICON_MAP[opt.value];
                        const selected = newCategoryIcon === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setNewCategoryIcon(opt.value)}
                            aria-label={opt.label}
                            className={cn(
                              "w-9 h-9 rounded-lg flex items-center justify-center border transition-all",
                              selected
                                ? "border-primary bg-primary/15 text-primary"
                                : "border-transparent bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant"
                            )}
                          >
                            <OptIcon className="w-4 h-4" />
                          </button>
                        );
                      })}
                    </div>
                    {inlineCategoryError && (
                      <p className="text-error font-label-xs">{inlineCategoryError}</p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingCategory(false);
                          setInlineCategoryError(null);
                        }}
                        className="px-3 py-1.5 rounded-lg font-label-xs text-on-surface-variant hover:bg-surface-container"
                      >
                        {t.INLINE_BTN_CANCEL}
                      </button>
                      <button
                        type="button"
                        onClick={handleInlineAddCategory}
                        className="px-3 py-1.5 rounded-lg font-label-xs bg-primary text-on-primary hover:bg-primary-container"
                      >
                        {t.INLINE_BTN_ADD}
                      </button>
                    </div>
                  </div>
                )}

                {errors.category && <span className="text-error font-body-sm block">{errors.category.message}</span>}
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="paymentMethod" className="font-label-md text-on-surface whitespace-nowrap">
                        {t.LABEL_PAYMENT_METHOD}
                      </label>
                      {receiptUncertainFields.includes("paymentMethod") && (
                        <span className="font-label-xs text-[11px] text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                          {im.FIELD_UNCERTAIN_HINT}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingPayment((prev) => !prev);
                        setInlinePaymentError(null);
                      }}
                      className="font-label-xs text-primary hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {isAddingPayment ? t.INLINE_BTN_CANCEL : t.BTN_NEW_PAYMENT_METHOD}
                    </button>
                  </div>

                  {isAddingPayment ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newPaymentName}
                          onChange={(e) => setNewPaymentName(e.target.value)}
                          placeholder={t.INLINE_PAYMENT_NAME_PLACEHOLDER}
                          maxLength={50}
                          autoFocus
                          className="flex-1 min-h-11 px-3 py-2 bg-surface-container-lowest border border-primary/50 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-body-sm text-on-surface"
                        />
                        <button
                          type="button"
                          onClick={handleInlineAddPayment}
                          className="min-h-11 px-4 rounded-xl font-label-xs font-bold bg-primary text-on-primary hover:bg-primary-container transition-colors cursor-pointer"
                        >
                          {t.INLINE_BTN_ADD}
                        </button>
                      </div>
                      {inlinePaymentError && (
                        <p className="text-error font-label-xs">{inlinePaymentError}</p>
                      )}
                    </div>
                  ) : (
                    <select
                      id="paymentMethod"
                      {...register("paymentMethod")}
                      className={cn(
                        "w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-body-sm text-on-surface appearance-none",
                        receiptUncertainFields.includes("paymentMethod")
                          ? "border-warning bg-tertiary-fixed/25"
                          : "border-outline-variant"
                      )}
                    >
                      <option value="" disabled>{t.PLACEHOLDER_SELECT}</option>
                      {paymentMethods.map((pm) => (
                        <option key={pm} value={pm}>{pm}</option>
                      ))}
                    </select>
                  )}
                  {errors.paymentMethod && (
                    <span className="text-error font-body-sm block">{errors.paymentMethod.message}</span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-label-md text-on-surface">{t.LABEL_DATE}</label>
                    {receiptUncertainFields.includes("date") && (
                      <span className="font-label-xs text-[11px] text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                        {im.FIELD_UNCERTAIN_HINT}
                      </span>
                    )}
                  </div>
                  <input
                    {...register("date")}
                    type="date"
                    max={today}
                    className={cn(
                      "w-full min-h-11 px-3 py-2.5 bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary font-body-sm text-on-surface transition-all",
                      receiptUncertainFields.includes("date")
                        ? "border-warning bg-tertiary-fixed/25"
                        : "border-outline-variant"
                    )}
                  />
                  {errors.date && <span className="text-error font-body-sm block">{errors.date.message}</span>}
                </div>
              </div>

              {/* Note Textarea */}
              <div className="space-y-1">
                <label className="font-label-md text-on-surface flex justify-between">
                  {t.LABEL_NOTE.split(' ')[0]} <span className="text-outline font-normal">Optional</span>
                </label>
                <textarea
                  {...register("note")}
                  className="w-full px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary font-body-sm text-on-surface placeholder-outline-variant transition-all resize-none"
                  placeholder={t.PLACEHOLDER_NOTE}
                  rows={2}
                  maxLength={150}
                ></textarea>
                <div className="flex justify-end">
                  <span className={cn("font-label-xs", (note?.length || 0) >= 150 ? "text-error" : "text-outline")}>
                    {note?.length || 0}/150
                  </span>
                </div>
                {errors.note && <span className="text-error font-body-sm block">{errors.note.message}</span>}
              </div>
                </>
              )}
            </div>

            {!isTransferMode && (
              <div className="p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 border-t border-outline-variant/50 bg-surface-container-lowest rounded-b-2xl mt-auto">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-11 py-3.5 bg-primary text-on-primary rounded-xl font-label-md shadow-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                >
                  <span className="material-symbols-outlined text-[20px]">check_circle</span>
                  {isSubmitting
                    ? t.BTN_SAVING
                    : isEditMode
                      ? t.BTN_SAVE_EDIT
                      : t.BTN_SAVE}
                </button>
              </div>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
