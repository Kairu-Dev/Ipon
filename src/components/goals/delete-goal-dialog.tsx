"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { useUIStore } from "@/store/ui-store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/formatters";
import { GOALS_STRINGS as t } from "@/locale/goals";
import { AlertTriangle, Trash2 } from "lucide-react";

export function DeleteGoalDialog() {
  const deletingGoalId = useUIStore((s) => s.deletingGoalId);
  const setDeletingGoalId = useUIStore((s) => s.setDeletingGoalId);
  const selectedGoalId = useUIStore((s) => s.selectedGoalId);
  const setSelectedGoalId = useUIStore((s) => s.setSelectedGoalId);
  const setContributeGoalPanelOpen = useUIStore(
    (s) => s.setContributeGoalPanelOpen
  );

  const goal = useQuery(
    api.goals.getGoal,
    deletingGoalId ? { id: deletingGoalId } : "skip"
  );
  const deleteGoal = useMutation(api.goals.deleteGoal);

  const [removeTransactions, setRemoveTransactions] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = Boolean(deletingGoalId);

  const handleClose = () => {
    if (isDeleting) return;
    setDeletingGoalId(null);
    setRemoveTransactions(false);
    setError(null);
  };

  const handleConfirm = async () => {
    if (!deletingGoalId) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteGoal({
        goalId: deletingGoalId,
        removeTransactions,
      });
      if (selectedGoalId === deletingGoalId) {
        setContributeGoalPanelOpen(false);
        setSelectedGoalId(null);
      }
      setDeletingGoalId(null);
      setRemoveTransactions(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete goal");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md bg-surface-container-lowest p-0 overflow-hidden border-outline-variant/40 rounded-2xl">
        <DialogHeader className="px-6 py-4 border-b border-outline-variant/30 bg-surface-bright">
          <DialogTitle className="font-h3 text-h3 text-on-surface">
            {t.DELETE_DIALOG_TITLE.replace("{name}", goal?.name ?? "Goal")}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <p className="font-body-sm text-on-surface-variant">
            {t.DELETE_DIALOG_DESC}
          </p>

          {goal && goal.savedAmount > 0 && (
            <div className="p-3.5 rounded-xl bg-tertiary-fixed border border-tertiary/35 text-on-tertiary-fixed flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-tertiary shrink-0 mt-0.5" />
              <p className="font-body-sm text-xs">
                {t.DELETE_SAVINGS_WARNING.replace(
                  "{amount}",
                  formatCurrency(goal.savedAmount)
                )}
              </p>
            </div>
          )}

          <div className="space-y-2.5">
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                !removeTransactions
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant bg-surface-container-lowest"
              }`}
            >
              <input
                type="radio"
                name="delete-goal-tx-choice"
                checked={!removeTransactions}
                onChange={() => setRemoveTransactions(false)}
                className="mt-1 accent-primary"
              />
              <div>
                <div className="font-label-md text-on-surface">
                  {t.DELETE_OPT_KEEP_TITLE}
                </div>
                <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {t.DELETE_OPT_KEEP_DESC}
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                removeTransactions
                  ? "border-error bg-error-container/20"
                  : "border-outline-variant bg-surface-container-lowest"
              }`}
            >
              <input
                type="radio"
                name="delete-goal-tx-choice"
                checked={removeTransactions}
                onChange={() => setRemoveTransactions(true)}
                className="mt-1 accent-error"
              />
              <div>
                <div className="font-label-md text-on-surface">
                  {t.DELETE_OPT_REMOVE_TITLE}
                </div>
                <p className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                  {t.DELETE_OPT_REMOVE_DESC}
                </p>
              </div>
            </label>
          </div>

          {error && <p className="text-error font-body-sm">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isDeleting}
              className="flex-1 min-h-11 py-2.5 px-4 rounded-xl border border-outline-variant font-label-md text-on-surface-variant hover:bg-surface-container-low"
            >
              {t.BTN_CANCEL}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={isDeleting}
              className="flex-1 min-h-11 py-2.5 px-4 rounded-xl bg-error text-on-error font-label-md flex items-center justify-center gap-1.5 hover:opacity-95"
            >
              <Trash2 className="w-4 h-4" />
              {isDeleting ? t.BTN_DELETING : t.BTN_CONFIRM_DELETE}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
