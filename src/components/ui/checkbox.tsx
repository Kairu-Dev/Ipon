"use client"

import * as React from "react"
import { Check, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  indeterminate?: boolean
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, checked, indeterminate = false, ...props }, ref) => {
    const innerRef = React.useRef<HTMLInputElement | null>(null)

    React.useImperativeHandle(ref, () => innerRef.current as HTMLInputElement)

    React.useEffect(() => {
      if (innerRef.current) {
        innerRef.current.indeterminate = Boolean(indeterminate && !checked)
      }
    }, [indeterminate, checked])

    const isActive = Boolean(checked || indeterminate)

    return (
      <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0">
        <input
          ref={innerRef}
          type="checkbox"
          checked={checked}
          data-slot="checkbox"
          className={cn(
            "peer absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 m-0",
            className
          )}
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            "w-4 h-4 rounded-[4px] border flex items-center justify-center transition-all duration-150 pointer-events-none",
            isActive
              ? "bg-primary border-primary text-on-primary shadow-2xs"
              : "bg-surface-container-lowest border-outline-variant/80 peer-hover:border-primary/70",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30 peer-focus-visible:border-primary"
          )}
        >
          {checked ? (
            <Check className="w-3 h-3 stroke-[2.75]" />
          ) : indeterminate ? (
            <Minus className="w-3 h-3 stroke-[2.75]" />
          ) : null}
        </span>
      </span>
    )
  }
)
Checkbox.displayName = "Checkbox"

export { Checkbox }
