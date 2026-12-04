"use client";

import { Check, Copy, GitFork, Globe, Lock, Pencil, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import type { Id } from "@convex/_generated/dataModel";
import { allocateBucketAmounts } from "@/lib/budget-presets/engine";
import type { BucketKind, PresetBucket, PresetMethod, PresetTier, PresetVisibility } from "@/lib/budget-presets/types";
import { PRESET_STRINGS as t } from "@/locale/presets";

export interface PresetCardItem {
  _id: Id<"budgetPresets"> | string;
  slug: string;
  name: string;
  description: string;
  authorHandle?: string;
  method: PresetMethod;
  tier: PresetTier;
  provenance?: string;
  buckets: PresetBucket[];
  visibility: PresetVisibility;
  shareCode?: string;
  usageCount: number;
  upvotes: number;
  downvotes: number;
  score: number;
  wilsonScore?: number;
  isOwner: boolean;
  myVote: 1 | -1 | null;
}

interface PresetCardProps {
  preset: PresetCardItem;
  previewIncome: number;
  isActive: boolean;
  isApplying?: boolean;
  isForking?: boolean;
  onApply: (presetId: string) => void;
  onFork: (presetId: string) => void;
  onVote?: (presetId: string, value: 1 | -1) => void;
  onEdit?: (preset: PresetCardItem) => void;
  onDelete?: (preset: PresetCardItem) => void;
  onShareVisibility?: (
    presetId: string,
    visibility: "private" | "unlisted" | "public"
  ) => void;
  onCopyShareCode?: (shareCode: string) => void;
}

function formatPeso(amount: number): string {
  return `₱${Math.round(amount).toLocaleString("en-PH")}`;
}

export function PresetCard({
  preset,
  previewIncome,
  isActive,
  isApplying = false,
  isForking = false,
  onApply,
  onFork,
  onVote,
  onEdit,
  onDelete,
  onShareVisibility,
  onCopyShareCode,
}: PresetCardProps) {
  const tierLabel =
    preset.tier === "A"
      ? t.TIER_A_LABEL
      : preset.tier === "B"
        ? t.TIER_B_LABEL
        : t.TIER_COMMUNITY_LABEL;

  const methodLabel = t.METHOD_LABELS[preset.method] ?? preset.method;
  const bucketAmounts =
    previewIncome > 0
      ? allocateBucketAmounts(
          previewIncome,
          preset.buckets.map((b) => b.pct)
        )
      : [];

  return (
    <article className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Header badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-xs text-[11px]">
                {tierLabel}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant/40 text-on-surface-variant font-label-xs text-[11px]">
                {methodLabel}
              </span>
              {isActive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/15 text-primary font-label-xs text-[11px]">
                  <Check className="w-3 h-3" />
                  {t.ACTIVE_BADGE}
                </span>
              )}
            </div>
            <h3 className="font-h2 text-base sm:text-lg font-bold text-on-surface leading-snug">
              {preset.name}
            </h3>
            {preset.authorHandle && (
              <p className="font-label-xs text-xs text-on-surface-variant">
                {t.BY_PREFIX} @{preset.authorHandle}
              </p>
            )}
          </div>

          {/* Vote controls — strictly public gallery only, zero comments */}
          {preset.visibility === "public" && onVote && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={t.BTN_UPVOTE}
                aria-pressed={preset.myVote === 1}
                onClick={() => onVote(String(preset._id), 1)}
                className={`min-h-11 min-w-11 px-2.5 rounded-xl border font-label-xs text-xs flex items-center justify-center gap-1 transition-colors ${
                  preset.myVote === 1
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container-low border-outline-variant/50 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span className="tabular-nums">{preset.upvotes}</span>
              </button>
              <button
                type="button"
                aria-label={t.BTN_DOWNVOTE}
                aria-pressed={preset.myVote === -1}
                onClick={() => onVote(String(preset._id), -1)}
                className={`min-h-11 min-w-11 px-2.5 rounded-xl border font-label-xs text-xs flex items-center justify-center gap-1 transition-colors ${
                  preset.myVote === -1
                    ? "bg-error text-on-error border-error"
                    : "bg-surface-container-low border-outline-variant/50 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span className="tabular-nums">{preset.downvotes}</span>
              </button>
            </div>
          )}
        </div>

        <p className="font-body-sm text-sm text-on-surface-variant leading-relaxed">
          {preset.description}
        </p>

        {/* Stacked proportional bar */}
        <div
          className="h-2.5 w-full rounded-full overflow-hidden flex bg-surface-container"
          aria-hidden="true"
        >
          {preset.buckets.map((bucket) => (
            <div
              key={bucket.key}
              style={{
                width: `${Math.max(0, bucket.pct)}%`,
                backgroundColor: bucket.color,
              }}
              className="h-full"
            />
          ))}
        </div>

        {/* Bucket breakdown with live ₱ preview */}
        <div className="space-y-1.5">
          {preset.buckets.map((bucket, idx) => {
            const pesoAmount = bucketAmounts[idx] ?? 0;
            const kindLabel =
              t.BUCKET_LABELS[bucket.kind as BucketKind] ?? bucket.kind;
            return (
              <div
                key={bucket.key}
                className="flex items-center justify-between gap-2 text-xs sm:text-sm py-1 px-2.5 rounded-lg bg-surface-container-low/70"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: bucket.color }}
                  />
                  <span className="font-label-md text-on-surface truncate">
                    {bucket.label}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-tertiary-fixed/60 text-on-surface font-label-xs shrink-0">
                    {kindLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-label-xs text-on-surface-variant">
                    {bucket.pct}%
                  </span>
                  {previewIncome > 0 && (
                    <span className="font-currency font-semibold text-on-surface">
                      {formatPeso(pesoAmount)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {preset.provenance && (
          <p className="font-label-xs text-[11px] text-on-surface-variant">
            {preset.provenance}
          </p>
        )}
      </div>

      {/* Footer actions */}
      <div className="pt-2 border-t border-outline-variant/25 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
          <span className="tabular-nums">
            {preset.usageCount} {t.USAGE_COUNT_SUFFIX}
          </span>
          {preset.isOwner && (
            <span className="inline-flex items-center gap-1 font-label-xs">
              {preset.visibility === "public" ? (
                <>
                  <Globe className="w-3 h-3" /> {t.VISIBILITY_PUBLIC}
                </>
              ) : preset.visibility === "unlisted" ? (
                <>
                  <Copy className="w-3 h-3" /> {t.VISIBILITY_UNLISTED}
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" /> {t.VISIBILITY_PRIVATE}
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isApplying}
            onClick={() => onApply(String(preset._id))}
            className="min-h-11 px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-sm hover:bg-primary-container transition-colors flex-1 sm:flex-initial"
          >
            {isApplying ? t.BTN_APPLYING : t.BTN_APPLY}
          </button>

          {!preset.isOwner && (
            <button
              type="button"
              disabled={isForking}
              onClick={() => onFork(String(preset._id))}
              className="min-h-11 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low transition-colors flex items-center justify-center gap-1.5"
            >
              <GitFork className="w-3.5 h-3.5" />
              {isForking ? t.BTN_FORKING : t.BTN_FORK}
            </button>
          )}

          {preset.isOwner && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(preset)}
              className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex items-center gap-1"
            >
              <Pencil className="w-3.5 h-3.5" />
              {t.BTN_EDIT}
            </button>
          )}

          {preset.isOwner && onShareVisibility && (
            <>
              {preset.visibility !== "public" && (
                <button
                  type="button"
                  onClick={() => onShareVisibility(String(preset._id), "public")}
                  className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex items-center gap-1"
                >
                  <Globe className="w-3.5 h-3.5" />
                  {t.BTN_PUBLISH_PUBLIC}
                </button>
              )}
              {preset.visibility === "private" && (
                <button
                  type="button"
                  onClick={() => onShareVisibility(String(preset._id), "unlisted")}
                  className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {t.BTN_SHARE_UNLISTED}
                </button>
              )}
              {preset.visibility === "unlisted" && preset.shareCode && onCopyShareCode && (
                <button
                  type="button"
                  onClick={() => onCopyShareCode(preset.shareCode!)}
                  className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {preset.shareCode}
                </button>
              )}
              {preset.visibility !== "private" && (
                <button
                  type="button"
                  onClick={() => onShareVisibility(String(preset._id), "private")}
                  className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs hover:bg-surface-container-low flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {t.BTN_MAKE_PRIVATE}
                </button>
              )}
            </>
          )}

          {preset.isOwner && onDelete && (
            <button
              type="button"
              aria-label={`${t.BTN_DELETE} ${preset.name}`}
              onClick={() => onDelete(preset)}
              className="min-h-11 min-w-11 px-2.5 rounded-xl border border-outline-variant/50 text-on-surface-variant hover:text-error hover:border-error/50 flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
