"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useImportStudioStore, StudioSession } from "@/store/import-studio-store";
import { useUIStore } from "@/store/ui-store";
import { StatementPdfViewer } from "@/components/transactions/statement-pdf-viewer";
import { StatementLineList } from "@/components/transactions/statement-line-list";
import { RegexSandboxCard } from "@/components/transactions/regex-sandbox-card";
import { RuleLiveMatches } from "@/components/transactions/rule-live-matches";
import { useRuleBuilder } from "@/components/transactions/use-rule-builder";
import { mapMatchedLines } from "@/lib/import/staged-import-utils";
import { saveCustomStatementPreset } from "@/lib/import/statement-presets";
import { formatCurrency } from "@/lib/formatters";
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/ui/status-pill";
import {
  ArrowLeft,
  Check,
  MousePointerClick,
  ZoomIn,
  ZoomOut,
  Scan,
  X,
  Sparkles,
} from "lucide-react";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

export default function StatementStudioPage() {
  const session = useImportStudioStore((s) => s.session);

  if (!session) {
    return (
      <div className="max-w-md mx-auto text-center space-y-3 py-20">
        <h1 className="font-h2 text-xl text-on-surface">{t.STUDIO_NO_SESSION_TITLE}</h1>
        <p className="font-body-sm text-sm text-on-surface-variant">
          {t.STUDIO_NO_SESSION_DESC}
        </p>
        <Link
          href="/dashboard/transactions"
          className={buttonVariants({ className: "min-h-10 px-4" })}
        >
          {t.STUDIO_NO_SESSION_CTA}
        </Link>
      </div>
    );
  }

  return <StudioWorkspace session={session} />;
}

function StudioWorkspace({ session }: { session: StudioSession }) {
  const router = useRouter();
  const setResult = useImportStudioStore((s) => s.setResult);
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);

  const [rows, setRows] = useState(session.rows);
  const [rawLines, setRawLines] = useState(session.rawLines);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [zoom, setZoom] = useState(1);
  const [inspectedIndex, setInspectedIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Start with no floating card open unless there is an unrecorded line waiting
  const builder = useRuleBuilder({
    rawLines,
    defaultPaymentMethod: session.defaultPaymentMethod,
    initialFlaggedIndex: (() => {
      const idx = session.rawLines.findIndex((l) => l.status === "unmatched");
      return idx === -1 ? null : idx;
    })(),
  });

  // Ctrl/Cmd + scroll zooms the document instead of the whole browser page.
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => clampZoom(z + (e.deltaY < 0 ? 0.1 : -0.1)));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  // Escape closes the floating Notion inspector card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectedIndex(null);
        builder.resetSelection();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [builder]);

  const pdfSources = useMemo(() => {
    const ids = new Set<string>();
    rawLines.forEach((l) => {
      if (l.sourceId && l.geometry) ids.add(l.sourceId);
    });
    return Array.from(ids)
      .filter((id) => session.files[id])
      .map((id) => ({ sourceId: id, file: session.files[id] }));
  }, [rawLines, session.files]);

  const unmatchedCount = useMemo(
    () => rawLines.filter((l) => l.status === "unmatched").length,
    [rawLines]
  );
  const inspectedLine =
    inspectedIndex !== null ? (rawLines[inspectedIndex] ?? null) : null;
  const inspectedRow =
    inspectedLine?.matchedRowIndex !== undefined
      ? rows[inspectedLine.matchedRowIndex]
      : undefined;

  const isFloatingPanelOpen = Boolean(inspectedLine || builder.inducedRule);

  // Clicking any line opens the floating Notion card on the right
  const handleSelectLine = (index: number) => {
    if (rawLines[index]?.status === "matched") {
      builder.resetSelection();
      setInspectedIndex(index);
      return;
    }
    setInspectedIndex(null);
    builder.flagLine(index);
  };

  const handleCloseFloatingPanel = () => {
    setInspectedIndex(null);
    setIsSavingPreset(false);
    builder.resetSelection();
  };

  const handleCapture = () => {
    const capture = builder.buildCapture();
    if (!capture) return;
    const startIdx = rows.length;
    setRows((prev) => [...prev, ...capture.rows]);
    setRawLines((prev) => mapMatchedLines(prev, capture.lineNumbers, startIdx));
    setInspectedIndex(null);
    setNotice(
      t.STUDIO_CAPTURED_NOTICE.replace("{count}", String(capture.rows.length))
    );
    builder.resetSelection();
  };

  const handleSavePreset = () => {
    const name = presetName.trim();
    if (!name) return;
    saveCustomStatementPreset({
      name,
      fileType: pdfSources.length > 0 ? "pdf" : "image",
      customRegex: builder.activeRegex || undefined,
    });
    setPresetName("");
    setIsSavingPreset(false);
    setNotice(`Saved preset "${name}".`);
  };

  const handleDone = () => {
    setResult({ rows, rawLines });
    setAddTransactionModalOpen(true);
    router.push("/dashboard/transactions");
  };

  return (
    <div className="flex flex-col gap-3 relative" data-testid="statement-studio-page">
      {/* Compact Notion Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleDone}
            className="min-h-9 px-2.5 py-1.5 rounded-lg border border-outline-variant/60 bg-surface-container-lowest font-label-xs text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.STUDIO_BACK_TO_REVIEW}
          </button>
          <div className="min-w-0">
            <h1 className="font-h2 text-lg sm:text-xl text-on-surface tracking-tight truncate">
              {t.STUDIO_TITLE}
            </h1>
            <p className="font-body-sm text-xs text-on-surface-variant truncate hidden sm:block">
              {unmatchedCount === 0
                ? t.STUDIO_ALL_IMPORTED_TITLE
                : t.STUDIO_SUBTITLE}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="h-8 px-3 rounded-full bg-surface-container text-on-surface font-label-xs text-xs"
          >
            {t.STUDIO_ROWS_SO_FAR.replace("{count}", String(rows.length))}
          </Badge>
          <Button
            type="button"
            onClick={handleDone}
            className="min-h-9 h-9 px-4 rounded-lg bg-primary text-on-primary font-label-md text-xs sm:text-sm hover:bg-primary-container"
          >
            <Check className="w-4 h-4" />
            {t.STUDIO_DONE}
          </Button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-lg bg-primary/10 border border-primary/25 text-primary font-body-sm text-xs flex items-center justify-between"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-primary/70 hover:text-primary"
            aria-label={t.BTN_DISMISS}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Full-Width Document Canvas with Floating Notion Overlay Card on Click */}
      <div className="relative w-full">
        <section
          aria-label={t.STUDIO_DOC_PREVIEW_HEADING}
          className="w-full rounded-xl border border-outline-variant/60 bg-surface-container-low/40 overflow-hidden shadow-2xs"
        >
          {/* Sticky Document Bar: Legend Pills + Hint + Zoom Controls */}
          <div className="px-4 py-2 border-b border-outline-variant/40 bg-surface-container-lowest flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-label-xs">
              <span className="font-semibold text-on-surface uppercase tracking-wider mr-1">
                {t.STUDIO_DOC_PREVIEW_HEADING}
              </span>
              <StatusPill tone="positive" size="xs" className="rounded px-2 py-0.5 text-[11px]">
                {t.STUDIO_LEGEND_IMPORTED}
              </StatusPill>
              <StatusPill tone="warning" size="xs" className="rounded px-2 py-0.5 text-[11px]">
                {t.STUDIO_LEGEND_RULE}
              </StatusPill>
              <StatusPill
                tone="warning"
                size="xs"
                className="rounded px-2 py-0.5 text-[11px] bg-transparent text-on-surface border-dashed border-tertiary/60"
              >
                {t.STUDIO_LEGEND_UNRECORDED}
              </StatusPill>
              <span className="px-2 py-0.5 rounded bg-primary/10 text-primary ring-1 ring-primary">
                {t.STUDIO_LEGEND_SELECTED}
              </span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-label-xs text-on-surface-variant">
                <MousePointerClick className="w-3.5 h-3.5 text-primary" />
                Click any line to inspect or build a rule · {t.STUDIO_ZOOM_HINT}
              </span>

              {/* Zoom controls */}
              <div className="flex items-center gap-1" role="group" aria-label="Zoom">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={t.STUDIO_ZOOM_OUT}
                  disabled={zoom <= MIN_ZOOM}
                  onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
                  className="min-h-8 min-w-8"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <span
                  data-testid="studio-zoom-level"
                  className="min-w-11 text-center font-label-xs text-xs tabular-nums text-on-surface"
                >
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={t.STUDIO_ZOOM_IN}
                  disabled={zoom >= MAX_ZOOM}
                  onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
                  className="min-h-8 min-w-8"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.STUDIO_ZOOM_RESET}
                  onClick={() => setZoom(1)}
                  className="min-h-8 min-w-8"
                >
                  <Scan className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Full-screen scrollable PDF / Document viewport */}
          <div
            ref={scrollRef}
            data-testid="studio-scroll-area"
            className="p-3 sm:p-5 h-[calc(100dvh-14.5rem)] sm:h-[calc(100vh-11.5rem)] min-h-[420px] sm:min-h-[520px] overflow-auto"
          >
            {pdfSources.length > 0 ? (
              <StatementPdfViewer
                sources={pdfSources}
                rawLines={rawLines}
                flaggedLineIndex={builder.flaggedLineIndex}
                flaggedTokens={builder.flaggedTokens}
                matchByLineIndex={builder.matchByLineIndex}
                onSelectLine={handleSelectLine}
                inspectedLineIndex={inspectedIndex}
                zoom={zoom}
              />
            ) : (
              <div className="space-y-3">
                <p className="font-body-sm text-xs text-on-surface-variant">
                  {t.STUDIO_TEXT_FALLBACK_NOTE}
                </p>
                <StatementLineList
                  rawLines={rawLines}
                  flaggedLineIndex={builder.flaggedLineIndex}
                  flaggedTokens={builder.flaggedTokens}
                  matchByLineIndex={builder.matchByLineIndex}
                  onFlagLine={handleSelectLine}
                  onSelectImportedLine={handleSelectLine}
                />
              </div>
            )}
          </div>
        </section>

        {/* Floating Notion-Style Popover Modal (Appears only when a line is clicked/active) */}
        {isFloatingPanelOpen && (
          <aside
            data-testid="floating-studio-inspector"
            aria-label={t.STUDIO_BUILDER_HEADING}
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-auto sm:right-6 sm:top-24 sm:bottom-auto z-50 sm:w-[400px] md:w-[430px] max-h-[68dvh] sm:max-h-[80vh] overflow-y-auto rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant/70 shadow-2xl p-3.5 sm:p-4 space-y-3 animate-in fade-in zoom-in-95 slide-in-from-bottom-3 sm:slide-in-from-right-4 duration-150"
          >
            <div className="sm:hidden w-10 h-1 bg-outline-variant/60 rounded-full mx-auto -mt-1 mb-1" />
            {inspectedLine ? (
              <div
                data-testid="imported-line-details"
                className="space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <StatusPill tone="positive" size="xs" className="text-[10px] uppercase tracking-wider">
                      {t.STUDIO_LEGEND_IMPORTED}
                    </StatusPill>
                    <h2 className="font-h3 text-base text-on-surface mt-1">
                      {t.STUDIO_IMPORTED_DETAIL_TITLE.replace(
                        "{row}",
                        String((inspectedLine.matchedRowIndex ?? 0) + 1)
                      )}
                    </h2>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.STUDIO_IMPORTED_DETAIL_CLOSE}
                    onClick={handleCloseFloatingPanel}
                    className="min-h-8 min-w-8"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <p className="font-mono text-xs text-on-surface-variant break-words p-2.5 rounded-lg bg-surface-container-low/70 border border-outline-variant/30">
                  {inspectedLine.text}
                </p>

                {inspectedRow && (
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs p-2.5 rounded-xl bg-surface-container-low/35 border border-outline-variant/30">
                    <div>
                      <dt className="text-on-surface-variant">Title</dt>
                      <dd className="font-medium text-on-surface truncate">{inspectedRow.title}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Amount</dt>
                      <dd className="font-currency font-semibold text-primary">
                        {formatCurrency(inspectedRow.amount, {
                          showDecimals: true,
                          showSign: true,
                          type: inspectedRow.type,
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Date</dt>
                      <dd className="text-on-surface">{inspectedRow.date}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Category</dt>
                      <dd className="text-on-surface">{inspectedRow.category || "None"}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Wallet</dt>
                      <dd className="text-on-surface">{inspectedRow.paymentMethod || "None"}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Type</dt>
                      <dd className="text-on-surface capitalize">{inspectedRow.type}</dd>
                    </div>
                  </dl>
                )}

                <p className="font-body-sm text-xs text-on-surface-variant">
                  {t.STUDIO_IMPORTED_DETAIL_HINT}
                </p>
              </div>
            ) : builder.inducedRule ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span className="font-label-xs text-xs font-semibold text-on-surface uppercase tracking-wider">
                      {t.STUDIO_BUILDER_HEADING}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.STUDIO_IMPORTED_DETAIL_CLOSE}
                    onClick={handleCloseFloatingPanel}
                    className="min-h-8 min-w-8"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <RegexSandboxCard
                  inducedRule={builder.inducedRule}
                  regexSource={builder.activeRegex}
                  onRegexChange={builder.setCustomRegex}
                  onChangeTokenRole={builder.changeTokenRole}
                  matches={builder.matches}
                  categories={session.categories}
                  previewOverride={builder.previewOverride}
                  onPreviewOverrideChange={builder.setPreviewOverride}
                  onApplyRule={handleCapture}
                  onSavePresetClick={() => setIsSavingPreset((prev) => !prev)}
                />

                {isSavingPreset && (
                  <div className="p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/60 flex items-center gap-2">
                    <input
                      type="text"
                      aria-label={t.PRESET_NEW_NAME_ARIA}
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder={t.PRESET_SAVE_PROMPT_PLACEHOLDER}
                      className="flex-1 min-h-9 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSavePreset}
                      className="min-h-9 px-3 rounded-lg bg-primary text-on-primary font-label-xs text-xs"
                    >
                      {t.BTN_CONFIRM_SAVE_PRESET}
                    </Button>
                  </div>
                )}

                <RuleLiveMatches
                  matches={builder.matches}
                  rawLines={rawLines}
                  previewOverride={builder.previewOverride}
                />
              </div>
            ) : null}
          </aside>
        )}
      </div>
    </div>
  );
}
