export const MOTION_TOKENS = {
  duration: {
    fast: 0.16,
    base: 0.22,
    counter: 0.2,
    ripple: 0.85,
  },
  ease: {
    out: "power3.out",
    sineOut: "sine.out",
  },
  staggerCap: 0.25,
} as const;

export type TimeOfDayMood = "morning" | "golden" | "night";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function getTimeOfDayMood(
  hour?: number,
  isDark?: boolean
): TimeOfDayMood {
  if (isDark) return "night";
  const resolvedHour =
    typeof hour === "number" && Number.isFinite(hour)
      ? ((Math.floor(hour) % 24) + 24) % 24
      : new Date().getHours();

  if (resolvedHour >= 5 && resolvedHour < 16) return "morning";
  if (resolvedHour >= 16 && resolvedHour < 19) return "golden";
  return "night";
}
