"use client";

import { cn } from "@/lib/utils";

interface PaydayHorizonRingProps {
  progressPct: number;
  daysLeft: number;
  timelineLabel: string;
  daysShortLabel: string;
  isNegative?: boolean;
  className?: string;
}

const RING_SIZE = 96;
const STROKE_WIDTH = 7;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function PaydayHorizonRing({
  progressPct,
  daysLeft,
  timelineLabel,
  daysShortLabel,
  isNegative = false,
  className,
}: PaydayHorizonRingProps) {
  const clampedPct = Math.max(0, Math.min(100, Math.round(progressPct)));
  const visualPct = Math.max(4, clampedPct);
  const dashOffset = CIRCUMFERENCE * (1 - visualPct / 100);

  return (
    <div
      role="progressbar"
      aria-valuenow={clampedPct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={timelineLabel}
      data-testid="payday-horizon-ring"
      data-negative={isNegative ? "true" : "false"}
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 w-[88px] h-[88px] sm:w-[96px] sm:h-[96px]",
        isNegative ? "text-error" : "text-on-primary",
        className
      )}
    >
      <svg
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        className="w-full h-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE_WIDTH}
          className="opacity-20"
        />
        <circle
          data-testid="payday-horizon-ring-arc"
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none pointer-events-none">
        <span
          className={cn(
            "font-currency text-xl sm:text-2xl font-extrabold tabular-nums",
            isNegative ? "text-on-error-container" : "text-on-primary"
          )}
        >
          {daysLeft}
        </span>
        <span
          className={cn(
            "mt-0.5 font-label-xs text-[10px] font-semibold uppercase tracking-wide",
            isNegative ? "text-on-surface-variant" : "horizon-hero-label text-on-primary/85"
          )}
        >
          {daysShortLabel}
        </span>
      </div>
    </div>
  );
}
