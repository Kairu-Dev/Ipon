import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("preserves custom typography utilities alongside semantic text colors", () => {
    const customUtilities = [
      "text-label-xs",
      "text-h1",
      "text-currency",
      "text-body-sm",
      "text-display",
      "text-body-base",
      "text-h2",
      "text-label-md",
      "text-h3",
    ];

    for (const typography of customUtilities) {
      expect(cn(typography, "text-on-surface")).toBe(`${typography} text-on-surface`);
      expect(cn("text-error", typography)).toBe(`text-error ${typography}`);
    }
  });

  it("deduplicates conflicting font-size utilities in favor of the last one", () => {
    expect(cn("text-sm", "text-h1")).toBe("text-h1");
    expect(cn("text-h2", "text-body-sm")).toBe("text-body-sm");
    expect(cn("text-label-xs", "text-lg")).toBe("text-lg");
  });
});
