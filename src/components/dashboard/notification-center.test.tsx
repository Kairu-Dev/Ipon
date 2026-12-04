import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NotificationCenter } from "./notification-center";
import {
  CHANGELOG_SEEN_STORAGE_KEY,
  LATEST_CHANGELOG_VERSION,
} from "@/locale/changelog";

vi.mock("convex/react", () => ({
  useQuery: vi.fn(() => [
    { _id: "b1", category: "Dining", monthlyLimit: 5000 },
    { _id: "g1", name: "Emergency Fund", targetAmount: 10000, savedAmount: 8500 },
  ]),
}));

describe("NotificationCenter", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders notification bell button", () => {
    render(<NotificationCenter />);
    const bellBtn = screen.getByRole("button", { name: /notifications/i });
    expect(bellBtn).toBeDefined();
  });

  it("opens notification popover when clicked and includes What's New changelog alert", () => {
    render(<NotificationCenter />);
    const bellBtn = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellBtn);

    expect(screen.getByText("Notifications")).toBeDefined();
    expect(screen.getByText(/Emergency Fund is 85% reached/i)).toBeDefined();
    expect(screen.getByText(/What's New in Ipon/i)).toBeDefined();
    expect(screen.getByRole("link", { name: /View all updates/i })).toBeDefined();
  });

  it("marks changelog notification as seen when dismissed", () => {
    render(<NotificationCenter />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    fireEvent.click(screen.getByRole("button", { name: /Mark all as read/i }));

    expect(window.localStorage.getItem(CHANGELOG_SEEN_STORAGE_KEY)).toBe(
      LATEST_CHANGELOG_VERSION
    );
  });
});
