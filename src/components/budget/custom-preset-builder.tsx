"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  BUCKET_KINDS,
  PRESET_METHODS,
  allocateBucketAmounts,
  validatePreset,
  type BucketKind,
  type PresetBucket,
  type PresetMethod,
} from "@/lib/budget-presets";
import { PRESET_STRINGS as t } from "@/locale/presets";
import type { PresetCardItem } from "./preset-card";

const DEFAULT_COLORS = [
  "#0F766E",
  "#D97706",
  "#15803D",
  "#2563EB",
  "#DC2626",
  "#7C3AED",
];

const INITIAL_BUCKETS: PresetBucket[] = [
  {
    key: "needs",
    label: "Needs",
    kind: "need",
    pct: 50,
    categories: ["Rent", "Load & Bills", "Transportation"],
    color: "#0F766E",
    icon: "home",
  },
  {
    key: "wants",
    label: "Wants",
    kind: "want",
    pct: 30,
    categories: ["Food & Dining", "Shopping", "Others"],
    color: "#D97706",
    icon: "shopping-bag",
  },
  {
    key: "save",
    label: "Savings",
    kind: "save",
    pct: 20,
    categories: ["Savings"],
    color: "#15803D",
    icon: "piggy-bank",
  },
];

interface CustomPresetBuilderProps {
  editingPreset?: PresetCardItem | null;
  previewIncome: number;
  onSave: (payload: {
    id?: string;
    name: string;
    description: string;
    authorHandle?: string;
    method: PresetMethod;
    buckets: PresetBucket[];
  }) => Promise<void>;
  onCancelEdit?: () => void;
}

export function CustomPresetBuilder({
  editingPreset,
  previewIncome,
  onSave,
  onCancelEdit,
}: CustomPresetBuilderProps) {
  const [name, setName] = useState(editingPreset?.name ?? "");
  const [description, setDescription] = useState(
    editingPreset?.description ?? ""
  );
  const [authorHandle, setAuthorHandle] = useState(
    editingPreset?.authorHandle ?? ""
  );
  const [method, setMethod] = useState<PresetMethod>(
    editingPreset?.method ?? "percent"
  );
  const [buckets, setBuckets] = useState<PresetBucket[]>(
    editingPreset?.buckets.length ? editingPreset.buckets : INITIAL_BUCKETS
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const totalPct = buckets.reduce((sum, b) => sum + (Number(b.pct) || 0), 0);
  const previewAmounts =
    previewIncome > 0
      ? allocateBucketAmounts(
          previewIncome,
          buckets.map((b) => Number(b.pct) || 0)
        )
      : [];

  const handleAddBucket = () => {
    if (buckets.length >= 12) return;
    const idx = buckets.length + 1;
    setBuckets((prev) => [
      ...prev,
      {
        key: `bucket_${Date.now()}_${idx}`,
        label: `Bucket ${idx}`,
        kind: "want",
        pct: 0,
        categories: [],
        color: DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        icon: "wallet",
      },
    ]);
  };

  const handleUpdateBucket = (
    idx: number,
    patch: Partial<PresetBucket>
  ) => {
    setBuckets((prev) =>
      prev.map((b, i) => (i === idx ? { ...b, ...patch } : b))
    );
  };

  const handleRemoveBucket = (idx: number) => {
    if (buckets.length <= 1) return;
    setBuckets((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validatePreset({
      name,
      description,
      authorHandle: authorHandle.trim() || undefined,
      method,
      buckets,
    });
    if (!validation.valid) {
      setError(validation.errors[0]);
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        id: editingPreset ? String(editingPreset._id) : undefined,
        name: name.trim(),
        description: description.trim(),
        authorHandle: editingPreset
          ? authorHandle.trim()
          : authorHandle.trim() || undefined,
        method,
        buckets,
      });
      if (!editingPreset) {
        setName("");
        setDescription("");
        setAuthorHandle("");
        setBuckets(INITIAL_BUCKETS);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preset.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-h2 text-lg font-bold text-on-surface">
          {editingPreset ? t.BUILDER_TITLE_EDIT : t.BUILDER_TITLE_NEW}
        </h3>
        <span
          className={`px-3 py-1 rounded-full font-label-xs text-xs tabular-nums ${
            Math.abs(totalPct - 100) <= 0.01
              ? "bg-primary/15 text-primary"
              : "bg-error-container/50 text-error"
          }`}
        >
          {t.BUILDER_TOTAL_LABEL}: {Number(totalPct.toFixed(1))}%
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-error-container/40 border border-error/40 text-error font-body-sm text-sm"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="preset-title-input"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.BUILDER_NAME_LABEL}
          </label>
          <input
            id="preset-title-input"
            type="text"
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.BUILDER_NAME_PLACEHOLDER}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="preset-method-select"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.BUILDER_METHOD_LABEL}
          </label>
          <select
            id="preset-method-select"
            value={method}
            onChange={(e) => setMethod(e.target.value as PresetMethod)}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface"
          >
            {PRESET_METHODS.map((m) => (
              <option key={m} value={m}>
                {t.METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="preset-desc-input"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.BUILDER_DESC_LABEL}
          </label>
          <input
            id="preset-desc-input"
            type="text"
            maxLength={160}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.BUILDER_DESC_PLACEHOLDER}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="preset-handle-input"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.BUILDER_HANDLE_LABEL}
          </label>
          <input
            id="preset-handle-input"
            type="text"
            maxLength={30}
            value={authorHandle}
            onChange={(e) => setAuthorHandle(e.target.value)}
            placeholder={t.BUILDER_HANDLE_PLACEHOLDER}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface sm:max-w-sm"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-label-md text-sm text-on-surface">
            {t.BUILDER_BUCKETS_HEADING}
          </h4>
          {buckets.length < 12 && (
            <button
              type="button"
              onClick={handleAddBucket}
              className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low text-on-surface font-label-xs text-xs flex items-center gap-1 hover:bg-surface-container"
            >
              <Plus className="w-4 h-4" />
              {t.BUILDER_ADD_BUCKET}
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {buckets.map((bucket, idx) => {
            const previewPeso = previewAmounts[idx] ?? 0;
            return (
              <div
                key={bucket.key}
                className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
              >
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={bucket.label}
                    aria-label={`Bucket ${idx + 1} label`}
                    onChange={(e) =>
                      handleUpdateBucket(idx, { label: e.target.value })
                    }
                    className="w-full min-h-11 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={bucket.kind}
                    aria-label={`Bucket ${idx + 1} kind`}
                    onChange={(e) =>
                      handleUpdateBucket(idx, {
                        kind: e.target.value as BucketKind,
                      })
                    }
                    className="w-full min-h-11 px-2.5 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface"
                  >
                    {BUCKET_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {t.BUCKET_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={bucket.pct}
                    aria-label={`Bucket ${idx + 1} percentage`}
                    onChange={(e) =>
                      handleUpdateBucket(idx, {
                        pct: Number(e.target.value) || 0,
                      })
                    }
                    className="w-24 min-h-11 px-3 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-sm text-on-surface tabular-nums"
                  />
                  <span className="font-label-xs text-xs text-on-surface-variant">
                    %
                  </span>
                  {previewIncome > 0 && (
                    <span className="font-currency text-xs text-on-surface-variant tabular-nums ml-auto">
                      ₱{previewPeso.toLocaleString("en-PH")}
                    </span>
                  )}
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={buckets.length <= 1}
                    aria-label={t.BUILDER_REMOVE_BUCKET}
                    onClick={() => handleRemoveBucket(idx)}
                    className="min-h-11 min-w-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        {editingPreset && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="min-h-11 px-4 rounded-xl border border-outline-variant font-label-xs text-on-surface-variant"
          >
            {t.BUILDER_CANCEL}
          </button>
        )}
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-11 px-5 rounded-xl bg-primary text-on-primary font-label-md text-sm hover:bg-primary-container transition-colors"
        >
          {editingPreset ? t.BUILDER_SAVE_CHANGES : t.BUILDER_SAVE_PRIVATE}
        </button>
      </div>
    </form>
  );
}
