import "@testing-library/jest-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ActionConfirmationCard } from "./action-confirmation-card";

afterEach(() => cleanup());

describe("ActionConfirmationCard", () => {
  it("renders Undo button after action execution and invokes onUndo when clicked", () => {
    const onUndo = vi.fn();

    render(
      <ActionConfirmationCard
        action={{
          actionType: "addTransaction",
          params: { title: "Jollibee", amount: 180, category: "Food & Dining" },
        }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isExecuting={false}
        executedState={{
          message: 'Done! ₱180 logged for "Jollibee".',
          createdAt: Date.now() - 1000,
          undone: false,
        }}
        onUndo={onUndo}
      />
    );

    expect(screen.getByText(/Done! ₱180 logged for "Jollibee"\./i)).toBeInTheDocument();
    const undoBtn = screen.getByRole("button", { name: /Undo/i });
    fireEvent.click(undoBtn);
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("hides Undo button and shows expired status when undo window has passed", () => {
    render(
      <ActionConfirmationCard
        action={{
          actionType: "addTransaction",
          params: { title: "Jollibee", amount: 180 },
        }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        isExecuting={false}
        executedState={{
          message: 'Done! ₱180 logged for "Jollibee".',
          createdAt: Date.now() - 6 * 60 * 1000, // 6 minutes ago (> 5 min window)
          undone: false,
        }}
        onUndo={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: /Undo/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Undo expired/i)).toBeInTheDocument();
  });

  it("opens the Google A2UI interactive modal surface for pending actions and submits edited parameters", () => {
    const onConfirm = vi.fn();

    render(
      <ActionConfirmationCard
        action={{
          actionType: "addTransaction",
          params: {
            title: "Jollibee",
            amount: 180,
            category: "Food & Dining",
            paymentMethod: "Cash",
            date: "2026-11-28",
          },
        }}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
        isExecuting={false}
      />
    );

    const modal = screen.getByTestId("a2ui-action-modal");
    expect(modal).toBeInTheDocument();

    const amountInput = screen.getByLabelText("A2UI Action Amount");
    fireEvent.change(amountInput, { target: { value: "250" } });

    const confirmButtons = screen.getAllByRole("button", { name: /Yes, do it/i });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Jollibee",
        amount: 250,
        category: "Food & Dining",
      })
    );
  });
});
