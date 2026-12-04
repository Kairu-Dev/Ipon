"use client";

import { useEffect, useState, useId } from "react";
import { Calculator, X } from "lucide-react";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import { cn } from "@/lib/utils";

export interface FormulaItem {
  title: string;
  formula: string;
  liveValue?: string;
  detail?: string;
}

interface FormulaDrawerProps {
  items: FormulaItem[];
  triggerClassName?: string;
  triggerLabel?: string;
}

export function FormulaDrawer({
  items,
  triggerClassName,
  triggerLabel = f.TRIGGER_LABEL,
}: FormulaDrawerProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "min-h-11 px-3 py-1.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label-xs text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer",
          triggerClassName
        )}
      >
        <Calculator className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        <span>{triggerLabel}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest border border-outline-variant/60 shadow-xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-outline-variant/40">
              <div>
                <h2 id={titleId} className="font-h3 text-lg font-bold text-on-surface">
                  {f.DRAWER_TITLE}
                </h2>
                <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {f.DRAWER_SUBTITLE}
                </p>
              </div>
              <button
                type="button"
                aria-label={f.BTN_CLOSE}
                onClick={() => setOpen(false)}
                className="min-w-11 min-h-11 flex items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {items.map((item) => (
                <div
                  key={item.title}
                  className="p-3.5 rounded-xl bg-surface-container-low/75 border border-outline-variant/40 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-label-md text-sm font-bold text-on-surface">
                      {item.title}
                    </h3>
                    {item.liveValue && (
                      <span className="font-currency text-sm font-bold text-primary tabular-nums">
                        {item.liveValue}
                      </span>
                    )}
                  </div>
                  <p className="font-body-sm text-xs text-on-surface">
                    {item.formula}
                  </p>
                  {item.detail && (
                    <p className="font-body-sm text-[11px] text-on-surface-variant tabular-nums">
                      {item.detail}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
