import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { UserProfileMenu } from "@/components/dashboard/user-profile-menu";

const mockSignOut = vi.fn();
const mockUser = {
  fullName: "Kyle Soliman",
  primaryEmailAddress: { emailAddress: "kyle@example.com" },
  imageUrl: "https://example.com/avatar.jpg",
};

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ user: mockUser, isLoaded: true }),
  useClerk: () => ({ signOut: mockSignOut }),
}));

describe("UserProfileMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    window.localStorage.clear();
  });

  it("renders user avatar and initials", () => {
    render(<UserProfileMenu />);
    const avatar = screen.getByRole("button", { name: /user profile menu/i });
    expect(avatar).toBeDefined();
  });

  it("opens dropdown menu on click with user details, preferences, and links", () => {
    render(<UserProfileMenu />);
    const avatar = screen.getByRole("button", { name: /user profile menu/i });
    fireEvent.click(avatar);

    expect(screen.getByText("Kyle Soliman")).toBeDefined();
    expect(screen.getByText("kyle@example.com")).toBeDefined();
    expect(screen.getByText("Preferences")).toBeDefined();
    expect(screen.getByRole("link", { name: /account settings/i })).toBeDefined();

    const logoutBtn = screen.getByRole("button", { name: /log out/i });
    fireEvent.click(logoutBtn);
    expect(mockSignOut).toHaveBeenCalledWith({ redirectUrl: "/login" });
  });

  it("toggles theme palette, color mode, and UI sound mute without closing the popover", () => {
    render(<UserProfileMenu />);
    fireEvent.click(screen.getByRole("button", { name: /user profile menu/i }));

    fireEvent.click(screen.getByTestId("theme-palette-toggle"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("charlotte");
    expect(screen.getByTestId("user-profile-popover")).toBeDefined();

    fireEvent.click(screen.getByTestId("color-mode-toggle"));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(screen.getByTestId("user-profile-popover")).toBeDefined();

    const soundBtn = screen.getByTestId("sound-mute-toggle");
    expect(soundBtn.getAttribute("aria-label")).toMatch(/mute ui sounds/i);
    fireEvent.click(soundBtn);
    expect(soundBtn.getAttribute("aria-label")).toMatch(/unmute ui sounds/i);
    expect(screen.getByTestId("user-profile-popover")).toBeDefined();
  });
});
