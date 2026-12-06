import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FormulaDrawer } from "./formula-drawer";

describe("FormulaDrawer", () => {
  it("opens on trigger click, displays formulas + live values, and closes on Escape", () => {
    render(
      <FormulaDrawer
        items={[
          {
            title: "Savings Rate",
            formula: "Net Goal Savings ÷ Earned Income",
            liveValue: "20%",
            detail: "₱8,000 ÷ ₱40,000",
          },
        ]}
      />
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /How is this calculated\?/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();
    expect(screen.getByText("Savings Rate")).toBeTruthy();
    expect(screen.getByText("20%")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
