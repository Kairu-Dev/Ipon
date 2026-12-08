"use client";

import { useState, useRef, useEffect } from "react";
import { useUser, useClerk } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";
import { dashboardLocale } from "@/locale/dashboard";
import {
  useTheme,
  toggleThemePalette,
  toggleColorMode,
} from "@/lib/theme";
import {
  isSoundMuted,
  setSoundMuted,
  playUiSound,
} from "@/lib/sound-effects";

export function UserProfileMenu() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const { isCharlotte, isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted());
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleToggleSoundMute = () => {
    const nextMuted = !soundMuted;
    setSoundMutedState(nextMuted);
    setSoundMuted(nextMuted);
    if (!nextMuted) {
      playUiSound("pop");
    }
  };

  if (!isLoaded || !user) {
    return <div className="w-8 h-8 rounded-full bg-surface-container animate-pulse" />;
  }

  const name = user.fullName || user.firstName || "User";
  const email = user.primaryEmailAddress?.emailAddress || "";
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="User profile menu"
        aria-expanded={isOpen}
        className="w-9 h-9 rounded-full overflow-hidden border border-outline-variant/60 hover:ring-2 hover:ring-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-all flex items-center justify-center bg-primary/10 text-primary font-bold text-xs cursor-pointer"
      >
        {user.imageUrl ? (
          <Image
            src={user.imageUrl}
            alt={name}
            width={36}
            height={36}
            className="w-full h-full object-cover"
            unoptimized
          />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      {isOpen && (
        <div
          data-testid="user-profile-popover"
          className="absolute right-0 mt-2 w-72 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-4 py-3 border-b border-outline-variant/30">
            <p className="font-semibold text-sm text-on-surface truncate">{name}</p>
            <p className="text-xs text-on-surface-variant truncate">{email}</p>
          </div>

          <div className="px-3 py-2.5 border-b border-outline-variant/30 space-y-1">
            <p className="px-1 pb-1 font-label-xs text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              {dashboardLocale.profileMenu.preferencesHeading}
            </p>

            <button
              type="button"
              onClick={() => toggleThemePalette()}
              data-testid="theme-palette-toggle"
              aria-label={
                isCharlotte
                  ? dashboardLocale.theme.switchToEmerald
                  : dashboardLocale.theme.switchToHorizon
              }
              className="w-full min-h-9 px-2.5 py-1.5 rounded-xl flex items-center justify-between text-sm text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  style={{ fontVariationSettings: isCharlotte ? "'FILL' 1" : "" }}
                  aria-hidden="true"
                >
                  {isCharlotte ? "wb_twilight" : "palette"}
                </span>
                <span>{dashboardLocale.profileMenu.themeLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant font-label-xs text-xs font-semibold">
                {isCharlotte
                  ? dashboardLocale.theme.horizonShort
                  : dashboardLocale.theme.emeraldShort}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleColorMode()}
              data-testid="color-mode-toggle"
              aria-label={
                isDark
                  ? dashboardLocale.theme.switchToLight
                  : dashboardLocale.theme.switchToDark
              }
              className="w-full min-h-9 px-2.5 py-1.5 rounded-xl flex items-center justify-between text-sm text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  style={{ fontVariationSettings: isDark ? "'FILL' 1" : "" }}
                  aria-hidden="true"
                >
                  {isDark ? "nights_stay" : "light_mode"}
                </span>
                <span>{dashboardLocale.profileMenu.modeLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant font-label-xs text-xs font-semibold">
                {isDark
                  ? dashboardLocale.profileMenu.modeDark
                  : dashboardLocale.profileMenu.modeLight}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleSoundMute}
              data-testid="sound-mute-toggle"
              aria-label={soundMuted ? "Unmute UI sounds" : "Mute UI sounds"}
              className="w-full min-h-9 px-2.5 py-1.5 rounded-xl flex items-center justify-between text-sm text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  {soundMuted ? "volume_off" : "volume_up"}
                </span>
                <span>{dashboardLocale.profileMenu.soundLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant font-label-xs text-xs font-semibold">
                {soundMuted
                  ? dashboardLocale.profileMenu.soundMuted
                  : dashboardLocale.profileMenu.soundOn}
              </span>
            </button>
          </div>

          <div className="py-1">
            <Link
              href="/dashboard/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-sm text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                settings
              </span>
              {dashboardLocale.profileMenu.accountSettings}
            </Link>
          </div>

          <div className="pt-1 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/login" })}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-error hover:bg-error-container/30 transition-colors cursor-pointer text-left"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                logout
              </span>
              {dashboardLocale.profileMenu.logOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
