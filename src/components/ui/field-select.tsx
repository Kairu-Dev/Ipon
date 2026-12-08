import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { fieldInputVariants } from "@/components/ui/field-input";

export interface FieldSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    VariantProps<typeof fieldInputVariants> {
  ref?: React.Ref<HTMLSelectElement>;
}

function FieldSelect({
  className,
  surface,
  state,
  density,
  ref,
  children,
  ...props
}: FieldSelectProps) {
  const isAriaInvalid =
    Boolean(props["aria-invalid"]) && props["aria-invalid"] !== "false";
  const resolvedState = state ?? (isAriaInvalid ? "error" : "default");

  return (
    <select
      ref={ref}
      data-slot="field-select"
      className={cn(
        fieldInputVariants({ surface, state: resolvedState, density }),
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export { FieldSelect };
