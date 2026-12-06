"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { formatCurrency } from "@/lib/formatters";
import { MOTION_TOKENS, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface AnimatedCurrencyProps {
  value: number;
  showDecimals?: boolean;
  className?: string;
}

export function AnimatedCurrency({
  value,
  showDecimals,
  className,
}: AnimatedCurrencyProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const currentRef = useRef<number>(value);
  const mountedRef = useRef<boolean>(false);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    if (!mountedRef.current) {
      mountedRef.current = true;
      currentRef.current = value;
      el.textContent = formatCurrency(value, { showDecimals });
      return;
    }

    if (currentRef.current === value || prefersReducedMotion()) {
      currentRef.current = value;
      el.textContent = formatCurrency(value, { showDecimals });
      return;
    }

    const proxy = { amount: currentRef.current };
    const tween = gsap.to(proxy, {
      amount: value,
      duration: MOTION_TOKENS.duration.counter,
      ease: MOTION_TOKENS.ease.out,
      onUpdate: () => {
        currentRef.current = proxy.amount;
        if (spanRef.current) {
          spanRef.current.textContent = formatCurrency(proxy.amount, {
            showDecimals,
          });
        }
      },
      onComplete: () => {
        currentRef.current = value;
        if (spanRef.current) {
          spanRef.current.textContent = formatCurrency(value, { showDecimals });
        }
      },
    });

    return () => {
      tween.kill();
    };
  }, [value, showDecimals]);

  return (
    <span ref={spanRef} className={cn("tabular-nums", className)}>
      {formatCurrency(value, { showDecimals })}
    </span>
  );
}
