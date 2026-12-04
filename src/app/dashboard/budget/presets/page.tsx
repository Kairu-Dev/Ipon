"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import type { Id } from "@convex/_generated/dataModel";
import { api } from "@convex/_generated/api";
import { ArrowLeft, Search, X } from "lucide-react";
import { PresetCard, type PresetCardItem } from "@/components/budget/preset-card";
import { CustomPresetBuilder } from "@/components/budget/custom-preset-builder";
import { PRESET_STRINGS as t } from "@/locale/presets";

const pad = (n: number) => String(n).padStart(2, "0");

type MainTab = "featured" | "community" | "my_presets" | "create";
type CommunitySort = "top_rated" | "most_used" | "new";

export default function BudgetPresetsPage() {
  const today = new Date();
  const defaultMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;

  const [mainTab, setMainTab] = useState<MainTab>("featured");
  const [communitySort, setCommunitySort] = useState<CommunitySort>("top_rated");
  const [targetMonth, setTargetMonth] = useState(defaultMonth);
  const [incomeDraft, setIncomeDraft] = useState<string | null>(null);
  const [shareCodeInput, setShareCodeInput] = useState("");
  const [activeShareLookup, setActiveShareLookup] = useState("");
  const [editingPreset, setEditingPreset] = useState<PresetCardItem | null>(null);
  const [busyState, setBusyState] = useState<{
    id: string;
    action: "apply" | "fork";
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  const currentUser = useQuery(api.users.getCurrentUser);
  const activePreset = useQuery(api.presets.getActivePreset);

  const queryTab = mainTab === "community" ? communitySort : "featured";
  const gallery = useQuery(api.presets.listGallery, { tab: queryTab });
  const sharedPreset = useQuery(
    api.presets.getByShareCode,
    activeShareLookup ? { shareCode: activeShareLookup } : "skip"
  );

  const ensureStarterPresets = useMutation(api.presets.ensureStarterPresets);
  const applyPresetToMonth = useMutation(api.presets.applyPresetToMonth);
  const forkPreset = useMutation(api.presets.forkPreset);
  const votePreset = useMutation(api.presets.votePreset);
  const createCustomPreset = useMutation(api.presets.createCustomPreset);
  const updateCustomPreset = useMutation(api.presets.updateCustomPreset);
  const deleteCustomPreset = useMutation(api.presets.deleteCustomPreset);
  const publishPreset = useMutation(api.presets.publishPreset);

  useEffect(() => {
    void ensureStarterPresets({}).catch(() => {
      // Ignore if unauthenticated or already seeded
    });
  }, [ensureStarterPresets]);

  const previewIncome =
    incomeDraft !== null
      ? Number(incomeDraft) || 0
      : currentUser?.plannedNetIncome ?? 0;

  const handleApply = async (presetId: string) => {
    setStatusBanner(null);
    if (!previewIncome || previewIncome <= 0) {
      setStatusBanner({ type: "error", text: t.ERROR_NEED_INCOME });
      return;
    }
    setBusyState({ id: presetId, action: "apply" });
    try {
      const res = await applyPresetToMonth({
        presetId: presetId as Id<"budgetPresets">,
        month: targetMonth,
        netIncomeOverride: previewIncome,
      });
      const matched =
        gallery?.items.find((p) => String(p._id) === presetId) ??
        gallery?.myPresets.find((p) => String(p._id) === presetId) ??
        (sharedPreset && String(sharedPreset._id) === presetId ? sharedPreset : null);

      setStatusBanner({
        type: "info",
        text: t.TOAST_APPLIED.replace("{name}", matched?.name ?? "Preset")
          .replace("{month}", targetMonth)
          .replace("{count}", String(res.appliedCount)),
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to apply preset.",
      });
    } finally {
      setBusyState(null);
    }
  };

  const handleFork = async (presetId: string) => {
    setStatusBanner(null);
    setBusyState({ id: presetId, action: "fork" });
    try {
      await forkPreset({ presetId: presetId as Id<"budgetPresets"> });
      const matched =
        gallery?.items.find((p) => String(p._id) === presetId) ?? sharedPreset;
      setStatusBanner({
        type: "info",
        text: t.TOAST_FORKED.replace("{name}", matched?.name ?? "Preset"),
      });
      setMainTab("my_presets");
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to fork preset.",
      });
    } finally {
      setBusyState(null);
    }
  };

  const handleVote = async (presetId: string, value: 1 | -1) => {
    setStatusBanner(null);
    try {
      await votePreset({
        presetId: presetId as Id<"budgetPresets">,
        value,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to record vote.",
      });
    }
  };

  const handleShareVisibility = async (
    presetId: string,
    visibility: "private" | "unlisted" | "public"
  ) => {
    setStatusBanner(null);
    try {
      const res = await publishPreset({
        id: presetId as Id<"budgetPresets">,
        visibility,
      });
      const matched = gallery?.myPresets.find((p) => String(p._id) === presetId);
      const presetTitle = matched?.name ?? "Preset";
      if (visibility === "public") {
        setStatusBanner({
          type: "info",
          text: t.TOAST_PUBLISHED.replace("{name}", presetTitle),
        });
      } else if (visibility === "unlisted" && res.shareCode) {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          await navigator.clipboard.writeText(res.shareCode).catch(() => {});
        }
        setStatusBanner({
          type: "info",
          text: t.TOAST_LINK_COPIED.replace("{code}", res.shareCode),
        });
      } else if (visibility === "private") {
        setStatusBanner({
          type: "info",
          text: t.TOAST_SAVED.replace("{name}", presetTitle),
        });
      }
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update preset visibility.",
      });
    }
  };

  const handleDelete = async (preset: PresetCardItem) => {
    setStatusBanner(null);
    try {
      await deleteCustomPreset({ id: preset._id as Id<"budgetPresets"> });
      setStatusBanner({
        type: "info",
        text: t.TOAST_DELETED.replace("{name}", preset.name),
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete preset.",
      });
    }
  };

  const renderPresetList = (items: PresetCardItem[], emptyText: string) => {
    if (gallery === undefined) {
      return (
        <p className="font-body-sm text-on-surface-variant py-10 text-center">
          {t.LOADING}
        </p>
      );
    }
    if (items.length === 0) {
      return (
        <div className="p-8 rounded-2xl bg-surface-container-lowest border border-dashed border-outline-variant/60 text-center">
          <p className="font-body-sm text-sm text-on-surface-variant">{emptyText}</p>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {items.map((preset) => (
          <PresetCard
            key={String(preset._id)}
            preset={preset}
            previewIncome={previewIncome}
            isActive={String(activePreset?._id ?? "") === String(preset._id)}
            isApplying={
              busyState?.id === String(preset._id) && busyState.action === "apply"
            }
            isForking={
              busyState?.id === String(preset._id) && busyState.action === "fork"
            }
            onApply={(id) => void handleApply(id)}
            onFork={(id) => void handleFork(id)}
            onVote={
              preset.visibility === "public"
                ? (id, val) => void handleVote(id, val)
                : undefined
            }
            onEdit={
              preset.isOwner
                ? (item) => {
                    setEditingPreset(item);
                    setMainTab("create");
                  }
                : undefined
            }
            onDelete={preset.isOwner ? (item) => void handleDelete(item) : undefined}
            onShareVisibility={
              preset.isOwner
                ? (id, vis) => void handleShareVisibility(id, vis)
                : undefined
            }
            onCopyShareCode={(code) => {
              if (typeof navigator !== "undefined" && navigator.clipboard) {
                void navigator.clipboard.writeText(code).catch(() => {});
              }
              setStatusBanner({
                type: "info",
                text: t.TOAST_LINK_COPIED.replace("{code}", code),
              });
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <div id="budget-presets-page" className="pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/budget"
            className="inline-flex items-center gap-1.5 min-h-11 text-sm font-label-xs text-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.BACK_TO_BUDGET}
          </Link>
          <h1 className="font-h1 text-h1 text-on-surface">{t.PAGE_TITLE}</h1>
          <p className="font-body-sm text-sm text-on-surface-variant">
            {t.PAGE_SUBTITLE}
          </p>
        </div>
      </div>

      {/* Live Preview Income & Target Month Controls */}
      <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label
            htmlFor="preview-income-input"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.PREVIEW_INCOME_LABEL}
          </label>
          <input
            id="preview-income-input"
            type="number"
            inputMode="decimal"
            min={0}
            value={
              incomeDraft !== null
                ? incomeDraft
                : currentUser?.plannedNetIncome
                  ? String(currentUser.plannedNetIncome)
                  : ""
            }
            onChange={(e) => setIncomeDraft(e.target.value)}
            placeholder={t.PREVIEW_INCOME_PLACEHOLDER}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface tabular-nums"
          />
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <label
            htmlFor="apply-month-input"
            className="font-label-xs text-xs text-on-surface"
          >
            {t.APPLY_MONTH_LABEL}
          </label>
          <input
            id="apply-month-input"
            type="month"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            className="w-full min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant rounded-xl font-body-sm text-on-surface"
          />
        </div>

        <p className="md:col-span-4 font-body-sm text-xs text-on-surface-variant">
          {t.PREVIEW_INCOME_HINT}
        </p>
      </div>

      {statusBanner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${
            statusBanner.type === "error"
              ? "bg-error-container/40 border-error text-error"
              : "bg-surface-container border-outline-variant text-on-surface"
          }`}
        >
          <span className="font-body-sm text-sm">{statusBanner.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setStatusBanner(null)}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Tabs */}
      <div
        role="tablist"
        aria-label="Preset sections"
        className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-surface-container border border-outline-variant/30"
      >
        {(
          [
            { id: "featured", label: t.TAB_FEATURED },
            { id: "community", label: t.TAB_COMMUNITY },
            { id: "my_presets", label: t.TAB_MY_PRESETS },
            { id: "create", label: t.TAB_CREATE },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mainTab === tab.id}
            onClick={() => {
              if (tab.id !== "create") setEditingPreset(null);
              setMainTab(tab.id);
            }}
            className={`min-h-11 px-4 py-2 rounded-xl font-label-md text-sm transition-colors ${
              mainTab === tab.id
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Featured Tab */}
      {mainTab === "featured" &&
        renderPresetList(
          (gallery?.items ?? []) as PresetCardItem[],
          t.EMPTY_COMMUNITY
        )}

      {/* Community Gallery Tab */}
      {mainTab === "community" && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "top_rated", label: t.SORT_TOP_RATED },
                  { id: "most_used", label: t.SORT_MOST_USED },
                  { id: "new", label: t.SORT_NEW },
                ] as const
              ).map((sort) => (
                <button
                  key={sort.id}
                  type="button"
                  onClick={() => setCommunitySort(sort.id)}
                  className={`min-h-11 px-3.5 rounded-xl border font-label-xs text-xs transition-colors ${
                    communitySort === sort.id
                      ? "bg-tertiary-fixed text-on-surface border-primary/40"
                      : "bg-surface-container-lowest border-outline-variant/50 text-on-surface-variant"
                  }`}
                >
                  {sort.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveShareLookup(shareCodeInput.trim());
              }}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <input
                type="text"
                value={shareCodeInput}
                onChange={(e) => setShareCodeInput(e.target.value)}
                aria-label={t.SHARE_LOOKUP_LABEL}
                placeholder={t.SHARE_LOOKUP_PLACEHOLDER}
                className="min-h-11 px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-sm text-sm text-on-surface"
              />
              <button
                type="submit"
                className="min-h-11 px-3.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-xs text-xs flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                {t.SHARE_LOOKUP_BTN}
              </button>
            </form>
          </div>

          {activeShareLookup && sharedPreset === null && (
            <p className="font-body-sm text-sm text-on-surface-variant">
              {t.SHARE_LOOKUP_NOT_FOUND}
            </p>
          )}

          {activeShareLookup && sharedPreset && (
            <div className="space-y-2">
              <PresetCard
                preset={sharedPreset as PresetCardItem}
                previewIncome={previewIncome}
                isActive={
                  String(activePreset?._id ?? "") === String(sharedPreset._id)
                }
                onApply={(id) => void handleApply(id)}
                onFork={(id) => void handleFork(id)}
                onVote={
                  sharedPreset.visibility === "public"
                    ? (id, val) => void handleVote(id, val)
                    : undefined
                }
              />
            </div>
          )}

          {renderPresetList(
            (gallery?.items ?? []) as PresetCardItem[],
            t.EMPTY_COMMUNITY
          )}
        </div>
      )}

      {/* My Presets Tab */}
      {mainTab === "my_presets" &&
        renderPresetList(
          (gallery?.myPresets ?? []) as PresetCardItem[],
          t.EMPTY_MY_PRESETS
        )}

      {/* Create / Edit Custom Preset Tab */}
      {mainTab === "create" && (
        <CustomPresetBuilder
          key={editingPreset ? String(editingPreset._id) : "new"}
          editingPreset={editingPreset}
          previewIncome={previewIncome}
          onCancelEdit={() => {
            setEditingPreset(null);
            setMainTab("my_presets");
          }}
          onSave={async (payload) => {
            if (payload.id) {
              await updateCustomPreset({
                id: payload.id as Id<"budgetPresets">,
                name: payload.name,
                description: payload.description,
                authorHandle: payload.authorHandle,
                method: payload.method,
                buckets: payload.buckets,
              });
            } else {
              await createCustomPreset({
                name: payload.name,
                description: payload.description,
                authorHandle: payload.authorHandle,
                method: payload.method,
                buckets: payload.buckets,
              });
            }
            setEditingPreset(null);
            setStatusBanner({
              type: "info",
              text: t.TOAST_SAVED.replace("{name}", payload.name),
            });
            setMainTab("my_presets");
          }}
        />
      )}
    </div>
  );
}
