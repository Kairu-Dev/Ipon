"use client";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { useClerk, useAuth } from "@clerk/nextjs";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useUIStore } from "@/store/ui-store";
import { AddTransactionModal } from "@/components/transactions";
import { useEnsureUser } from "@/hooks/use-ensure-user";
import { UserProfileMenu } from "@/components/dashboard/user-profile-menu";
import { NotificationCenter } from "@/components/dashboard/notification-center";
import { OnboardingRedirect } from "@/components/onboarding/onboarding-redirect";
import { dashboardLocale } from "@/locale/dashboard";
import {
  playUiSound,
  isSoundMuted,
  setSoundMuted,
} from "@/lib/sound-effects";
import {
  useTheme,
  toggleThemePalette,
  toggleColorMode,
} from "@/lib/theme";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { isLoaded: isClerkLoaded = true, isSignedIn = false } = useAuth();
  const { isAuthenticated, isLoading: isConvexLoading } = useConvexAuth();
  const { isReady } = useEnsureUser();
  const currentUser = useQuery(api.users.getCurrentUser, isReady ? {} : "skip");
  const { signOut } = useClerk();
  const router = useRouter();
  const pathname = usePathname();
  const { isCharlotte, isDark } = useTheme();
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const isSidebarCollapsed = useUIStore((s) => s.isSidebarCollapsed);
  const setSidebarCollapsed = useUIStore((s) => s.setSidebarCollapsed);
  const toggleSidebarCollapsed = useUIStore((s) => s.toggleSidebarCollapsed);
  const backgroundImportTask = useUIStore((s) => s.backgroundImportTask);
  const setBackgroundImportTask = useUIStore((s) => s.setBackgroundImportTask);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ipon_sidebar_collapsed");
      if (saved === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [setSidebarCollapsed]);

  const handleToggleSoundMute = () => {
    const nextMuted = !soundMuted;
    setSoundMutedState(nextMuted);
    setSoundMuted(nextMuted);
    if (!nextMuted) {
      playUiSound("pop");
    }
  };

  useEffect(() => {
    const isInteractive = (el: EventTarget | null): HTMLElement | null => {
      if (!(el instanceof HTMLElement)) return null;
      return el.closest(
        'button, a, [role="tab"], [role="radio"], [role="menuitem"], [draggable="true"], input[type="checkbox"], select'
      );
    };

    let lastHoveredEl: HTMLElement | null = null;

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const target = isInteractive(e.target);
      if (target && target !== lastHoveredEl) {
        lastHoveredEl = target;
        playUiSound("tick");
      } else if (!target) {
        lastHoveredEl = null;
      }
    };

    const onClick = (e: MouseEvent) => {
      const target = isInteractive(e.target);
      if (target) {
        playUiSound("pop");
      }
    };

    document.addEventListener("pointerover", onPointerOver, { passive: true });
    document.addEventListener("click", onClick, { passive: true });
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const handleToggleSidebar = () => {
    const next = !isSidebarCollapsed;
    toggleSidebarCollapsed();
    try {
      window.localStorage.setItem("ipon_sidebar_collapsed", String(next));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        const next = !useUIStore.getState().isSidebarCollapsed;
        useUIStore.getState().setSidebarCollapsed(next);
        try {
          window.localStorage.setItem("ipon_sidebar_collapsed", String(next));
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const isMoreRouteActive =
    pathname === "/dashboard/savings-goals" ||
    pathname === "/dashboard/chat" ||
    pathname === "/dashboard/settings";

  const isOnboardingGateActive =
    isReady &&
    (currentUser === undefined || currentUser?.onboardingStatus === "pending");

  const isResolving =
    !isClerkLoaded ||
    isConvexLoading ||
    (isSignedIn && (!isAuthenticated || !isReady)) ||
    (!isSignedIn && isConvexLoading) ||
    isOnboardingGateActive;

  useEffect(() => {
    if (isClerkLoaded && !isSignedIn && !isConvexLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isClerkLoaded, isSignedIn, isConvexLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMoreOpen]);

  const brandIcon = isCharlotte ? "wb_twilight" : "spa";
  const brandSubtitle = isCharlotte
    ? dashboardLocale.brand.horizonSubtitle
    : dashboardLocale.brand.emeraldSubtitle;

  if (isResolving) {
    return (
      <div className="bg-background text-on-background font-body-base h-screen overflow-hidden flex">
        <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-primary/20 overflow-hidden">
          <div className="h-full bg-primary w-2/5 animate-pulse" />
        </div>

        <aside className="hidden md:flex w-64 border-r border-outline-variant/50 bg-surface-container-lowest flex-col p-4 shrink-0">
          <div className="mb-8 px-4 flex items-center gap-3">
            <div className="w-8 h-8 bg-primary/10 text-primary border border-primary/20 rounded-lg flex items-center justify-center">
              <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                {brandIcon}
              </span>
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight text-primary font-h2">Ipon</div>
              <div className="text-on-surface-variant text-xs font-label-xs">{brandSubtitle}</div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 mt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-9 bg-surface-container-low rounded-lg animate-pulse" />
            ))}
          </div>
        </aside>

        <div className="flex-1 flex flex-col h-full overflow-hidden">
          <div className="h-16 border-b border-outline-variant/50 hidden md:flex items-center justify-end px-8 bg-surface-container-lowest/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-surface-container-low animate-pulse" />
              <div className="w-8 h-8 rounded-full bg-surface-container-low animate-pulse" />
            </div>
          </div>

          <main className="flex-1 p-6 md:p-8 overflow-y-auto w-full horizon-canvas">
            <div className="w-full max-w-[1600px] mx-auto space-y-8">
              <div className="space-y-2">
                <div className="h-8 w-44 bg-surface-container rounded-lg animate-pulse" />
                <p className="sr-only">Loading your dashboard…</p>
                <div className="h-4 w-64 bg-surface-container-low rounded animate-pulse" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-6">
                  <div className="h-60 bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-6 space-y-4 animate-pulse">
                    <div className="h-4 w-32 bg-surface-container rounded" />
                    <div className="h-10 w-48 bg-surface-container rounded-lg" />
                    <div className="h-2 w-full bg-surface-container rounded-full" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-10 bg-surface-container-low rounded-lg" />
                      ))}
                    </div>
                  </div>
                  <div className="h-56 bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-6 animate-pulse" />
                </div>
                <div className="lg:col-span-4 space-y-5">
                  <div className="h-36 bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-5 animate-pulse" />
                  <div className="h-52 bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-5 animate-pulse" />
                </div>
              </div>
            </div>
          </main>
        </div>
        <OnboardingRedirect enabled={isReady} />
      </div>
    );
  }

  if (!isAuthenticated && !isSignedIn) {
    return (
      <div className="bg-background text-on-background font-body-base h-screen overflow-hidden flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-background text-on-background font-body-base h-screen overflow-hidden">
      {/* TopAppBar */}
      <header
        className={`fixed top-0 right-0 ${
          isSidebarCollapsed ? "w-[calc(100%-4.5rem)]" : "w-[calc(100%-16rem)]"
        } h-16 border-b z-40 bg-surface-container-lowest/85 backdrop-blur-md border-outline-variant/50 hidden md:flex justify-between items-center px-6 lg:px-8 transition-all duration-200 ease-out`}
      >
        <button
          type="button"
          onClick={handleToggleSidebar}
          data-testid="sidebar-collapse-toggle"
          aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isSidebarCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
          className="w-9 h-9 rounded-xl border border-outline-variant/60 bg-surface-container-low/80 hover:bg-surface-container text-on-surface flex items-center justify-center transition-all active:scale-95 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {isSidebarCollapsed ? "dock_to_right" : "left_panel_close"}
          </span>
        </button>

        <div className="flex items-center gap-2.5">
          {/* 1-Click Optional Theme Switcher: Classic Emerald <-> Hoshinoumi Horizon */}
          <button
            type="button"
            onClick={() => toggleThemePalette()}
            data-testid="theme-palette-toggle"
            aria-label={
              isCharlotte
                ? dashboardLocale.theme.switchToEmerald
                : dashboardLocale.theme.switchToHorizon
            }
            title={
              isCharlotte
                ? dashboardLocale.theme.switchToEmerald
                : dashboardLocale.theme.switchToHorizon
            }
            className={`h-9 px-3 rounded-xl border font-label-xs text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
              isCharlotte
                ? "bg-primary-fixed text-on-primary-fixed border-primary/40 shadow-2xs"
                : "bg-surface-container-low/80 hover:bg-surface-container text-on-surface border-outline-variant/60"
            }`}
          >
            <span
              className="material-symbols-outlined text-[17px]"
              style={{ fontVariationSettings: isCharlotte ? "'FILL' 1" : "" }}
              aria-hidden="true"
            >
              {isCharlotte ? "wb_twilight" : "palette"}
            </span>
            <span>
              {isCharlotte
                ? dashboardLocale.theme.horizonShort
                : dashboardLocale.theme.emeraldShort}
            </span>
          </button>

          {/* 1-Click Daylight <-> Stargazing Night Mode Toggle */}
          <button
            type="button"
            onClick={() => toggleColorMode()}
            data-testid="color-mode-toggle"
            aria-label={
              isDark
                ? dashboardLocale.theme.switchToLight
                : dashboardLocale.theme.switchToDark
            }
            title={
              isDark
                ? dashboardLocale.theme.switchToLight
                : dashboardLocale.theme.switchToDark
            }
            className="w-9 h-9 rounded-xl border border-outline-variant/60 bg-surface-container-low/80 hover:bg-surface-container text-on-surface flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-[18px]"
              style={{ fontVariationSettings: isDark ? "'FILL' 1" : "" }}
              aria-hidden="true"
            >
              {isDark ? "nights_stay" : "light_mode"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleSoundMute}
            data-testid="sound-mute-toggle"
            aria-label={soundMuted ? "Unmute UI sounds" : "Mute UI sounds"}
            title={soundMuted ? "Unmute UI sounds" : "Mute UI sounds"}
            className="w-9 h-9 rounded-xl border border-outline-variant/60 bg-surface-container-low/80 hover:bg-surface-container text-on-surface flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
              {soundMuted ? "volume_off" : "volume_up"}
            </span>
          </button>
          <NotificationCenter />
          <UserProfileMenu />
        </div>
      </header>

      {/* SideNavBar */}
      <nav
        data-testid="desktop-sidebar-nav"
        data-collapsed={isSidebarCollapsed ? "true" : "false"}
        className={`h-screen ${
          isSidebarCollapsed ? "w-[4.5rem] px-2.5" : "w-64 px-4"
        } py-4 border-r fixed left-0 top-0 bg-surface-container-lowest/95 backdrop-blur-md border-outline-variant/50 shadow-2xs hidden md:flex flex-col z-50 transition-all duration-200 ease-out`}
      >
        <div
          className={`mb-7 ${
            isSidebarCollapsed ? "justify-center px-0" : "justify-between px-2"
          } flex items-center gap-2.5`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-primary/10 text-primary border border-primary/25 rounded-xl flex items-center justify-center shrink-0 shadow-2xs">
              <span
                className="material-symbols-outlined text-lg"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                {brandIcon}
              </span>
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-xl font-extrabold tracking-tight text-primary font-h2 leading-tight">
                  Ipon
                </div>
                <div className="text-on-surface-variant text-[11px] font-semibold font-label-xs truncate">
                  {brandSubtitle}
                </div>
              </div>
            )}
          </div>
          {!isSidebarCollapsed && (
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Minimize sidebar"
              title="Minimize sidebar (Ctrl+B)"
              className="w-8 h-8 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chevron_left
              </span>
            </button>
          )}
        </div>

        <div className="flex-1 flex flex-col gap-1.5 font-manrope antialiased text-sm font-semibold">
          {[
            { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
            { href: "/dashboard/transactions", icon: "receipt_long", label: "Transactions" },
            { href: "/dashboard/savings-goals", icon: "savings", label: "Savings Goals" },
            { href: "/dashboard/budget", icon: "account_balance_wallet", label: "Budget" },
            { href: "/dashboard/reports", icon: "bar_chart", label: "Reports" },
            { href: "/dashboard/chat", icon: "chat", label: "Chat" },
          ].map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`${
                  isActive
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                } ${
                  isSidebarCollapsed ? "justify-center px-0 py-2.5" : "px-3.5 py-2.5"
                } rounded-xl flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}
              >
                <span
                  className="material-symbols-outlined text-[21px] shrink-0"
                  style={{ fontVariationSettings: isActive ? "'FILL' 1" : "" }}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className={isSidebarCollapsed ? "sr-only" : "truncate"}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-auto flex flex-col gap-1.5 font-manrope antialiased text-sm font-semibold border-t border-outline-variant/40 pt-3">
          {isSidebarCollapsed && (
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar (Ctrl+B)"
              className="text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low py-2.5 rounded-xl flex items-center justify-center transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          )}
          <Link
            href="/dashboard/settings"
            title="Settings"
            aria-label="Settings"
            className={`${
              pathname === "/dashboard/settings"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
            } ${
              isSidebarCollapsed ? "justify-center px-0 py-2.5" : "px-3.5 py-2.5"
            } flex items-center gap-3 rounded-xl transition-all active:scale-95 duration-150 ease-in-out`}
          >
            <span className="material-symbols-outlined text-[21px] shrink-0" aria-hidden="true">
              settings
            </span>
            <span className={isSidebarCollapsed ? "sr-only" : "truncate"}>Settings</span>
          </Link>
          <button
            type="button"
            title="Logout"
            aria-label="Logout"
            onClick={() => void signOut({ redirectUrl: "/login" })}
            className={`text-on-surface-variant hover:text-on-surface ${
              isSidebarCollapsed ? "justify-center px-0 py-2.5" : "px-3.5 py-2.5 text-left"
            } flex items-center gap-3 hover:bg-surface-container-low rounded-xl transition-all active:scale-95 duration-150 ease-in-out w-full cursor-pointer`}
          >
            <span className="material-symbols-outlined text-[21px] shrink-0" aria-hidden="true">
              logout
            </span>
            <span className={isSidebarCollapsed ? "sr-only" : "truncate"}>Logout</span>
          </button>
        </div>
      </nav>

      {/* Main Content Canvas */}
      <main
        data-testid="dashboard-main-canvas"
        className={`${
          isSidebarCollapsed ? "md:ml-[4.5rem]" : "md:ml-64"
        } horizon-canvas pt-4 md:pt-20 px-4 sm:px-6 md:px-8 lg:px-10 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8 h-full overflow-y-auto overflow-x-hidden transition-all duration-200 ease-out`}
      >
        <div className="w-full max-w-[1600px] mx-auto space-y-8 md:space-y-10">
          {children}
        </div>
      </main>

      {/* Mobile Floating Quick-Add Action */}
      <button
        type="button"
        aria-label={dashboardLocale.nav.quickAddTx}
        onClick={() => setAddTransactionModalOpen(true)}
        className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-40 w-12 h-12 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center hover:bg-primary-container active:scale-95 transition-all"
      >
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">add</span>
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 w-full bg-surface-container-lowest border-t border-outline-variant/50 z-50 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] grid grid-cols-5 items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]"
      >
        <Link
          href="/dashboard"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard" ? "text-primary font-semibold" : "text-on-surface-variant hover:text-on-surface"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard" ? "'FILL' 1" : "" }} aria-hidden="true">dashboard</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.dashboard}</span>
        </Link>

        <Link
          href="/dashboard/transactions"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/transactions" ? "text-primary font-semibold" : "text-on-surface-variant hover:text-on-surface"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/transactions" ? "'FILL' 1" : "" }} aria-hidden="true">receipt_long</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.transactions}</span>
        </Link>

        <Link
          href="/dashboard/budget"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/budget" ? "text-primary font-semibold" : "text-on-surface-variant hover:text-on-surface"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/budget" ? "'FILL' 1" : "" }} aria-hidden="true">account_balance_wallet</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.budget}</span>
        </Link>

        <Link
          href="/dashboard/reports"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/reports" ? "text-primary font-semibold" : "text-on-surface-variant hover:text-on-surface"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/reports" ? "'FILL' 1" : "" }} aria-hidden="true">bar_chart</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.reports}</span>
        </Link>

        <button
          type="button"
          aria-expanded={isMoreOpen}
          onClick={() => setIsMoreOpen((prev) => !prev)}
          className={`min-h-11 flex flex-col items-center justify-center ${isMoreOpen || isMoreRouteActive ? "text-primary font-semibold" : "text-on-surface-variant hover:text-on-surface"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">more_horiz</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.more}</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {isMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex flex-col justify-end"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dashboardLocale.nav.moreSheetTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-surface p-4 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] border-t border-outline-variant/40 shadow-xl space-y-2.5"
          >
            <div className="w-10 h-1 bg-outline-variant/60 rounded-full mx-auto mb-2" />
            <p className="px-2 font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
              {dashboardLocale.nav.moreSheetTitle}
            </p>

            <Link
              href="/dashboard/savings-goals"
              onClick={() => setIsMoreOpen(false)}
              className="min-h-12 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-primary" aria-hidden="true">savings</span>
              <div>
                <p className="font-label-md text-sm text-on-surface">{dashboardLocale.nav.savingsGoals}</p>
                <p className="font-body-sm text-xs text-on-surface-variant">{dashboardLocale.nav.savingsGoalsDesc}</p>
              </div>
            </Link>

            <Link
              href="/dashboard/chat"
              onClick={() => setIsMoreOpen(false)}
              className="min-h-12 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-primary" aria-hidden="true">chat</span>
              <div>
                <p className="font-label-md text-sm text-on-surface">{dashboardLocale.nav.aiChat}</p>
                <p className="font-body-sm text-xs text-on-surface-variant">{dashboardLocale.nav.aiChatDesc}</p>
              </div>
            </Link>

            <Link
              href="/dashboard/settings"
              onClick={() => setIsMoreOpen(false)}
              className="min-h-12 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-primary" aria-hidden="true">settings</span>
              <div>
                <p className="font-label-md text-sm text-on-surface">{dashboardLocale.nav.settings}</p>
                <p className="font-body-sm text-xs text-on-surface-variant">{dashboardLocale.nav.settingsDesc}</p>
              </div>
            </Link>

            {/* Mobile Quick Appearance Controls (>=44px targets) */}
            <div className="pt-2 border-t border-outline-variant/30 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggleThemePalette()}
                className="min-h-11 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 flex items-center justify-center gap-2 font-label-xs text-xs text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  {isCharlotte ? "wb_twilight" : "palette"}
                </span>
                <span>
                  {isCharlotte
                    ? dashboardLocale.theme.horizonShort
                    : dashboardLocale.theme.emeraldShort}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleColorMode()}
                className="min-h-11 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 flex items-center justify-center gap-2 font-label-xs text-xs text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  {isDark ? "nights_stay" : "light_mode"}
                </span>
                <span>{isDark ? "Night" : "Daylight"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-Blocking Background Import Progress Pill */}
      {backgroundImportTask && (
        <div
          role="status"
          data-testid="background-import-pill"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-4 right-18 md:left-auto md:right-8 z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-inverse-surface text-inverse-on-surface shadow-2xl border border-outline-variant/20 md:min-w-[290px] md:max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-150"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {backgroundImportTask.status === "importing" ? (
              <div className="w-5 h-5 border-2 border-inverse-primary border-t-transparent rounded-full animate-spin shrink-0" />
            ) : (
              <span
                className="material-symbols-outlined text-inverse-primary text-[20px] shrink-0"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                {backgroundImportTask.status === "error" ? "error" : "check_circle"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-label-md text-xs sm:text-sm font-bold truncate">
                {backgroundImportTask.status === "importing"
                  ? `Importing transactions (${backgroundImportTask.completed}/${backgroundImportTask.total})…`
                  : backgroundImportTask.status === "done"
                    ? `Imported ${backgroundImportTask.total} transaction(s)`
                    : backgroundImportTask.errorMessage || "Import failed"}
              </p>
              {backgroundImportTask.status === "importing" && (
                <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-inverse-primary rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.round(
                        (backgroundImportTask.completed /
                          Math.max(backgroundImportTask.total, 1)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {backgroundImportTask.status !== "importing" && (
            <button
              type="button"
              aria-label="Dismiss import status"
              onClick={() => setBackgroundImportTask(null)}
              className="w-7 h-7 rounded-lg text-inverse-on-surface/75 hover:text-inverse-on-surface flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
      )}

      {/* Global Modals */}
      <AddTransactionModal />
      <OnboardingRedirect enabled={isReady} />
    </div>
  );
}
