import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const fieldInputVariants = cva(
  "w-full rounded-lg border text-body-sm font-body-sm text-on-surface placeholder:text-on-surface-variant/60 outline-none focus-visible:ring-2 transition-colors disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      surface: {
        lowest: "bg-surface-container-lowest",
        low: "bg-surface-container-low",
        bright: "bg-surface-bright",
      },
      state: {
        default:
          "border-outline-variant focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30",
        error:
          "border-error bg-error-container/15 text-error focus-visible:border-error focus-visible:ring-2 focus-visible:ring-error/30",
      },
      density: {
        touch: "min-h-11 px-3 py-2",
        compact: "min-h-9 px-2.5 py-1.5",
      },
    },
    defaultVariants: {
      surface: "lowest",
      state: "default",
      density: "touch",
    },
  }
);

export interface FieldInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    VariantProps<typeof fieldInputVariants> {
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  wrapperClassName?: string;
  ref?: React.Ref<HTMLInputElement>;
}

function FieldInput({
  className,
  surface,
  state,
  density,
  startAdornment,
  endAdornment,
  wrapperClassName,
  ref,
  ...props
}: FieldInputProps) {
  const isAriaInvalid =
    Boolean(props["aria-invalid"]) && props["aria-invalid"] !== "false";
  const resolvedState = state ?? (isAriaInvalid ? "error" : "default");

  const inputEl = (
    <input
      ref={ref}
      data-slot="field-input"
      className={cn(
        fieldInputVariants({ surface, state: resolvedState, density }),
        startAdornment && "pl-10",
        endAdornment && "pr-10",
        className
      )}
      {...props}
    />
  );

  if (!startAdornment && !endAdornment) {
    return inputEl;
  }

  return (
    <div className={cn("relative flex items-center", wrapperClassName)}>
      {startAdornment ? (
        <span className="pointer-events-none absolute left-3 flex items-center text-on-surface-variant">
          {startAdornment}
        </span>
      ) : null}
      {inputEl}
      {endAdornment ? (
        <span className="absolute right-3 flex items-center text-on-surface-variant">
          {endAdornment}
        </span>
      ) : null}
    </div>
  );
}

export { FieldInput, fieldInputVariants };
