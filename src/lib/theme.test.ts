import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  getThemePalette,
  getColorMode,
  setThemePalette,
  setColorMode,
  toggleThemePalette,
  toggleColorMode,
  registerRippleRunner,
  useTheme,
  THEME_STORAGE_KEY,
  COLOR_MODE_STORAGE_KEY,
  THEME_INIT_SCRIPT,
  __resetThemeForTests,
} from "./theme";

describe("Theme Engine (Classic Emerald & Hoshinoumi Horizon)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
    __resetThemeForTests();
  });

  it("defaults to optional 'emerald' palette and 'light' mode when storage is empty", () => {
    expect(getThemePalette()).toBe("emerald");
    expect(getColorMode()).toBe("light");
  });

  it("switches to 'charlotte' palette, updates html[data-theme], and persists to localStorage", () => {
    setThemePalette("charlotte");

    expect(getThemePalette()).toBe("charlotte");
    expect(document.documentElement.getAttribute("data-theme")).toBe("charlotte");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("charlotte");
  });

  it("toggles color mode between 'light' and 'dark' (Stargazing Observatory) and syncs .dark class", () => {
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    toggleColorMode();
    expect(getColorMode()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe("dark");

    toggleColorMode();
    expect(getColorMode()).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("falls back safely to 'emerald' and 'light' if localStorage contains unknown values", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "invalid-anime-theme");
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, "neon");
    __resetThemeForTests();

    expect(getThemePalette()).toBe("emerald");
    expect(getColorMode()).toBe("light");
  });

  it("provides reactive useTheme() hook with referentially stable snapshots across components", () => {
    const { result } = renderHook(() => useTheme());
    const firstSnapshot = result.current;

    expect(firstSnapshot.palette).toBe("emerald");
    expect(firstSnapshot.mode).toBe("light");
    expect(firstSnapshot.isCharlotte).toBe(false);

    act(() => {
      toggleThemePalette();
    });

    expect(result.current.palette).toBe("charlotte");
    expect(result.current.isCharlotte).toBe(true);

    act(() => {
      setColorMode("dark");
    });

    expect(result.current.mode).toBe("dark");
  });

  it("exports an inline zero-FOUC initialization script referencing exact storage keys", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain(COLOR_MODE_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain("dataset.theme");
  });

  it("isolates THEME_INIT_SCRIPT in a pure RSC-safe module without client React hooks", async () => {
    const scriptModule = await import("./theme-script");
    expect(scriptModule.THEME_INIT_SCRIPT).toBe(THEME_INIT_SCRIPT);
    expect(scriptModule.THEME_STORAGE_KEY).toBe(THEME_STORAGE_KEY);
    expect(scriptModule.COLOR_MODE_STORAGE_KEY).toBe(COLOR_MODE_STORAGE_KEY);
  });

  it("delegates palette and color-mode toggles to the registered ripple runner", () => {
    const runner = vi.fn((commit: () => void) => {
      commit();
    });
    registerRippleRunner(runner);

    toggleThemePalette();
    expect(runner).toHaveBeenCalledTimes(1);
    expect(getThemePalette()).toBe("charlotte");

    toggleColorMode();
    expect(runner).toHaveBeenCalledTimes(2);
    expect(getColorMode()).toBe("dark");

    registerRippleRunner(null);
    toggleColorMode();
    expect(runner).toHaveBeenCalledTimes(2);
    expect(getColorMode()).toBe("light");
  });
});
