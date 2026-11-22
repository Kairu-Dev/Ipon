"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";
import { ICON_MAP, CATEGORY_ICON_OPTIONS, IconKey } from "@/constants/icons";
import { SETTINGS_STRINGS as t } from "@/locale/settings";
import { Archive, RotateCcw, Trash2, Pencil, Plus, MoreHorizontal, Lock } from "lucide-react";

export function CategoryPaymentManager() {
  const [catType, setCatType] = useState<"expense" | "income">("expense");
  const categories = useQuery(api.categories.list, {
    type: catType,
    includeArchived: true,
  });
  const paymentMethods = useQuery(api.paymentMethods.list, {
    includeArchived: true,
  });

  const createCategory = useMutation(api.categories.create);
  const updateCategory = useMutation(api.categories.update);
  const archiveCategory = useMutation(api.categories.archive);
  const restoreCategory = useMutation(api.categories.restore);
  const removeCategory = useMutation(api.categories.remove);

  const createPaymentMethod = useMutation(api.paymentMethods.create);
  const updatePaymentMethod = useMutation(api.paymentMethods.update);
  const archivePaymentMethod = useMutation(api.paymentMethods.archive);
  const restorePaymentMethod = useMutation(api.paymentMethods.restore);
  const removePaymentMethod = useMutation(api.paymentMethods.remove);

  // Add/Edit category form state
  const [editingCatId, setEditingCatId] = useState<Id<"categories"> | null>(null);
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState<IconKey>("utensils");
  const [catDesc, setCatDesc] = useState("");
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Delete / Archive confirmation for category
  const [deletingCat, setDeletingCat] = useState<{
    _id: Id<"categories">;
    name: string;
  } | null>(null);
  const [reassignCatTarget, setReassignCatTarget] = useState<string>("Uncategorized");
  const [showArchivedCats, setShowArchivedCats] = useState(false);

  // Payment method state
  const [newPmName, setNewPmName] = useState("");
  const [editingPmId, setEditingPmId] = useState<Id<"paymentMethods"> | null>(null);
  const [editingPmName, setEditingPmName] = useState("");
  const [pmError, setPmError] = useState<string | null>(null);
  const [showArchivedPms, setShowArchivedPms] = useState(false);

  const activeCategories = (categories ?? []).filter((c) => !c.archivedAt);
  const archivedCategories = (categories ?? []).filter((c) => Boolean(c.archivedAt));

  const activePms = (paymentMethods ?? []).filter((m) => !m.archivedAt);
  const archivedPms = (paymentMethods ?? []).filter((m) => Boolean(m.archivedAt));

  const handleSaveCategory = async () => {
    setCatError(null);
    const trimmed = catName.trim();
    if (!trimmed) {
      setCatError("Category name cannot be empty.");
      return;
    }
    try {
      if (editingCatId) {
        await updateCategory({
          id: editingCatId,
          name: trimmed,
          icon: catIcon,
          description: catDesc || undefined,
        });
        setEditingCatId(null);
      } else {
        await createCategory({
          name: trimmed,
          type: catType,
          icon: catIcon,
          description: catDesc || undefined,
        });
        setIsAddingCat(false);
      }
      setCatName("");
      setCatDesc("");
    } catch (err) {
      setCatError(err instanceof Error ? err.message : "Failed to save category.");
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCat) return;
    try {
      await removeCategory({
        id: deletingCat._id,
        reassignTo: reassignCatTarget || "Uncategorized",
      });
      setDeletingCat(null);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : "Failed to delete category.");
    }
  };

  const handleAddPaymentMethod = async () => {
    setPmError(null);
    const trimmed = newPmName.trim();
    if (!trimmed) return;
    try {
      await createPaymentMethod({ name: trimmed, icon: "wallet" });
      setNewPmName("");
    } catch (err) {
      setPmError(err instanceof Error ? err.message : "Failed to add payment method.");
    }
  };

  const handleSaveEditPm = async (id: Id<"paymentMethods">) => {
    setPmError(null);
    const trimmed = editingPmName.trim();
    if (!trimmed) return;
    try {
      await updatePaymentMethod({ id, name: trimmed });
      setEditingPmId(null);
    } catch (err) {
      setPmError(err instanceof Error ? err.message : "Failed to update payment method.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Categories Section */}
      <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-h2 text-lg font-bold text-on-surface">{t.MANAGER_CATEGORIES_TITLE}</h2>
            <p className="text-secondary text-sm">{t.MANAGER_CATEGORIES_SUBTITLE}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex p-1 bg-surface-container rounded-lg border border-outline-variant/30">
              {(["expense", "income"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setCatType(type);
                    setEditingCatId(null);
                    setIsAddingCat(false);
                    setDeletingCat(null);
                    setCatError(null);
                  }}
                  className={`min-h-9 px-3 py-1 rounded-md font-label-xs capitalize transition-colors ${
                    catType === type
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAddingCat(true);
                setEditingCatId(null);
                setCatName("");
                setCatDesc("");
                setCatError(null);
              }}
              className="min-h-11 px-3 py-2 rounded-xl bg-primary text-on-primary font-label-xs flex items-center gap-1 hover:bg-primary-container"
            >
              <Plus className="w-4 h-4" />
              {t.BTN_ADD_CATEGORY}
            </button>
          </div>
        </div>

        {catError && (
          <p className="text-error font-body-sm bg-error-container/30 px-3 py-2 rounded-lg">{catError}</p>
        )}

        {(isAddingCat || editingCatId) && (
          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/50 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name"
                aria-label="Category name"
                className="min-h-11 px-3 py-2 bg-white border border-outline-variant rounded-lg font-body-sm text-on-surface"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Description (optional)"
                aria-label="Category description"
                className="min-h-11 px-3 py-2 bg-white border border-outline-variant rounded-lg font-body-sm text-on-surface"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const OptIcon = ICON_MAP[opt.value];
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCatIcon(opt.value)}
                    aria-label={`Icon ${opt.label}`}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                      catIcon === opt.value
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-transparent bg-white text-on-surface-variant"
                    }`}
                  >
                    <OptIcon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddingCat(false);
                  setEditingCatId(null);
                }}
                className="min-h-11 px-4 rounded-lg border border-outline-variant font-label-xs text-on-surface-variant"
              >
                {t.BTN_CANCEL}
              </button>
              <button
                type="button"
                onClick={handleSaveCategory}
                className="min-h-11 px-4 rounded-lg bg-primary text-on-primary font-label-xs"
              >
                {t.BTN_SAVE}
              </button>
            </div>
          </div>
        )}

        {deletingCat && (
          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant space-y-3">
            <h4 className="font-label-md text-on-surface">
              {t.DELETE_CONFIRM_TITLE.replace("{name}", deletingCat.name)}
            </h4>
            <p className="font-body-sm text-on-surface-variant text-xs">{t.DELETE_CONFIRM_DESC}</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label htmlFor="reassign-select" className="font-label-xs text-on-surface">
                {t.LABEL_REASSIGN_TO}
              </label>
              <select
                id="reassign-select"
                value={reassignCatTarget}
                onChange={(e) => setReassignCatTarget(e.target.value)}
                className="min-h-11 px-3 py-1.5 bg-white border border-outline-variant rounded-lg font-body-sm text-on-surface"
              >
                <option value="Uncategorized">Uncategorized</option>
                {activeCategories
                  .filter((c) => c._id !== deletingCat._id)
                  .map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                className="min-h-11 px-3 rounded-lg border border-outline-variant font-label-xs text-on-surface-variant"
              >
                {t.BTN_CANCEL}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await archiveCategory({ id: deletingCat._id });
                  setDeletingCat(null);
                }}
                className="min-h-11 px-3 rounded-lg bg-surface-container-high text-on-surface font-label-xs flex items-center gap-1"
              >
                <Archive className="w-3.5 h-3.5" />
                {t.BTN_ARCHIVE} (Recommended)
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                className="min-h-11 px-3 rounded-lg bg-error text-on-error font-label-xs flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.BTN_DELETE}
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-outline-variant/25 border border-outline-variant/30 rounded-xl overflow-hidden">
          {activeCategories.map((cat) => {
            const Icon = ICON_MAP[cat.icon as keyof typeof ICON_MAP] ?? MoreHorizontal;
            const isSystem = Boolean(cat.isProtected);
            return (
              <div
                key={String(cat._id)}
                className="flex items-center justify-between px-4 py-2.5 bg-surface-container-lowest"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-label-md text-on-surface truncate">{cat.name}</span>
                      {isSystem && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-xs text-[10px]">
                          <Lock className="w-2.5 h-2.5" />
                          {t.LABEL_PROTECTED}
                        </span>
                      )}
                    </div>
                    {cat.description && (
                      <p className="font-label-xs text-on-surface-variant truncate">{cat.description}</p>
                    )}
                  </div>
                </div>

                {!isSystem && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Edit ${cat.name}`}
                      onClick={() => {
                        setEditingCatId(cat._id);
                        setIsAddingCat(false);
                        setCatName(cat.name);
                        setCatIcon((cat.icon as IconKey) || "utensils");
                        setCatDesc(cat.description || "");
                      }}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Archive ${cat.name}`}
                      onClick={() => void archiveCategory({ id: cat._id })}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-amber-600 hover:bg-surface-container-low"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${cat.name}`}
                      onClick={() => {
                        setDeletingCat({ _id: cat._id, name: cat.name });
                        setReassignCatTarget("Uncategorized");
                      }}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container-low"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {archivedCategories.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowArchivedCats((v) => !v)}
              className="font-label-xs text-on-surface-variant hover:text-on-surface py-1"
            >
              {t.LABEL_ARCHIVED_SECTION.replace("{count}", String(archivedCategories.length))}
            </button>
            {showArchivedCats && (
              <div className="mt-2 divide-y divide-outline-variant/20 border border-outline-variant/25 rounded-xl overflow-hidden bg-surface-container-low/40">
                {archivedCategories.map((cat) => (
                  <div key={String(cat._id)} className="flex items-center justify-between px-4 py-2">
                    <span className="font-body-sm text-on-surface-variant line-through">{cat.name}</span>
                    <button
                      type="button"
                      aria-label={`Restore ${cat.name}`}
                      onClick={() => void restoreCategory({ id: cat._id })}
                      className="min-h-11 px-3 rounded-lg text-primary font-label-xs flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t.BTN_RESTORE}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Payment Methods Section */}
      <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-h2 text-lg font-bold text-on-surface">{t.MANAGER_WALLETS_TITLE}</h2>
          <p className="text-secondary text-sm">{t.MANAGER_WALLETS_SUBTITLE}</p>
        </div>

        {pmError && (
          <p className="text-error font-body-sm bg-error-container/30 px-3 py-2 rounded-lg">{pmError}</p>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newPmName}
            onChange={(e) => setNewPmName(e.target.value)}
            placeholder="New payment method (e.g. SeaBank, GoTyme)"
            aria-label="New payment method"
            className="flex-1 min-h-11 px-3 py-2 bg-surface-container-low border border-outline-variant/40 rounded-xl font-body-sm text-on-surface"
          />
          <button
            type="button"
            onClick={handleAddPaymentMethod}
            className="min-h-11 px-4 rounded-xl bg-primary text-on-primary font-label-xs flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            {t.BTN_ADD_WALLET}
          </button>
        </div>

        <div className="divide-y divide-outline-variant/25 border border-outline-variant/30 rounded-xl overflow-hidden">
          {activePms.map((pm) => {
            const isSystem = Boolean(pm.isProtected);
            const isEditing = editingPmId === pm._id;
            return (
              <div key={String(pm._id)} className="flex items-center justify-between px-4 py-2.5">
                {isEditing ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editingPmName}
                      onChange={(e) => setEditingPmName(e.target.value)}
                      aria-label="Edit payment method name"
                      className="min-h-9 px-2.5 py-1 bg-white border border-outline-variant rounded-lg font-body-sm"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEditPm(pm._id)}
                      className="min-h-9 px-3 rounded-lg bg-primary text-on-primary font-label-xs"
                    >
                      {t.BTN_SAVE}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPmId(null)}
                      className="min-h-9 px-2 rounded-lg font-label-xs text-on-surface-variant"
                    >
                      {t.BTN_CANCEL}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-label-md text-on-surface">{pm.name}</span>
                    {isSystem && (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-xs text-[10px]">
                        {t.LABEL_PROTECTED}
                      </span>
                    )}
                  </div>
                )}

                {!isSystem && !isEditing && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${pm.name}`}
                      onClick={() => {
                        setEditingPmId(pm._id);
                        setEditingPmName(pm.name);
                      }}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Archive ${pm.name}`}
                      onClick={() => void archivePaymentMethod({ id: pm._id })}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-amber-600"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${pm.name}`}
                      onClick={() => void removePaymentMethod({ id: pm._id, reassignTo: "Others" })}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {archivedPms.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowArchivedPms((v) => !v)}
              className="font-label-xs text-on-surface-variant hover:text-on-surface py-1"
            >
              {t.LABEL_ARCHIVED_SECTION.replace("{count}", String(archivedPms.length))}
            </button>
            {showArchivedPms && (
              <div className="mt-2 divide-y divide-outline-variant/20 border border-outline-variant/25 rounded-xl overflow-hidden">
                {archivedPms.map((pm) => (
                  <div key={String(pm._id)} className="flex items-center justify-between px-4 py-2">
                    <span className="font-body-sm text-on-surface-variant line-through">{pm.name}</span>
                    <button
                      type="button"
                      aria-label={`Restore ${pm.name}`}
                      onClick={() => void restorePaymentMethod({ id: pm._id })}
                      className="min-h-11 px-3 rounded-lg text-primary font-label-xs flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t.BTN_RESTORE}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
