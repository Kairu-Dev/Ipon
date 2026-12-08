import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PaydayHorizonRing } from "./payday-horizon-ring";

describe("PaydayHorizonRing", () => {
  it("exposes accessible progressbar semantics and displays days left", () => {
    render(
      <PaydayHorizonRing
        progressPct={60}
        daysLeft={6}
        timelineLabel="Day 9 of 15 · 6 day(s) to sahod"
        daysShortLabel="days left"
      />
    );

    const ring = screen.getByRole("progressbar", {
      name: "Day 9 of 15 · 6 day(s) to sahod",
    });
    expect(ring.getAttribute("aria-valuenow")).toBe("60");
    expect(ring.getAttribute("aria-valuemin")).toBe("0");
    expect(ring.getAttribute("aria-valuemax")).toBe("100");
    expect(ring.getAttribute("data-negative")).toBe("false");
    expect(screen.getByText("6")).toBeTruthy();
    expect(screen.getByText("days left")).toBeTruthy();

    const arc = screen.getByTestId("payday-horizon-ring-arc");
    expect(arc.getAttribute("class")).toContain("motion-reduce:transition-none");
  });

  it("clamps out-of-range progress percentages and renders overspent warning styling", () => {
    render(
      <PaydayHorizonRing
        progressPct={140}
        daysLeft={1}
        timelineLabel="Day 15 of 15 · 1 day(s) to sahod"
        daysShortLabel="day left"
        isNegative
      />
    );

    const ring = screen.getByTestId("payday-horizon-ring");
    expect(ring.getAttribute("aria-valuenow")).toBe("100");
    expect(ring.getAttribute("data-negative")).toBe("true");
    expect(ring.className).toContain("text-error");
  });
});
