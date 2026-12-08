// src/components/dashboard/dashboard-shell.test.tsx
// Unit tests for the DashboardShell component.
// Mocks Clerk and Convex Auth hooks and Next.js navigation.
import "@testing-library/jest-dom";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { DashboardShell } from "./dashboard-shell";
import { useUIStore } from "@/store/ui-store";
import { describe, it, expect, vi, beforeEach } from "vitest";

import { getFunctionName } from "convex/server";

// Mock useConvexAuth to control isAuthenticated and isLoading
const mockUseConvexAuth = vi.fn();
const mockUseQuery = vi.fn();
vi.mock("convex/react", () => ({
  useConvexAuth: () => mockUseConvexAuth(),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: vi.fn(),
  useAction: vi.fn(),
}));

// Mock useEnsureUser
const mockUseEnsureUser = vi.fn(() => ({ isReady: true, isLoading: false }));
vi.mock("@/hooks/use-ensure-user", () => ({
  useEnsureUser: () => mockUseEnsureUser(),
}));

// Mock useClerk (signOut), useAuth, and useUser
const mockSignOut = vi.fn();
const mockUseAuth = vi.fn(() => ({ isLoaded: true, isSignedIn: true }));
const mockUseUser = vi.fn(() => ({
  isLoaded: true,
  user: {
    fullName: "Kyle Soliman",
    primaryEmailAddress: { emailAddress: "kyle@example.com" },
    imageUrl: "https://example.com/avatar.jpg",
  },
}));
vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: mockSignOut }),
  useAuth: () => mockUseAuth(),
  useUser: () => mockUseUser(),
}));

// Mock Next.js navigation
const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: mockReplace,
  }),
  usePathname: () => "/dashboard",
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: React.ReactNode; href: string }) => (
    <a {...props}>{children}</a>
  ),
}));

describe("DashboardShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useUIStore.getState().setSidebarCollapsed(false);
    mockUseAuth.mockReturnValue({ isLoaded: true, isSignedIn: true });
    mockUseEnsureUser.mockReturnValue({ isReady: true, isLoading: false });
    mockUseQuery.mockImplementation((ref: unknown) => {
      if (ref && getFunctionName(ref as never) === "users:getCurrentUser") {
        return { onboardingStatus: "done" };
      }
      return undefined;
    });
  });

  it("shows loading skeleton when auth is loading", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    render(<DashboardShell>Secret Content</DashboardShell>);
    // Skeleton should be visible, children should not
    expect(screen.getByText("Loading your dashboard…")).toBeDefined();
    expect(screen.queryByText("Secret Content")).toBeNull();
  });

  it("shows loading skeleton when authenticated but ensureUser is not ready", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseEnsureUser.mockReturnValue({ isReady: false, isLoading: true });
    render(<DashboardShell>Secret Content</DashboardShell>);
    expect(screen.getByText("Loading your dashboard…")).toBeDefined();
    expect(screen.queryByText("Secret Content")).toBeNull();
  });

  it("renders children when authenticated and ready", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseEnsureUser.mockReturnValue({ isReady: true, isLoading: false });
    render(<DashboardShell>Dashboard Content</DashboardShell>);
    expect(screen.getByText("Dashboard Content")).toBeDefined();
  });

  // onboarding-qa-fixes: prevent dashboard flash before /onboarding redirect
  it("keeps loading skeleton and redirects when onboardingStatus is pending", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseEnsureUser.mockReturnValue({ isReady: true, isLoading: false });
    mockUseQuery.mockImplementation((ref: unknown) => {
      if (ref && getFunctionName(ref as never) === "users:getCurrentUser") {
        return { onboardingStatus: "pending" };
      }
      return undefined;
    });
    render(<DashboardShell>Secret Content</DashboardShell>);
    expect(screen.getByText("Loading your dashboard…")).toBeDefined();
    expect(screen.queryByText("Secret Content")).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/onboarding");
  });

  it("triggers redirect and keeps styled container when not authenticated", () => {
    mockUseAuth.mockReturnValue({ isLoaded: true, isSignedIn: false });
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    render(<DashboardShell>Secret Content</DashboardShell>);
    expect(screen.queryByText("Secret Content")).toBeNull();
    // Should trigger redirect to login
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("renders logout button when authenticated", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);
    expect(screen.getByText("Logout")).toBeDefined();
  });

  it("renders navigation links when authenticated", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);
    // Verify nav links exist (desktop sidebar)
    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Transactions").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Budget").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Reports").length).toBeGreaterThan(0);
  });

  it("opens the mobile More sheet exposing Savings Goals, AI Chat, and Settings", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);

    const moreBtn = screen.getByRole("button", { name: /More/i });
    fireEvent.click(moreBtn);

    const dialog = screen.getByRole("dialog", { name: /More sections/i });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /Savings Goals/i })).toHaveAttribute(
      "href",
      "/dashboard/savings-goals"
    );
    expect(within(dialog).getByRole("link", { name: /AI Chat/i })).toHaveAttribute(
      "href",
      "/dashboard/chat"
    );
    expect(within(dialog).getByRole("link", { name: /Settings/i })).toHaveAttribute(
      "href",
      "/dashboard/settings"
    );
  });

  it("uses full-width scroll canvas after sidebar offset without conflicting mx-auto and md:ml-64 on main", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);

    const mainCanvas = screen.getByTestId("dashboard-main-canvas");
    expect(mainCanvas.className).toContain("md:ml-64");
    expect(mainCanvas.className).not.toContain("mx-auto");
    expect(mainCanvas.className).not.toContain("max-w-[1280px]");
  });

  it("toggles the desktop sidebar between expanded (256px) and collapsed icon rail (72px)", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);

    const sidebarNav = screen.getByTestId("desktop-sidebar-nav");
    const mainCanvas = screen.getByTestId("dashboard-main-canvas");
    expect(sidebarNav).toHaveAttribute("data-collapsed", "false");
    expect(mainCanvas.className).toContain("md:ml-64");

    fireEvent.click(screen.getByTestId("sidebar-collapse-toggle"));
    expect(sidebarNav).toHaveAttribute("data-collapsed", "true");
    expect(mainCanvas.className).toContain("md:ml-[4.5rem]");
  });

  it("groups desktop sidebar links under Overview and Plan & Insights and declutters the top bar", () => {
    document.documentElement.removeAttribute("data-theme");
    window.localStorage.clear();
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(<DashboardShell>Content</DashboardShell>);

    const sidebarNav = screen.getByTestId("desktop-sidebar-nav");
    expect(within(sidebarNav).getByText("Overview")).toBeInTheDocument();
    expect(within(sidebarNav).getByText("Plan & Insights")).toBeInTheDocument();

    const topBar = screen.getByTestId("desktop-top-bar");
    expect(within(topBar).queryByTestId("theme-palette-toggle")).toBeNull();
    expect(within(topBar).queryByTestId("color-mode-toggle")).toBeNull();
    expect(within(topBar).queryByTestId("sound-mute-toggle")).toBeNull();

    fireEvent.click(within(topBar).getByRole("button", { name: /user profile menu/i }));
    fireEvent.click(screen.getByTestId("theme-palette-toggle"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("charlotte");
  });
});
