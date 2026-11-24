"use client";
import { useConvexAuth } from "convex/react";
import { useClerk, useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUIStore } from "@/store/ui-store";
import { AddTransactionModal } from "@/components/transactions";
import { useEnsureUser } from "@/hooks/use-ensure-user";
import { UserProfileMenu } from "@/components/dashboard/user-profile-menu";
import { NotificationCenter } from "@/components/dashboard/notification-center";
import { OnboardingSheet } from "@/components/onboarding/onboarding-sheet";
import { dashboardLocale } from "@/locale/dashboard";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { isLoaded: isClerkLoaded = true, isSignedIn = false } = useAuth();
  const { isAuthenticated, isLoading: isConvexLoading } = useConvexAuth();
  const { isReady } = useEnsureUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const pathname = usePathname();
  const setAddTransactionModalOpen = useUIStore((s) => s.setAddTransactionModalOpen);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const isMoreRouteActive =
    pathname === "/dashboard/savings-goals" ||
    pathname === "/dashboard/chat" ||
    pathname === "/dashboard/settings";

  // Still resolving auth state:
  // - Clerk hasn't initialized yet
  // - Convex is loading
  // - User is signed in to Clerk, but Convex token is still exchanging or user record is syncing
  const isResolving =
    !isClerkLoaded ||
    isConvexLoading ||
    (isSignedIn && (!isAuthenticated || !isReady)) ||
    (!isSignedIn && isConvexLoading);

  // Redirect to login ONLY if Clerk has fully loaded and confirmed user is NOT signed in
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

  // Show a modern, non-blocking shell skeleton while auth state resolves
  if (isResolving) {
    return (
      <div className="bg-background text-on-background font-body-base h-screen overflow-hidden flex">
        {/* Hairline Top Progress Pulse */}
        <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-primary/20 overflow-hidden">
          <div className="h-full bg-primary w-2/5 animate-pulse" />
        </div>

        {/* Skeleton sidebar (matches actual layout) */}
        <aside className="hidden md:flex w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col p-4 shrink-0">
          <div className="mb-8 px-4 flex items-center gap-3">
            <div className="w-8 h-8 bg-primary/10 text-primary border border-primary/20 rounded-lg flex items-center justify-center">
              <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">spa</span>
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight text-green-600 dark:text-green-500 font-h2">Ipon</div>
              <div className="text-slate-500 text-xs font-label-xs">Financial Growth</div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 mt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-9 bg-slate-100 dark:bg-slate-800/60 rounded-lg animate-pulse" />
            ))}
          </div>
        </aside>

        {/* Skeleton main canvas (previews layout without blocking) */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* TopBar outline */}
          <div className="h-16 border-b border-slate-200 dark:border-slate-800 hidden md:flex items-center justify-end px-8 bg-white/50 dark:bg-slate-900/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            </div>
          </div>

          {/* Canvas content skeleton */}
          <main className="flex-1 p-6 md:p-8 overflow-y-auto w-full">
            <div className="w-full max-w-[1600px] mx-auto space-y-8">
              {/* Header placeholder */}
              <div className="space-y-2">
                <div className="h-8 w-44 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
                <p className="sr-only">Loading your dashboard…</p>
                <div className="h-4 w-64 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
              </div>

              {/* 3 Metric Cards Skeleton */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-32 bg-slate-50 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-800/60 rounded-2xl p-6 space-y-4 animate-pulse">
                    <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700/60 rounded" />
                    <div className="h-8 w-36 bg-slate-200 dark:bg-slate-700/60 rounded-lg" />
                  </div>
                ))}
              </div>

              {/* Content Table / Chart Preview Skeleton */}
              <div className="h-72 bg-slate-50 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-800/60 rounded-2xl p-6 animate-pulse" />
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Not authenticated — keep background styled with subtle spinner while redirect executes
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
      <header className="fixed top-0 right-0 w-[calc(100%-16rem)] h-16 border-b z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-slate-200 dark:border-slate-800 hidden md:flex justify-end items-center px-8">
        <div className="flex items-center gap-4">
          <NotificationCenter />
          <UserProfileMenu />
        </div>
      </header>

      {/* SideNavBar */}
      <nav className="h-screen w-64 border-r fixed left-0 top-0 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none hidden md:flex flex-col p-4 z-50">
        <div className="mb-8 px-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-primary/10 text-primary border border-primary/20 rounded-lg flex items-center justify-center">
            <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">spa</span>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-green-600 dark:text-green-500 font-h2">Ipon</div>
            <div className="text-slate-500 text-xs font-label-xs">Financial Growth</div>
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-2 font-manrope antialiased text-sm font-medium">
          <Link href="/dashboard" className={`${pathname === '/dashboard' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard' ? "'FILL' 1" : "" }} aria-hidden="true">dashboard</span>
            Dashboard
          </Link>
          <Link href="/dashboard/transactions" className={`${pathname === '/dashboard/transactions' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard/transactions' ? "'FILL' 1" : "" }} aria-hidden="true">receipt_long</span>
            Transactions
          </Link>
          <Link href="/dashboard/savings-goals" className={`${pathname === '/dashboard/savings-goals' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard/savings-goals' ? "'FILL' 1" : "" }} aria-hidden="true">savings</span>
            Savings Goals
          </Link>
          <Link href="/dashboard/budget" className={`${pathname === '/dashboard/budget' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard/budget' ? "'FILL' 1" : "" }} aria-hidden="true">account_balance_wallet</span>
            Budget
          </Link>
          <Link href="/dashboard/reports" className={`${pathname === '/dashboard/reports' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard/reports' ? "'FILL' 1" : "" }} aria-hidden="true">bar_chart</span>
            Reports
          </Link>
          <Link href="/dashboard/chat" className={`${pathname === '/dashboard/chat' ? 'bg-green-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'} rounded-lg px-4 py-2 flex items-center gap-3 transition-all active:scale-95 duration-150 ease-in-out`}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: pathname === '/dashboard/chat' ? "'FILL' 1" : "" }} aria-hidden="true">chat</span>
            Chat
          </Link>
        </div>
        <div className="mt-auto flex flex-col gap-2 font-manrope antialiased text-sm font-medium border-t border-slate-200 pt-4">
          <Link href="/dashboard/settings" className="text-slate-600 dark:text-slate-400 px-4 py-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95 duration-150 ease-in-out">
            <span className="material-symbols-outlined" aria-hidden="true">settings</span>
            Settings
          </Link>
          <button onClick={() => void signOut({ redirectUrl: "/login" })} className="text-slate-600 dark:text-slate-400 px-4 py-2 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95 duration-150 ease-in-out w-full text-left">
            <span className="material-symbols-outlined" aria-hidden="true">logout</span>
            Logout
          </button>
        </div>
      </nav>

      {/* Main Content Canvas */}
      <main
        data-testid="dashboard-main-canvas"
        className="md:ml-64 pt-4 md:pt-20 px-4 sm:px-6 md:px-8 lg:px-10 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8 h-full overflow-y-auto overflow-x-hidden"
      >
        <div className="w-full max-w-[1600px] mx-auto space-y-8 md:space-y-10">
          {children}
        </div>
      </main>

      {/* Mobile Floating Quick-Add Action (above bottom nav) */}
      <button
        type="button"
        aria-label={dashboardLocale.nav.quickAddTx}
        onClick={() => setAddTransactionModalOpen(true)}
        className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-40 w-12 h-12 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center hover:bg-primary-container active:scale-95 transition-all"
      >
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">add</span>
      </button>

      {/* Mobile Bottom Navigation (5 items: Dashboard, Transactions, Budget, Reports, More) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 w-full bg-white border-t border-slate-200 z-50 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] grid grid-cols-5 items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]"
      >
        <Link
          href="/dashboard"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard" ? "text-primary font-semibold" : "text-slate-500 hover:text-slate-700"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard" ? "'FILL' 1" : "" }} aria-hidden="true">dashboard</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.dashboard}</span>
        </Link>

        <Link
          href="/dashboard/transactions"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/transactions" ? "text-primary font-semibold" : "text-slate-500 hover:text-slate-700"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/transactions" ? "'FILL' 1" : "" }} aria-hidden="true">receipt_long</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.transactions}</span>
        </Link>

        <Link
          href="/dashboard/budget"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/budget" ? "text-primary font-semibold" : "text-slate-500 hover:text-slate-700"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/budget" ? "'FILL' 1" : "" }} aria-hidden="true">account_balance_wallet</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.budget}</span>
        </Link>

        <Link
          href="/dashboard/reports"
          className={`min-h-11 flex flex-col items-center justify-center ${pathname === "/dashboard/reports" ? "text-primary font-semibold" : "text-slate-500 hover:text-slate-700"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: pathname === "/dashboard/reports" ? "'FILL' 1" : "" }} aria-hidden="true">bar_chart</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.reports}</span>
        </Link>

        <button
          type="button"
          aria-expanded={isMoreOpen}
          onClick={() => setIsMoreOpen((prev) => !prev)}
          className={`min-h-11 flex flex-col items-center justify-center ${isMoreOpen || isMoreRouteActive ? "text-primary font-semibold" : "text-slate-500 hover:text-slate-700"} gap-0.5`}
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">more_horiz</span>
          <span className="font-label-xs text-[10px]">{dashboardLocale.nav.more}</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {isMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex flex-col justify-end"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dashboardLocale.nav.moreSheetTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-surface p-4 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] border-t border-outline-variant/40 shadow-xl space-y-2"
          >
            <div className="w-10 h-1 bg-outline-variant/60 rounded-full mx-auto mb-2" />
            <p className="px-2 font-label-xs text-xs text-on-surface-variant uppercase tracking-wider">
              {dashboardLocale.nav.moreSheetTitle}
            </p>

            <Link
              href="/dashboard/savings-goals"
              onClick={() => setIsMoreOpen(false)}
              className="min-h-12 p-3 rounded-xl bg-white border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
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
              className="min-h-12 p-3 rounded-xl bg-white border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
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
              className="min-h-12 p-3 rounded-xl bg-white border border-outline-variant/50 flex items-center gap-3 hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-primary" aria-hidden="true">settings</span>
              <div>
                <p className="font-label-md text-sm text-on-surface">{dashboardLocale.nav.settings}</p>
                <p className="font-body-sm text-xs text-on-surface-variant">{dashboardLocale.nav.settingsDesc}</p>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Global Modals */}
      <AddTransactionModal />
      <OnboardingSheet />
    </div>
  );
}
