"use client";
// src/components/budget/add-category-modal.tsx
// Modal for adding a custom budget category with name, initial limit, custom icon, and optional description.

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FieldInput } from "@/components/ui/field-input";
import { BUDGET_STRINGS as t } from "@/locale/budget";
import { CATEGORY_ICON_OPTIONS, ICON_MAP } from "@/constants/icons";
import { cn } from "@/lib/utils";

interface AddCategoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Array of existing categories to prevent duplicates */
  existingCategories: string[];
  /** Called with the custom category name, limit, icon, and optional description when the user submits. */
  onAdd: (category: string, limit: number, icon?: string, description?: string) => void;
}

export function AddCategoryModal({ open, onOpenChange, existingCategories, onAdd }: AddCategoryModalProps) {
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [description, setDescription] = useState("");
  const [selectedIcon, setSelectedIcon] = useState<string>(CATEGORY_ICON_OPTIONS[0].value);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t.ERROR_CATEGORY_REQUIRED);
      return;
    }

    if (existingCategories.some((c) => c.toLowerCase() === trimmedName.toLowerCase())) {
      setError(t.ERROR_DUPLICATE_CATEGORY);
      return;
    }

    const parsedLimit = parseFloat(limit);
    if (isNaN(parsedLimit) || parsedLimit <= 0) {
      setError(t.ERROR_BUDGET_ZERO);
      return;
    }

    onAdd(trimmedName, parsedLimit, selectedIcon, description.trim() || undefined);
    // Reset form
    setName("");
    setLimit("");
    setDescription("");
    setSelectedIcon(CATEGORY_ICON_OPTIONS[0].value);
    setError(null);
    onOpenChange(false);
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setName("");
      setLimit("");
      setDescription("");
      setSelectedIcon(CATEGORY_ICON_OPTIONS[0].value);
      setError(null);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm bg-surface p-0 overflow-hidden border-outline-variant/30 flex flex-col max-h-[90dvh] rounded-t-2xl sm:rounded-2xl gap-0">
        <DialogHeader className="px-6 pr-12 py-4 border-b border-outline-variant/50 bg-surface-container-lowest rounded-t-2xl shrink-0">
          <DialogTitle className="font-h3 text-h3 text-on-surface">
            {t.ADD_MODAL_TITLE}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            {/* Icon Selector Grid (full ICON_MAP options) */}
            <div className="space-y-3">
              <label className="font-label-md text-on-surface block">{t.ADD_MODAL_ICON_LABEL}</label>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                {CATEGORY_ICON_OPTIONS.map((item) => {
                  const Icon = ICON_MAP[item.value];
                  const isSelected = selectedIcon === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setSelectedIcon(item.value)}
                      aria-label={item.label}
                      className={cn(
                        "w-11 h-11 rounded-full flex items-center justify-center border-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        isSelected
                          ? "bg-primary-container text-on-primary-container border-primary ring-2 ring-primary/20"
                          : "bg-surface-variant/50 text-on-surface-variant border-transparent hover:border-outline-variant"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Name */}
            <div className="space-y-1">
              <label className="font-label-md text-on-surface">{t.ADD_MODAL_NAME_LABEL}</label>
              <FieldInput
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.ADD_MODAL_NAME_PLACEHOLDER}
                maxLength={50}
              />
            </div>

            {/* Description */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="font-label-md text-on-surface">{t.ADD_MODAL_DESCRIPTION_LABEL}</label>
                <span className="text-label-xs font-label-xs text-outline">Optional</span>
              </div>
              <FieldInput
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.ADD_MODAL_DESCRIPTION_PLACEHOLDER}
                maxLength={100}
              />
            </div>

            {/* Monthly Limit */}
            <div className="space-y-1">
              <label className="font-label-md text-on-surface">{t.ADD_MODAL_LIMIT_LABEL}</label>
              <FieldInput
                type="number"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder={t.ADD_MODAL_LIMIT_PLACEHOLDER}
                startAdornment={<span className="font-body-sm">{t.CURRENCY_SYMBOL}</span>}
                className="text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                min="0"
              />
            </div>

            {/* Error */}
            {error && (
              <p className="text-error font-body-sm">{error}</p>
            )}
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex gap-3 p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 border-t border-outline-variant/50 bg-surface-container-lowest shrink-0 mt-auto">
            <Button
              type="button"
              variant="tonal"
              size="touch"
              onClick={() => handleOpenChange(false)}
              className="flex-1"
            >
              {t.ADD_MODAL_BTN_CANCEL}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="touch"
              className="flex-1 shadow-sm"
            >
              {t.ADD_MODAL_BTN_ADD}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
