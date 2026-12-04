import "@testing-library/jest-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { InfoTooltip } from "./info-tooltip";

function mockTouch(isTouch: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: isTouch && query.includes("hover: none"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => cleanup());

describe("InfoTooltip", () => {
  it("exposes an accessible name on the trigger", () => {
    mockTouch(false);
    render(<InfoTooltip content="Helpful tip">Safe to spend</InfoTooltip>);
    expect(screen.getByRole("button", { name: /safe to spend/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /more info/i })).toBeInTheDocument();
  });

  it("uses a custom label when provided", () => {
    mockTouch(false);
    render(<InfoTooltip content="Tip" label="What is safe to spend?" />);
    expect(screen.getByRole("button", { name: "What is safe to spend?" })).toBeInTheDocument();
  });

  it("no longer uses the amber icon colour", () => {
    mockTouch(false);
    const { container } = render(<InfoTooltip content="Tip" />);
    expect(container.querySelector(".text-amber-400")).toBeNull();
  });

  it("opens on tap on touch devices and closes with the Got it control", async () => {
    mockTouch(true);
    render(<InfoTooltip content="Your balance this month">Balance</InfoTooltip>);
    fireEvent.click(screen.getByRole("button", { name: /balance/i }));
    expect(await screen.findByText("Your balance this month")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /got it/i }));
    expect(screen.queryByText("Your balance this month")).not.toBeInTheDocument();
  });
});
