import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AnimatedCurrency } from "./animated-currency";

describe("AnimatedCurrency", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders initial peso amount immediately with tabular-nums", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
    } as MediaQueryList);

    render(<AnimatedCurrency value={1250} showDecimals={false} />);
    const el = screen.getByText("₱1,250");
    expect(el).toBeInTheDocument();
    expect(el.className).toContain("tabular-nums");
  });

  it("snaps immediately to new value when prefers-reduced-motion is enabled", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);

    const { rerender } = render(
      <AnimatedCurrency value={500} showDecimals={false} />
    );
    expect(screen.getByText("₱500")).toBeInTheDocument();

    rerender(<AnimatedCurrency value={1750} showDecimals={false} />);
    expect(screen.getByText("₱1,750")).toBeInTheDocument();
  });
});
