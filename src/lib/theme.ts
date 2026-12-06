"use client";
// src/lib/theme.ts
// Client-side reactive theme engine supporting:
// - Palettes: "emerald" (Classic Ipon default) | "charlotte" (Hoshinoumi Horizon & Kimi no Moji Afterglow)
// - Lighting: "light" (Daylight) | "dark" (Stargazing Observatory / Night)

import { useSyncExternalStore } from "react";
import {
  THEME_STORAGE_KEY,
  COLOR_MODE_STORAGE_KEY,
  THEME_INIT_SCRIPT,
  type ThemePalette,
  type ColorMode,
} from "./theme-script";

export {
  THEME_STORAGE_KEY,
  COLOR_MODE_STORAGE_KEY,
  THEME_INIT_SCRIPT,
  type ThemePalette,
  type ColorMode,
};

export interface ThemeSnapshot {
  palette: ThemePalette;
  mode: ColorMode;
  isCharlotte: boolean;
  isDark: boolean;
}

const THEME_EVENT = "ipon-theme-change";

const SERVER_SNAPSHOT: ThemeSnapshot = Object.freeze({
  palette: "emerald",
  mode: "light",
  isCharlotte: false,
  isDark: false,
});

let cachedSnapshot: ThemeSnapshot | null = null;
type RippleRunner = (commit: () => void) => void;
let activeRippleRunner: RippleRunner | null = null;

export function registerRippleRunner(runner: RippleRunner | null): void {
  activeRippleRunner = runner;
}

function isValidPalette(val: string | null): val is ThemePalette {
  return val === "emerald" || val === "charlotte";
}

function isValidColorMode(val: string | null): val is ColorMode {
  return val === "light" || val === "dark";
}

function readPaletteFromClient(): ThemePalette {
  if (typeof window === "undefined") return "emerald";
  try {
    const domAttr = document.documentElement.getAttribute("data-theme");
    if (isValidPalette(domAttr)) return domAttr;
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidPalette(stored) ? stored : "emerald";
  } catch {
    return "emerald";
  }
}

function readColorModeFromClient(): ColorMode {
  if (typeof window === "undefined") return "light";
  try {
    if (document.documentElement.classList.contains("dark")) return "dark";
    const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return isValidColorMode(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

function buildSnapshot(palette: ThemePalette, mode: ColorMode): ThemeSnapshot {
  if (
    cachedSnapshot &&
    cachedSnapshot.palette === palette &&
    cachedSnapshot.mode === mode
  ) {
    return cachedSnapshot;
  }
  cachedSnapshot = Object.freeze({
    palette,
    mode,
    isCharlotte: palette === "charlotte",
    isDark: mode === "dark",
  });
  return cachedSnapshot;
}

function applyThemeToDom(palette: ThemePalette, mode: ColorMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = palette;
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
}

function notifyThemeListeners(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function getThemePalette(): ThemePalette {
  return getThemeSnapshot().palette;
}

export function getColorMode(): ColorMode {
  return getThemeSnapshot().mode;
}

export function getThemeSnapshot(): ThemeSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  if (cachedSnapshot) return cachedSnapshot;
  const palette = readPaletteFromClient();
  const mode = readColorModeFromClient();
  return buildSnapshot(palette, mode);
}

export function setThemePalette(palette: ThemePalette): void {
  const current = getThemeSnapshot();
  const next = buildSnapshot(palette, current.mode);
  applyThemeToDom(next.palette, next.mode);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, palette);
    } catch {
      // ignore storage quota errors
    }
  }
  notifyThemeListeners();
}

export function setColorMode(mode: ColorMode): void {
  const current = getThemeSnapshot();
  const next = buildSnapshot(current.palette, mode);
  applyThemeToDom(next.palette, next.mode);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage quota errors
    }
  }
  notifyThemeListeners();
}

export function toggleThemePalette(): ThemePalette {
  const next: ThemePalette =
    getThemePalette() === "charlotte" ? "emerald" : "charlotte";
  if (activeRippleRunner) {
    activeRippleRunner(() => setThemePalette(next));
  } else {
    setThemePalette(next);
  }
  return next;
}

export function toggleColorMode(): ColorMode {
  const next: ColorMode = getColorMode() === "dark" ? "light" : "dark";
  if (activeRippleRunner) {
    activeRippleRunner(() => setColorMode(next));
  } else {
    setColorMode(next);
  }
  return next;
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (
      e.key === THEME_STORAGE_KEY ||
      e.key === COLOR_MODE_STORAGE_KEY ||
      e.key === null
    ) {
      cachedSnapshot = null;
      const fresh = getThemeSnapshot();
      applyThemeToDom(fresh.palette, fresh.mode);
      onStoreChange();
    }
  };

  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

/**
 * Tear-free React 19 hook returning the active theme palette and lighting mode.
 */
export function useTheme(): ThemeSnapshot {
  return useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );
}

/** Reset cached snapshot for isolated unit tests. */
export function __resetThemeForTests(): void {
  cachedSnapshot = null;
  activeRippleRunner = null;
}
