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

  // chat-a2ui-inline: render A2UI surface inline in the chat stream without a screen-blocking modal
  it("renders the Google A2UI interactive surface inline without a blocking dialog and submits edited parameters", () => {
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

    expect(screen.getByTestId("a2ui-inline-surface")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const amountInput = screen.getByLabelText("A2UI Action Amount");
    fireEvent.change(amountInput, { target: { value: "250" } });

    fireEvent.click(screen.getByRole("button", { name: /Yes, do it/i }));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Jollibee",
        amount: 250,
        category: "Food & Dining",
      })
    );
  });
});
