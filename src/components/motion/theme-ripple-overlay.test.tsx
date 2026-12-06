import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, act } from "@testing-library/react";
import gsap from "gsap";
import { ThemeRippleOverlay } from "./theme-ripple-overlay";
import {
  getThemePalette,
  getColorMode,
  toggleThemePalette,
  toggleColorMode,
  __resetThemeForTests,
} from "@/lib/theme";

describe("ThemeRippleOverlay", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    __resetThemeForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a pointer-event-transparent, aria-hidden overlay with 3 ripple rings", () => {
    const { container } = render(<ThemeRippleOverlay />);
    const overlay = container.querySelector('[data-testid="theme-ripple-overlay"]');
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay?.className).toContain("pointer-events-none");
    expect(overlay?.querySelectorAll('[data-ripple-ring="true"]').length).toBe(3);
  });

  it("bypasses GSAP animation and commits immediately when prefers-reduced-motion is enabled", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);
    const timelineSpy = vi.spyOn(gsap, "timeline");

    render(<ThemeRippleOverlay />);

    act(() => {
      toggleThemePalette();
    });

    expect(getThemePalette()).toBe("charlotte");
    expect(timelineSpy).not.toHaveBeenCalled();
  });

  it("cancels in-flight ripple on rapid consecutive toggles and commits latest state", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
    } as MediaQueryList);

    const killFns: ReturnType<typeof vi.fn>[] = [];
    vi.spyOn(gsap, "timeline").mockImplementation(() => {
      const kill = vi.fn();
      killFns.push(kill);
      const mockTl = {
        set: vi.fn().mockReturnThis(),
        to: vi.fn().mockReturnThis(),
        fromTo: vi.fn().mockReturnThis(),
        kill,
      };
      return mockTl as unknown as gsap.core.Timeline;
    });

    const { unmount } = render(<ThemeRippleOverlay />);

    act(() => {
      toggleColorMode();
      toggleColorMode();
    });

    expect(getColorMode()).toBe("light");
    expect(killFns.length).toBe(2);
    expect(killFns[0]).toHaveBeenCalledTimes(1);

    unmount();
    expect(killFns[1]).toHaveBeenCalledTimes(1);
  });
});
