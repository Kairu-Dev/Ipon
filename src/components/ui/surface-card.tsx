import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const surfaceCardVariants = cva("text-on-surface", {
  variants: {
    elevation: {
      flat: "bg-surface-container-lowest border border-outline-variant/50",
      raised:
        "bg-surface-container-lowest border border-outline-variant/60 shadow-xs",
      subtle: "bg-surface-container-low border border-outline-variant/40",
      interactive:
        "bg-surface-container-lowest border border-outline-variant/50 transition-colors hover:border-outline-variant hover:bg-surface-container-low/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
    },
    padding: {
      none: "",
      sm: "p-3 sm:p-4",
      md: "p-4 sm:p-6",
      lg: "p-6 sm:p-8",
    },
    radius: {
      xl: "rounded-xl",
      "2xl": "rounded-2xl",
    },
  },
  defaultVariants: {
    elevation: "flat",
    padding: "md",
    radius: "2xl",
  },
});

export interface SurfaceCardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof surfaceCardVariants> {
  ref?: React.Ref<HTMLDivElement>;
}

function SurfaceCard({
  className,
  elevation,
  padding,
  radius,
  ref,
  ...props
}: SurfaceCardProps) {
  return (
    <div
      ref={ref}
      data-slot="surface-card"
      className={cn(surfaceCardVariants({ elevation, padding, radius }), className)}
      {...props}
    />
  );
}

export { SurfaceCard, surfaceCardVariants };
