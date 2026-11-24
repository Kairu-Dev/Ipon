"use client";

import { useMemo, useState } from "react";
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
import { TRANSACTIONS_STRINGS as t } from "@/locale/transactions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, MousePointerClick, SlidersHorizontal, Wand2 } from "lucide-react";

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

const STEPS = [
  { icon: MousePointerClick, title: t.STUDIO_STEP_1_TITLE, desc: t.STUDIO_STEP_1_DESC },
  { icon: SlidersHorizontal, title: t.STUDIO_STEP_2_TITLE, desc: t.STUDIO_STEP_2_DESC },
  { icon: Wand2, title: t.STUDIO_STEP_3_TITLE, desc: t.STUDIO_STEP_3_DESC },
];

function StudioWorkspace({ session }: { session: StudioSession }) {
  const router = useRouter();
  const setResult = useImportStudioStore((s) => s.setResult);
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);

  const [rows, setRows] = useState(session.rows);
  const [rawLines, setRawLines] = useState(session.rawLines);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetName, setPresetName] = useState("");

  const builder = useRuleBuilder({
    rawLines,
    defaultPaymentMethod: session.defaultPaymentMethod,
    initialFlaggedIndex: (() => {
      const idx = session.rawLines.findIndex((l) => l.status === "unmatched");
      return idx === -1 ? null : idx;
    })(),
  });

  const pdfSources = useMemo(() => {
    const ids = new Set<string>();
    rawLines.forEach((l) => {
      if (l.sourceId && l.geometry) ids.add(l.sourceId);
    });
    return Array.from(ids)
      .filter((id) => session.files[id])
      .map((id) => ({ sourceId: id, file: session.files[id] }));
  }, [rawLines, session.files]);

  const handleCapture = () => {
    const capture = builder.buildCapture();
    if (!capture) return;
    const startIdx = rows.length;
    setRows((prev) => [...prev, ...capture.rows]);
    setRawLines((prev) => mapMatchedLines(prev, capture.lineNumbers, startIdx));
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
    <div className="flex flex-col gap-4" data-testid="statement-studio-page">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <button
            type="button"
            onClick={handleDone}
            className="min-h-9 -ml-2 px-2 rounded-md font-label-xs text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.STUDIO_BACK_TO_REVIEW}
          </button>
          <h1 className="font-h1 text-2xl text-on-surface tracking-tight">
            {t.STUDIO_TITLE}
          </h1>
          <p className="font-body-sm text-xs sm:text-sm text-on-surface-variant max-w-2xl">
            {t.STUDIO_SUBTITLE}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="h-7 px-3 rounded-full bg-surface-container text-on-surface font-label-xs text-xs"
          >
            {t.STUDIO_ROWS_SO_FAR.replace("{count}", String(rows.length))}
          </Badge>
          <Button
            type="button"
            onClick={handleDone}
            className="min-h-10 px-4 rounded-lg bg-primary text-on-primary font-label-md text-sm hover:bg-primary-container"
          >
            <Check className="w-4 h-4" />
            {t.STUDIO_DONE}
          </Button>
        </div>
      </div>

      {/* Steps */}
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest"
          >
            <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-label-xs text-xs font-semibold shrink-0">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="font-label-md text-xs text-on-surface">{step.title}</p>
              <p className="font-body-sm text-[11px] text-on-surface-variant">
                {step.desc}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {notice && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-lg bg-primary/10 border border-primary/25 text-primary font-body-sm text-xs"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Document */}
        <section
          aria-label={t.STUDIO_DOC_PREVIEW_HEADING}
          className="lg:col-span-7 xl:col-span-8 rounded-xl border border-outline-variant/60 bg-surface-container-low/40 overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-outline-variant/40 bg-surface-container-lowest flex flex-wrap items-center justify-between gap-2">
            <span className="font-label-xs text-xs font-semibold text-on-surface uppercase tracking-wider">
              {t.STUDIO_DOC_PREVIEW_HEADING}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-label-xs">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                {t.STUDIO_LEGEND_IMPORTED}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                {t.STUDIO_LEGEND_RULE}
              </span>
              <span className="px-2 py-0.5 rounded border border-dashed border-amber-500/60 text-amber-900">
                {t.STUDIO_LEGEND_UNRECORDED}
              </span>
              <span className="px-2 py-0.5 rounded bg-primary/10 text-primary ring-1 ring-primary">
                {t.STUDIO_LEGEND_SELECTED}
              </span>
            </div>
          </div>

          <div className="p-3 sm:p-4 max-h-[78vh] overflow-y-auto">
            {pdfSources.length > 0 ? (
              <StatementPdfViewer
                sources={pdfSources}
                rawLines={rawLines}
                flaggedLineIndex={builder.flaggedLineIndex}
                flaggedTokens={builder.flaggedTokens}
                matchByLineIndex={builder.matchByLineIndex}
                onSelectLine={builder.flagLine}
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
                  onFlagLine={builder.flagLine}
                />
              </div>
            )}
          </div>
        </section>

        {/* Rule builder */}
        <aside
          aria-label={t.STUDIO_BUILDER_HEADING}
          className="lg:col-span-5 xl:col-span-4 space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-0.5"
        >
          {builder.inducedRule ? (
            <>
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
                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/60 flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={t.PRESET_NEW_NAME_ARIA}
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder={t.PRESET_SAVE_PROMPT_PLACEHOLDER}
                    className="flex-1 min-h-10 px-3 py-1.5 bg-white border border-outline-variant rounded-lg font-body-sm text-xs text-on-surface"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSavePreset}
                    className="min-h-10 px-3 rounded-lg bg-primary text-on-primary font-label-xs text-xs"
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
            </>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-outline-variant bg-surface-container-low/30 text-center space-y-2">
              <MousePointerClick className="w-6 h-6 text-primary mx-auto opacity-80" />
              <p className="font-body-sm text-xs text-on-surface-variant max-w-xs mx-auto">
                {t.STUDIO_EMPTY_SELECTION_PROMPT}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
