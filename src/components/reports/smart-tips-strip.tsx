"use client";

import { useState } from "react";
import Link from "next/link";
import { TIPS_UI_STRINGS as t } from "@/locale/tips";
import type { SurfacedTip } from "@/lib/finance/tips";
import { cn } from "@/lib/utils";
import { Sparkles, ChevronDown, ArrowRight, X } from "lucide-react";

interface SmartTipsStripProps {
  tips: SurfacedTip[];
  onDismiss: (ruleId: string, cooldownDays: number) => void;
}

export function SmartTipsStrip({ tips, onDismiss }: SmartTipsStripProps) {
  const [expandedTipId, setExpandedTipId] = useState<string | null>(null);

  if (tips.length === 0) {
    return (
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 space-y-1.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="font-h3 text-base font-bold text-on-surface">
            {t.EMPTY_TITLE}
          </h2>
        </div>
        <p className="font-body-sm text-xs text-on-surface-variant">
          {t.EMPTY_DESC}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/50 p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
        <div>
          <h2 className="font-h3 text-base font-bold text-on-surface">
            {t.SECTION_HEADING}
          </h2>
          <p className="font-body-sm text-xs text-on-surface-variant">
            {t.SECTION_SUBTITLE}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {tips.map((tip) => {
          const isExpanded = expandedTipId === tip.id;
          return (
            <article
              key={tip.id}
              className={cn(
                "rounded-xl border p-4 flex flex-col justify-between gap-3",
                tip.severity === "high"
                  ? "bg-error/5 border-error/30"
                  : tip.severity === "positive"
                    ? "bg-primary/5 border-primary/30"
                    : "bg-surface-container-low/70 border-outline-variant/50"
              )}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-label-md text-sm font-bold text-on-surface">
                    {tip.title}
                  </h3>
                  <button
                    type="button"
                    aria-label={`${t.BTN_DISMISS}: ${tip.title}`}
                    onClick={() => onDismiss(tip.id, tip.cooldownDays)}
                    className="min-w-11 min-h-11 -mt-2 -mr-2 flex items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="font-body-sm text-xs text-on-surface-variant leading-relaxed">
                  {tip.body}
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedTipId(isExpanded ? null : tip.id)
                  }
                  className="min-h-11 w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-on-surface-variant hover:text-on-surface font-label-xs text-xs flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span>{t.WHY_TRIGGER}</span>
                  <ChevronDown
                    className={cn(
                      "w-3.5 h-3.5 transition-transform",
                      isExpanded && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>

                {isExpanded && (
                  <p className="font-body-sm text-xs text-on-surface-variant bg-surface-container-lowest/90 border border-outline-variant/40 rounded-lg p-2.5">
                    {tip.whyTriggered}
                  </p>
                )}

                {tip.actionHref && tip.actionLabel && (
                  <Link
                    href={tip.actionHref}
                    className="min-h-11 px-3 py-2 rounded-xl bg-primary text-on-primary font-label-xs text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <span>{tip.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
