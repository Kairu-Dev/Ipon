"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CircleHelp } from "lucide-react";
import { useState } from "react";
import { COMMON_STRINGS as t } from "@/locale/common";
import { cn } from "@/lib/utils";

interface InfoTooltipProps {
  content: string;
  children?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  label?: string;
  iconClassName?: string;
}

// Subtle icon, with the touch target extended invisibly to 44px so it takes no extra space.
const triggerClassName =
  "group relative inline-flex items-center gap-1 cursor-pointer outline-none text-left rounded-sm " +
  "after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] " +
  "focus-visible:ring-2 focus-visible:ring-primary/40";

const contentClassName =
  "max-w-[260px] text-left font-body-sm text-body-sm bg-inverse-surface text-inverse-on-surface border-none p-3";

export function InfoTooltip({
  content,
  children,
  side = "top",
  label = t.TIP_DEFAULT_LABEL,
  iconClassName,
}: InfoTooltipProps) {
  const [isTouchDevice] = useState(
    () =>
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(hover: none)").matches
        : false
  );
  const [open, setOpen] = useState(false);

  const triggerContent = (
    <>
      {children}
      <CircleHelp
        aria-hidden="true"
        className={cn(
          "w-3.5 h-3.5 shrink-0 transition-colors",
          iconClassName ??
            "text-on-surface-variant/70 group-hover:text-primary group-focus-visible:text-primary"
        )}
      />
      <span className="sr-only">{label}</span>
    </>
  );

  // Touch devices: tap to open, stays open until dismissed (outside tap or "Got it").
  if (isTouchDevice) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<button type="button" />} className={triggerClassName}>
          {triggerContent}
        </PopoverTrigger>
        <PopoverContent side={side} className={`${contentClassName} w-64 gap-2`}>
          <p>{content}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="self-end min-h-11 px-3 font-label-md text-label-md text-primary-fixed hover:underline"
          >
            {t.TIP_DISMISS}
          </button>
        </PopoverContent>
      </Popover>
    );
  }

  // Pointer devices: hover or keyboard focus.
  return (
    <TooltipProvider delay={300}>
      <Tooltip>
        <TooltipTrigger render={<button type="button" />} className={triggerClassName}>
          {triggerContent}
        </TooltipTrigger>
        <TooltipContent side={side} className={contentClassName}>
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
