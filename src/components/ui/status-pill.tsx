import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const statusPillVariants = cva(
  "inline-flex items-center rounded-full border whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral:
          "bg-surface-container-low text-on-surface-variant border-outline-variant/50",
        positive:
          "bg-primary-fixed text-on-primary-fixed border-primary/25",
        warning:
          "bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/30",
        error:
          "bg-error-container text-on-error-container border-error/30",
        info:
          "bg-secondary-container text-on-secondary-container border-outline-variant/50",
      },
      size: {
        xs: "px-2 py-0.5 text-label-xs font-label-xs gap-1",
        sm: "px-2.5 py-1 text-label-xs font-label-xs gap-1.5",
      },
    },
    defaultVariants: {
      tone: "neutral",
      size: "xs",
    },
  }
);

export interface StatusPillProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusPillVariants> {
  ref?: React.Ref<HTMLSpanElement>;
}

function StatusPill({
  className,
  tone,
  size,
  ref,
  ...props
}: StatusPillProps) {
  return (
    <span
      ref={ref}
      data-slot="status-pill"
      className={cn(statusPillVariants({ tone, size }), className)}
      {...props}
    />
  );
}

export { StatusPill, statusPillVariants };
