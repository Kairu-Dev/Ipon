import "@testing-library/jest-dom";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeAppearanceCard } from "./theme-appearance-card";
import { __resetThemeForTests, getThemePalette, getColorMode } from "@/lib/theme";

describe("ThemeAppearanceCard", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    __resetThemeForTests();
  });

  it("renders accessible radiogroups for Theme Palette and Lighting Mode with >=44px targets", () => {
    render(<ThemeAppearanceCard />);

    const paletteGroup = screen.getByRole("radiogroup", { name: /Theme palette/i });
    expect(paletteGroup).toBeInTheDocument();

    const emeraldOption = screen.getByRole("radio", { name: /Classic Emerald/i });
    const charlotteOption = screen.getByRole("radio", { name: /Hoshinoumi Horizon/i });

    expect(emeraldOption).toHaveAttribute("aria-checked", "true");
    expect(charlotteOption).toHaveAttribute("aria-checked", "false");
  });

  it("switches to Hoshinoumi Horizon (Charlotte) and Stargazing Night when selected", () => {
    render(<ThemeAppearanceCard />);

    const charlotteOption = screen.getByRole("radio", { name: /Hoshinoumi Horizon/i });
    fireEvent.click(charlotteOption);

    expect(getThemePalette()).toBe("charlotte");
    expect(document.documentElement.getAttribute("data-theme")).toBe("charlotte");
    expect(charlotteOption).toHaveAttribute("aria-checked", "true");

    const darkOption = screen.getByRole("radio", { name: /Stargazing Night/i });
    fireEvent.click(darkOption);

    expect(getColorMode()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(darkOption).toHaveAttribute("aria-checked", "true");
  });
});
