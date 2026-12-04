// src/lib/theme-script.ts
// Pure RSC-safe constants and zero-FOUC inline initialization script.
// Keep free of React client hooks so Server Components (like RootLayout) can import safely.

export type ThemePalette = "emerald" | "charlotte";
export type ColorMode = "light" | "dark";

export const THEME_STORAGE_KEY = "ipon_theme_palette";
export const COLOR_MODE_STORAGE_KEY = "ipon_color_mode";

/**
 * Synchronous inline script injected into <head> to prevent theme/dark-mode FOUC before hydration.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}");var m=localStorage.getItem("${COLOR_MODE_STORAGE_KEY}");var d=document.documentElement;d.dataset.theme=(p==="charlotte"||p==="emerald")?p:"emerald";var dark=m==="dark";d.classList.toggle("dark",dark);d.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;
