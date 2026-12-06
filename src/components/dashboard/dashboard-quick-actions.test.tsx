import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DashboardQuickActions } from "./dashboard-quick-actions";
import { useUIStore } from "@/store/ui-store";

describe("DashboardQuickActions", () => {
  beforeEach(() => {
    useUIStore.getState().clearStore();
  });

  it("opens AddTransactionModal in the matching mode for each quick action", () => {
    render(<DashboardQuickActions />);

    fireEvent.click(screen.getByRole("button", { name: /Log Expense/i }));
    expect(useUIStore.getState().isAddTransactionModalOpen).toBe(true);
    expect(useUIStore.getState().transactionModalInitialMode).toBe("expense");

    fireEvent.click(screen.getByRole("button", { name: /Log Income/i }));
    expect(useUIStore.getState().transactionModalInitialMode).toBe("income");

    fireEvent.click(screen.getByRole("button", { name: /Transfer/i }));
    expect(useUIStore.getState().transactionModalInitialMode).toBe("transfer");

    fireEvent.click(screen.getByRole("button", { name: /Import Statement/i }));
    expect(useUIStore.getState().transactionModalInitialMode).toBe("import");
  });

  it("renders compact 1-row mobile strip with >= 44px touch targets", () => {
    render(<DashboardQuickActions variant="mobile" />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    for (const btn of buttons) {
      expect(btn.className).toContain("min-h-11");
    }
  });
});
