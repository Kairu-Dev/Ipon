"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUIStore } from "@/store/ui-store";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { createGoalSchema, CreateGoalInput } from "@/lib/validation";
import { GOAL_ICONS, GOAL_ICON_MAP } from "@/constants/goals";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FieldInput } from "@/components/ui/field-input";
import { Calendar } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { GOALS_STRINGS } from "@/locale/goals";

export function CreateGoalModal() {
  const isCreateGoalModalOpen = useUIStore((s) => s.isCreateGoalModalOpen);
  const setCreateGoalModalOpen = useUIStore((s) => s.setCreateGoalModalOpen);
  const editingGoalId = useUIStore((s) => s.editingGoalId);
  const setEditingGoalId = useUIStore((s) => s.setEditingGoalId);

  const editingGoal = useQuery(
    api.goals.getGoal,
    editingGoalId ? { id: editingGoalId } : "skip"
  );

  const createGoal = useMutation(api.goals.createGoal);
  const updateGoal = useMutation(api.goals.updateGoal);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isEditMode = Boolean(editingGoalId);
  const hydratedGoalIdRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<CreateGoalInput>({
    resolver: zodResolver(createGoalSchema),
    defaultValues: {
      icon: GOAL_ICONS[0].value,
      name: "",
      targetAmount: undefined,
      initialDeposit: undefined,
      deadline: "",
      date: new Date().toLocaleDateString("en-CA"),
    },
  });

  useEffect(() => {
    if (!isCreateGoalModalOpen) {
      hydratedGoalIdRef.current = null;
      return;
    }

    if (isEditMode && editingGoal) {
      const targetId = String(editingGoal._id);
      if (hydratedGoalIdRef.current !== targetId) {
        hydratedGoalIdRef.current = targetId;
        reset({
          icon: editingGoal.icon || GOAL_ICONS[0].value,
          name: editingGoal.name,
          targetAmount: editingGoal.targetAmount,
          initialDeposit: undefined,
          deadline: editingGoal.deadline,
          date: new Date().toLocaleDateString("en-CA"),
        });
      }
    } else if (!isEditMode && hydratedGoalIdRef.current !== "__create__") {
      hydratedGoalIdRef.current = "__create__";
      reset({
        icon: GOAL_ICONS[0].value,
        name: "",
        targetAmount: undefined,
        initialDeposit: undefined,
        deadline: "",
        date: new Date().toLocaleDateString("en-CA"),
      });
    }
  }, [isEditMode, editingGoal, isCreateGoalModalOpen, reset]);

  const selectedIcon = useWatch({ control, name: "icon" });
  const nameValue = useWatch({ control, name: "name" });

  const onSubmit = async (data: CreateGoalInput) => {
    try {
      setIsSubmitting(true);
      setServerError(null);
      if (isEditMode && editingGoalId) {
        await updateGoal({
          goalId: editingGoalId,
          name: data.name,
          icon: data.icon,
          targetAmount: data.targetAmount,
          deadline: data.deadline,
          date: data.date,
        });
      } else {
        await createGoal(data);
      }
      reset();
      setEditingGoalId(null);
      setCreateGoalModalOpen(false);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : isEditMode
            ? GOALS_STRINGS.ERR_GENERIC_UPDATE
            : GOALS_STRINGS.ERR_GENERIC_CREATE
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      reset();
      setServerError(null);
      setEditingGoalId(null);
      setCreateGoalModalOpen(false);
    }
  };

  return (
    <Dialog open={isCreateGoalModalOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md bg-surface-container-lowest p-0 overflow-hidden border-outline-variant/50 flex flex-col max-h-[90dvh] rounded-t-2xl sm:rounded-2xl gap-0">
        <DialogHeader className="px-6 pr-12 py-4 border-b border-outline-variant/40 bg-surface-bright shrink-0">
          <DialogTitle className="font-h3 text-h3 text-on-surface">
            {isEditMode ? GOALS_STRINGS.MODAL_TITLE_EDIT : GOALS_STRINGS.MODAL_TITLE}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 overflow-y-auto flex-1">
          <form id="create-goal-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
            {serverError && (
              <div className="p-3 bg-error/10 text-error rounded-lg text-sm font-medium">
                {serverError}
              </div>
            )}

            {/* Icon Selector Row */}
            <div>
              <label className="font-label-md text-label-md text-on-surface block mb-3">{GOALS_STRINGS.LABEL_ICON}</label>
              <div className="flex flex-wrap gap-2.5 justify-between">
                {GOAL_ICONS.map((item) => {
                  const Icon = GOAL_ICON_MAP[item.icon as keyof typeof GOAL_ICON_MAP];
                  const isSelected = selectedIcon === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setValue("icon", item.value)}
                      aria-label={item.label}
                      className={cn(
                        "w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        isSelected
                          ? "bg-primary-container text-on-primary-container border-primary ring-2 ring-primary/20"
                          : "bg-surface-variant text-on-surface-variant border-transparent hover:border-outline"
                      )}
                    >
                      <Icon className="w-6 h-6" />
                    </button>
                  );
                })}
              </div>
              {errors.icon && <p className="text-error text-xs mt-1">{errors.icon.message}</p>}
            </div>

            {/* Goal Name Input */}
            <div>
              <div className="flex justify-between items-end mb-2">
                <label className="font-label-md text-label-md text-on-surface" htmlFor="goal-name">{GOALS_STRINGS.LABEL_NAME}</label>
                <span className={cn("text-xs", (nameValue?.length || 0) > 40 ? "text-error" : "text-on-surface-variant")}>
                  {nameValue?.length || 0}/40
                </span>
              </div>
              <FieldInput
                {...register("name")}
                surface="bright"
                state={errors.name ? "error" : "default"}
                className="px-4 py-3 text-body-base font-body-base"
                id="goal-name"
                placeholder={GOALS_STRINGS.PLACEHOLDER_NAME}
                type="text"
              />
              {errors.name && <p className="text-error text-xs mt-1">{errors.name.message}</p>}
            </div>

            {/* Target Amount Input */}
            <div>
              <label className="font-label-md text-label-md text-on-surface block mb-2" htmlFor="target-amount">{GOALS_STRINGS.LABEL_TARGET}</label>
              <FieldInput
                {...register("targetAmount", {
                  setValueAs: (v) => {
                    if (v === "") return undefined;
                    const n = Number(v);
                    return isNaN(n) ? undefined : n;
                  },
                })}
                surface="bright"
                state={errors.targetAmount ? "error" : "default"}
                startAdornment={<span className="font-currency text-currency text-on-surface-variant">₱</span>}
                className="pr-4 py-3 text-body-base font-body-base"
                id="target-amount"
                placeholder={GOALS_STRINGS.PLACEHOLDER_TARGET}
                type="number"
                step="any"
              />
              {errors.targetAmount && <p className="text-error text-xs mt-1">{errors.targetAmount.message}</p>}
            </div>

            {/* Initial Deposit Input (Optional — only shown when creating a new goal) */}
            {!isEditMode && (
              <div>
                <div className="flex justify-between mb-2">
                  <label className="font-label-md text-label-md text-on-surface" htmlFor="initial-deposit">{GOALS_STRINGS.LABEL_DEPOSIT}</label>
                  <span className="font-label-xs text-label-xs text-on-surface-variant">{GOALS_STRINGS.LABEL_OPTIONAL}</span>
                </div>
                <FieldInput
                  {...register("initialDeposit", {
                    setValueAs: (v) => {
                      if (v === "") return undefined;
                      const n = Number(v);
                      return isNaN(n) ? undefined : n;
                    },
                  })}
                  surface="bright"
                  state={errors.initialDeposit ? "error" : "default"}
                  startAdornment={<span className="font-currency text-currency text-on-surface-variant">₱</span>}
                  className="pr-4 py-3 text-body-base font-body-base"
                  id="initial-deposit"
                  placeholder={GOALS_STRINGS.PLACEHOLDER_TARGET}
                  type="number"
                  step="any"
                />
                {errors.initialDeposit && <p className="text-error text-xs mt-1">{errors.initialDeposit.message}</p>}
              </div>
            )}

            {/* Deadline Date Picker */}
            <div>
              <label className="font-label-md text-label-md text-on-surface block mb-2" htmlFor="deadline-date">{GOALS_STRINGS.LABEL_DEADLINE}</label>
              <FieldInput
                {...register("deadline")}
                surface="bright"
                state={errors.deadline ? "error" : "default"}
                startAdornment={<Calendar className="w-5 h-5 text-on-surface-variant" />}
                className="pl-12 pr-4 py-3 text-body-base font-body-base appearance-none"
                id="deadline-date"
                type="date"
                min={isEditMode ? undefined : new Date().toLocaleDateString("en-CA")}
              />
              {errors.deadline && <p className="text-error text-xs mt-1">{errors.deadline.message}</p>}
            </div>

            {/* Hidden date field for server submission */}
            <input type="hidden" {...register("date")} />
          </form>
        </div>

        <div className="px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-4 bg-surface-bright border-t border-outline-variant/40 flex flex-col gap-2 shrink-0 mt-auto">
          <Button
            form="create-goal-form"
            type="submit"
            variant="primary"
            size="touch"
            disabled={isSubmitting}
            className="w-full py-3 shadow-sm"
          >
            {isSubmitting
              ? isEditMode
                ? GOALS_STRINGS.BTN_SUBMITTING_EDIT
                : GOALS_STRINGS.BTN_SUBMITTING
              : isEditMode
                ? GOALS_STRINGS.BTN_SUBMIT_EDIT
                : GOALS_STRINGS.BTN_SUBMIT}
          </Button>
          <Button
            onClick={handleClose}
            disabled={isSubmitting}
            variant="ghost"
            size="touch"
            className="w-full text-on-surface-variant hover:text-on-surface"
            type="button"
          >
            {GOALS_STRINGS.BTN_CANCEL}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
