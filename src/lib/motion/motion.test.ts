import { describe, it, expect, afterEach, vi } from "vitest";
import {
  MOTION_TOKENS,
  prefersReducedMotion,
  getTimeOfDayMood,
} from "./index";

describe("src/lib/motion", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes standardized non-bouncy motion tokens", () => {
    expect(MOTION_TOKENS.duration.fast).toBeGreaterThanOrEqual(0.15);
    expect(MOTION_TOKENS.duration.base).toBeLessThanOrEqual(0.25);
    expect(MOTION_TOKENS.duration.ripple).toBeGreaterThan(0.5);
    expect(MOTION_TOKENS.ease.out).toBe("power3.out");
    expect(MOTION_TOKENS.staggerCap).toBeLessThanOrEqual(0.25);
  });

  it("detects prefers-reduced-motion safely when matchMedia matches or is absent", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);
    expect(prefersReducedMotion()).toBe(true);

    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
    } as MediaQueryList);
    expect(prefersReducedMotion()).toBe(false);
  });

  it("derives time-of-day mood deterministically and forces night in dark mode", () => {
    expect(getTimeOfDayMood(8, false)).toBe("morning");
    expect(getTimeOfDayMood(15, false)).toBe("morning");
    expect(getTimeOfDayMood(16, false)).toBe("golden");
    expect(getTimeOfDayMood(18, false)).toBe("golden");
    expect(getTimeOfDayMood(19, false)).toBe("night");
    expect(getTimeOfDayMood(2, false)).toBe("night");
    expect(getTimeOfDayMood(10, true)).toBe("night");
  });
});
