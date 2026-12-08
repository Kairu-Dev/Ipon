// @vitest-environment happy-dom
import * as React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { SurfaceCard } from "./surface-card";
import { FieldInput } from "./field-input";
import { FieldSelect } from "./field-select";
import { StatusPill } from "./status-pill";
import { Button } from "./button";

describe("UI Primitives", () => {
  it("renders SurfaceCard with elevation, padding, radius, and caller className override", () => {
    render(
      <SurfaceCard
        data-testid="card"
        elevation="raised"
        padding="lg"
        radius="xl"
        className="custom-card"
      >
        Card Body
      </SurfaceCard>
    );

    const card = screen.getByTestId("card");
    expect(card).toHaveTextContent("Card Body");
    expect(card.className).toContain("shadow-xs");
    expect(card.className).toContain("p-6");
    expect(card.className).toContain("rounded-xl");
    expect(card.className).toContain("custom-card");
  });

  it("renders FieldInput with touch target, error state, adornments, and forwarded ref", () => {
    const inputRef = React.createRef<HTMLInputElement>();

    const { rerender } = render(
      <FieldInput
        ref={inputRef}
        aria-label="Amount"
        placeholder="0.00"
        startAdornment={<span data-testid="prefix">₱</span>}
      />
    );

    const input = screen.getByLabelText("Amount");
    expect(inputRef.current).toBe(input);
    expect(input.className).toContain("min-h-11");
    expect(input.className).toContain("pl-10");
    expect(screen.getByTestId("prefix")).toHaveTextContent("₱");

    rerender(
      <FieldInput
        ref={inputRef}
        aria-label="Amount"
        aria-invalid="false"
      />
    );
    expect(screen.getByLabelText("Amount").className).not.toContain("border-error");

    rerender(
      <FieldInput
        ref={inputRef}
        aria-label="Amount"
        aria-invalid={true}
      />
    );
    expect(screen.getByLabelText("Amount").className).toContain("border-error");
  });

  it("renders FieldSelect with touch height, options, and error state", () => {
    const { rerender } = render(
      <FieldSelect aria-label="Category" aria-invalid="false" defaultValue="food">
        <option value="food">Food</option>
        <option value="bills">Bills</option>
      </FieldSelect>
    );

    const select = screen.getByLabelText("Category") as HTMLSelectElement;
    expect(select.value).toBe("food");
    expect(select.className).toContain("min-h-11");
    expect(select.className).not.toContain("border-error");

    rerender(
      <FieldSelect aria-label="Category" state="error" defaultValue="food">
        <option value="food">Food</option>
        <option value="bills">Bills</option>
      </FieldSelect>
    );
    expect(screen.getByLabelText("Category").className).toContain("border-error");
  });

  it("renders StatusPill tones with semantic classes and label text", () => {
    render(
      <div>
        <StatusPill tone="positive">On Track</StatusPill>
        <StatusPill tone="warning" size="sm">
          Near Limit
        </StatusPill>
        <StatusPill tone="error">Over Budget</StatusPill>
        <StatusPill tone="info">Synced</StatusPill>
      </div>
    );

    expect(screen.getByText("On Track").className).toContain("bg-primary-fixed");
    expect(screen.getByText("Near Limit").className).toContain("bg-tertiary-fixed");
    expect(screen.getByText("Over Budget").className).toContain("bg-error-container");
    expect(screen.getByText("Synced").className).toContain("bg-secondary-container");
  });

  it("renders Button with Ipon variants, touch sizes, and caller className overrides", () => {
    render(
      <div>
        <Button variant="primary" size="touch" className="w-full">
          Save Transaction
        </Button>
        <Button variant="tonal" size="touch-icon" aria-label="Filter">
          F
        </Button>
        <Button variant="danger" size="sm">
          Delete
        </Button>
      </div>
    );

    const saveBtn = screen.getByRole("button", { name: "Save Transaction" });
    expect(saveBtn.className).toContain("bg-primary");
    expect(saveBtn.className).toContain("min-h-11");
    expect(saveBtn.className).toContain("w-full");

    const filterBtn = screen.getByRole("button", { name: "Filter" });
    expect(filterBtn.className).toContain("bg-surface-container-low");
    expect(filterBtn.className).toContain("min-w-11");

    const deleteBtn = screen.getByRole("button", { name: "Delete" });
    expect(deleteBtn.className).toContain("bg-error-container");
  });
});
