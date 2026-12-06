"use client";

import { useState } from "react";
import { Calculator } from "lucide-react";
import { FORMULA_DRAWER_STRINGS as f } from "@/locale/formulas";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "min-h-11 px-3 py-1.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label-xs text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer",
          triggerClassName
        )}
      >
        <Calculator
          className="w-3.5 h-3.5 text-current opacity-90 shrink-0"
          aria-hidden="true"
        />
        <span>{triggerLabel}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen} modal={false}>
        <DialogContent
          variant="drawer"
          hideOverlayOnDesktop
          className="bg-surface-container-lowest p-0 overflow-hidden flex flex-col gap-0 sm:w-[420px] max-h-[85dvh] sm:max-h-none"
        >
          <DialogHeader className="px-5 pr-14 py-4 border-b border-outline-variant/40 bg-surface-container-lowest gap-0.5">
            <DialogTitle className="font-h3 text-base sm:text-lg font-bold text-on-surface">
              {f.DRAWER_TITLE}
            </DialogTitle>
            <DialogDescription className="font-body-sm text-xs text-on-surface-variant leading-relaxed">
              {f.DRAWER_SUBTITLE}
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 overflow-y-auto space-y-3 flex-1">
            {items.map((item) => (
              <div
                key={item.title}
                className="p-4 rounded-xl bg-surface-container-low/75 border border-outline-variant/40 space-y-1.5"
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
                <p className="font-body-sm text-xs text-on-surface leading-relaxed">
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
        </DialogContent>
      </Dialog>
    </>
  );
}
