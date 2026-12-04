"use client";

import {
  useTheme,
  setThemePalette,
  setColorMode,
  type ThemePalette,
  type ColorMode,
} from "@/lib/theme";
import { playUiSound } from "@/lib/sound-effects";
import { SETTINGS_STRINGS as t } from "@/locale/settings";

const PALETTE_OPTIONS: ReadonlyArray<{
  value: ThemePalette;
  name: string;
  badge: string;
  description: string;
  icon: string;
  swatches: readonly string[];
}> = [
  {
    value: "emerald",
    name: t.THEME_EMERALD_NAME,
    badge: t.THEME_EMERALD_BADGE,
    description: t.THEME_EMERALD_DESC,
    icon: "spa",
    swatches: ["#006b2c", "#00873a", "#eff4ff", "#0b1c30"],
  },
  {
    value: "charlotte",
    name: t.THEME_CHARLOTTE_NAME,
    badge: t.THEME_CHARLOTTE_BADGE,
    description: t.THEME_CHARLOTTE_DESC,
    icon: "wb_twilight",
    swatches: ["#2b5b84", "#9dbdd4", "#e8c995", "#78968a", "#a82e3b"],
  },
];

const MODE_OPTIONS: ReadonlyArray<{
  value: ColorMode;
  name: string;
  description: string;
  icon: string;
}> = [
  {
    value: "light",
    name: t.MODE_LIGHT_NAME,
    description: t.MODE_LIGHT_DESC,
    icon: "light_mode",
  },
  {
    value: "dark",
    name: t.MODE_DARK_NAME,
    description: t.MODE_DARK_DESC,
    icon: "nights_stay",
  },
];

export function ThemeAppearanceCard() {
  const { palette, mode, isCharlotte } = useTheme();

  const handlePaletteKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    current: ThemePalette
  ) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next: ThemePalette = current === "emerald" ? "charlotte" : "emerald";
      setThemePalette(next);
    }
  };

  const handleModeKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    current: ColorMode
  ) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next: ColorMode = current === "light" ? "dark" : "light";
      setColorMode(next);
    }
  };

  return (
    <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-6 space-y-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-h2 text-lg font-bold text-on-surface mb-1">
            {t.APPEARANCE_TITLE}
          </h2>
          <p className="text-on-surface-variant text-sm max-w-2xl">
            {t.APPEARANCE_SUBTITLE}
          </p>
        </div>
        <button
          type="button"
          onClick={() => playUiSound("pop")}
          className="min-h-11 px-4 py-2 rounded-xl border border-outline-variant/60 bg-surface-container-low hover:bg-surface-container text-on-surface font-label-md text-xs flex items-center gap-2 self-start sm:self-auto transition-colors active:scale-98 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            music_note
          </span>
          {t.BTN_TEST_CHIME}
        </button>
      </div>

      {/* Theme Palette Radiogroup */}
      <div className="space-y-2.5">
        <p
          id="theme-palette-label"
          className="font-label-xs text-xs uppercase tracking-wider text-on-surface-variant"
        >
          {t.APPEARANCE_PALETTE_GROUP_LABEL}
        </p>
        <div
          role="radiogroup"
          aria-labelledby="theme-palette-label"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {PALETTE_OPTIONS.map((opt) => {
            const selected = palette === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onKeyDown={(e) => handlePaletteKeyDown(e, opt.value)}
                onClick={() => setThemePalette(opt.value)}
                className={`min-h-28 text-left p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-4 focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "border-primary bg-primary-fixed/35 shadow-xs"
                    : "border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container-low/70"
                }`}
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        selected
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface-container text-on-surface-variant border-outline-variant/50"
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-xl"
                        style={{ fontVariationSettings: selected ? "'FILL' 1" : "" }}
                        aria-hidden="true"
                      >
                        {opt.icon}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-h3 text-base font-bold text-on-surface">
                          {opt.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label-xs text-[11px] ${
                            opt.value === "charlotte"
                              ? "bg-tertiary-fixed text-on-tertiary-fixed"
                              : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          {opt.badge}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`material-symbols-outlined text-xl shrink-0 ${
                      selected ? "text-primary" : "text-outline-variant"
                    }`}
                    style={{ fontVariationSettings: selected ? "'FILL' 1" : "" }}
                    aria-hidden="true"
                  >
                    {selected ? "check_circle" : "radio_button_unchecked"}
                  </span>
                </div>

                {/* Sampled Palette Swatches */}
                <div className="flex items-center gap-2 pt-1" aria-hidden="true">
                  {opt.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-6 h-6 rounded-full border border-black/10 dark:border-white/15 shadow-2xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lighting Mode Radiogroup */}
      <div className="space-y-2.5">
        <p
          id="lighting-mode-label"
          className="font-label-xs text-xs uppercase tracking-wider text-on-surface-variant"
        >
          {t.APPEARANCE_MODE_GROUP_LABEL}
        </p>
        <div
          role="radiogroup"
          aria-labelledby="lighting-mode-label"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {MODE_OPTIONS.map((opt) => {
            const selected = mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onKeyDown={(e) => handleModeKeyDown(e, opt.value)}
                onClick={() => setColorMode(opt.value)}
                className={`min-h-14 px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "border-primary bg-primary-fixed/35 text-on-surface"
                    : "border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container-low/70 text-on-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`material-symbols-outlined text-xl ${
                      selected ? "text-primary" : "text-on-surface-variant"
                    }`}
                    style={{ fontVariationSettings: selected ? "'FILL' 1" : "" }}
                    aria-hidden="true"
                  >
                    {opt.icon}
                  </span>
                  <div>
                    <p className="font-label-md text-sm font-bold text-on-surface">
                      {opt.name}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {opt.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`material-symbols-outlined text-lg shrink-0 ${
                    selected ? "text-primary" : "text-outline-variant"
                  }`}
                  style={{ fontVariationSettings: selected ? "'FILL' 1" : "" }}
                  aria-hidden="true"
                >
                  {selected ? "check_circle" : "radio_button_unchecked"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Miniature Horizon Preview Strip */}
      <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-low/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-label-xs text-[11px] uppercase tracking-wider text-on-surface-variant">
            {t.PREVIEW_LABEL}
          </p>
          <p
            className={`text-base text-on-surface ${
              isCharlotte ? "keepsake-serif italic" : "font-body-base"
            }`}
          >
            {t.PREVIEW_KEEPSAKE_NOTE}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-display text-2xl font-extrabold text-on-surface tabular-nums">
            ₱18,450
          </span>
          <span className="px-3 py-1.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-xs text-xs tabular-nums shadow-2xs">
            {t.PREVIEW_SAFE_PILL}
          </span>
        </div>
      </div>
    </div>
  );
}
