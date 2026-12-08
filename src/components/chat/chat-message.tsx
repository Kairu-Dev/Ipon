"use client";
// src/components/chat/chat-message.tsx
// Renders a single chat bubble with Google A2UI interactive response cards and modal inspection.
import { useState } from "react";
import { GoalProgressCard } from "./goal-progress-card";
import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Maximize2, Sparkles } from "lucide-react";

const pad = (n: number) => String(n).padStart(2, "0");

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
}

export function ChatMessage({ role, content }: ChatMessageProps) {
  const [isA2uiModalOpen, setIsA2uiModalOpen] = useState(false);
  const currentMonth = `${new Date().getFullYear()}-${pad(new Date().getMonth() + 1)}`;
  const totals = useQuery(api.transactions.getTotals, { month: currentMonth });

  const goalProgressMatch = content.match(/\|\|\|GOAL_PROGRESS\|\|\|([\s\S]*?)\|\|\|END\|\|\|/);
  let goalProgressData: { goalId: string | null } | null = null;
  let displayContent = content;

  if (goalProgressMatch) {
    try {
      const parsed = JSON.parse(goalProgressMatch[1]);
      if (parsed && (parsed.goalId === null || typeof parsed.goalId === "string")) {
        goalProgressData = parsed;
        displayContent = displayContent.replace(goalProgressMatch[0], "");
      }
    } catch (e) {
      console.warn("GoalProgress parse fail", e);
    }
  }

  const isUser = role === "user";

  if (isUser) {
    return (
      <div className="flex gap-3 max-w-[85%] self-end flex-row-reverse">
        <div className="w-8 h-8 rounded-full bg-primary text-on-primary font-label-xs font-bold flex items-center justify-center shrink-0 mt-1 shadow-2xs">
          You
        </div>
        <div className="chat-bubble-user font-medium">
          <p className="whitespace-pre-wrap">{content}</p>
        </div>
      </div>
    );
  }

  let verdictData: { verdict: "safe" | "caution" | "risk"; verdict_reason: string } | null = null;
  let budgetBreakdown: Array<{ category: string; limit: number; spent: number; percentage: number }> | null = null;

  const verdictMatch = content.match(/\|\|\|VERDICT\|\|\|([\s\S]*?)\|\|\|END\|\|\|/);
  if (verdictMatch) {
    try {
      const parsed = JSON.parse(verdictMatch[1]);
      if (
        parsed &&
        typeof parsed.verdict === "string" &&
        typeof parsed.verdict_reason === "string" &&
        ["safe", "caution", "risk"].includes(parsed.verdict)
      ) {
        verdictData = parsed;
        displayContent = displayContent.replace(verdictMatch[0], "");
      }
    } catch (e) {
      console.warn("Verdict parse fail", e);
    }
  }

  const budgetMatch = content.match(/\|\|\|BUDGET_BREAKDOWN\|\|\|([\s\S]*?)\|\|\|END\|\|\|/);
  if (budgetMatch) {
    try {
      const parsed = JSON.parse(budgetMatch[1]);
      if (
        Array.isArray(parsed) &&
        parsed.every(
          (item: Record<string, unknown>) =>
            typeof item.category === "string" &&
            typeof item.limit === "number" &&
            typeof item.spent === "number" &&
            typeof item.percentage === "number"
        )
      ) {
        budgetBreakdown = parsed;
        displayContent = displayContent.replace(budgetMatch[0], "");
      }
    } catch (e) {
      console.warn("Budget parse fail", e);
    }
  }

  const affordabilityMatch = content.match(/\|\|\|AFFORDABILITY_CHECK\|\|\|([\s\S]*?)\|\|\|END\|\|\|/);
  if (affordabilityMatch) {
    try {
      const parsed = JSON.parse(affordabilityMatch[1]);
      if (parsed && typeof parsed.cost === "number") {
        displayContent = displayContent.replace(affordabilityMatch[0], "");

        if (totals !== undefined) {
          if (totals.remainingBalance < parsed.cost) {
            verdictData = {
              verdict: "risk",
              verdict_reason: `Insufficient balance (Cost: ₱${parsed.cost.toLocaleString()})`,
            };
          } else {
            verdictData = { verdict: "safe", verdict_reason: "You have enough balance." };
            if (
              budgetBreakdown &&
              budgetBreakdown.length > 0 &&
              budgetBreakdown[0].percentage > 100
            ) {
              verdictData = {
                verdict: "caution",
                verdict_reason: "This will put you over your category budget.",
              };
            }
          }
        }
      }
    } catch (e) {
      console.warn("Affordability parse fail", e);
    }
  }

  // Strip any stray unclosed or residual ||| tags so raw delimiters never leak into the UI
  displayContent = displayContent
    .replace(/\|\|\|[A-Z_]+\|\|\|[\s\S]*?(\|\|\|END\|\|\|$)/g, "")
    .trim();

  const preProcessedContent = displayContent
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^[\*\-] /gm, "• ");

  const cleanContentParts = preProcessedContent.split(/(\*\*.*?\*\*)/g);

  const verdictIcons = {
    safe: "check_circle",
    caution: "warning",
    risk: "error",
  };

  const hasA2uiWidget = Boolean(
    (budgetBreakdown && budgetBreakdown.length > 0) ||
      verdictData ||
      goalProgressData
  );

  const renderStructuredWidgets = () => (
    <>
      {budgetBreakdown && budgetBreakdown.length > 0 && (
        <div className="flex flex-col gap-3.5 py-2">
          {budgetBreakdown.map((item, idx) => (
            <div
              key={idx}
              className="flex flex-col gap-1.5 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40"
            >
              <div className="flex justify-between items-center text-sm font-bold text-on-surface tabular-nums">
                <span>{item.category}</span>
                <span>
                  ₱{item.spent.toLocaleString("en-PH")} / ₱
                  {item.limit.toLocaleString("en-PH")}
                </span>
              </div>
              <div className="w-full h-2.5 bg-surface-container rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    item.percentage >= 100 ? "bg-error" : "bg-primary"
                  }`}
                  style={{ width: `${Math.min(item.percentage, 100)}%` }}
                />
              </div>
              <div className="text-right text-[11px] font-bold text-on-surface-variant uppercase tracking-tight tabular-nums">
                {item.percentage}% of {item.category.toLowerCase()} budget
              </div>
            </div>
          ))}
        </div>
      )}

      {verdictData && (
        <div className="mt-1 p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60 flex items-center gap-3 shadow-2xs">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              verdictData.verdict === "safe"
                ? "bg-primary-fixed text-on-primary-fixed"
                : verdictData.verdict === "caution"
                  ? "bg-tertiary-fixed text-on-tertiary-fixed"
                  : "bg-error-container text-on-error-container"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {verdictIcons[verdictData.verdict]}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-label-md text-sm font-extrabold text-on-surface">
              {verdictData.verdict === "safe"
                ? "Safe to Spend"
                : verdictData.verdict === "caution"
                  ? "Caution"
                  : "High Risk"}
            </p>
            <p className="font-body-sm text-xs font-medium text-on-surface-variant">
              {verdictData.verdict_reason.includes("Impact on savings")
                ? verdictData.verdict_reason
                : `Impact on savings: ${verdictData.verdict_reason}`}
            </p>
          </div>
        </div>
      )}

      {goalProgressData && (
        <div className="mt-1">
          <GoalProgressCard goalId={goalProgressData.goalId} />
        </div>
      )}
    </>
  );

  return (
    <div className="flex gap-3 max-w-[90%] sm:max-w-[85%] self-start">
      <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0 mt-1 shadow-2xs">
        <span
          className="material-symbols-outlined text-on-primary-container text-sm"
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-hidden="true"
        >
          auto_awesome
        </span>
      </div>
      <div className="chat-bubble-ai-text flex flex-col gap-3 bg-surface-container-lowest border-outline-variant/60 shadow-sm">
        {hasA2uiWidget && (
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-outline-variant/30">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-xs text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Google A2UI Response
            </span>
            <button
              type="button"
              onClick={() => setIsA2uiModalOpen(true)}
              className="font-label-xs text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              Expand Modal
            </button>
          </div>
        )}

        {cleanContentParts.length > 0 && displayContent.length > 0 && (
          <p className="whitespace-pre-wrap font-medium leading-relaxed text-on-surface">
            {cleanContentParts.map((part, i) => {
              if (part.startsWith("**") && part.endsWith("**")) {
                return (
                  <strong key={i} className="font-extrabold">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return part;
            })}
          </p>
        )}

        {renderStructuredWidgets()}
      </div>

      {/* Google A2UI Response Inspector Modal */}
      {hasA2uiWidget && (
        <Dialog open={isA2uiModalOpen} onOpenChange={setIsA2uiModalOpen}>
          <DialogContent className="sm:max-w-lg bg-surface-container-lowest p-0 overflow-hidden border border-outline-variant/60 rounded-t-3xl sm:rounded-3xl shadow-2xl gap-0">
            <DialogHeader className="px-6 pr-12 py-4 border-b border-outline-variant/40 bg-gradient-to-r from-primary/[0.08] via-surface-container-low to-surface-container-lowest">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label-xs text-[10px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  Google A2UI Insight Surface
                </span>
              </div>
              <DialogTitle className="font-h2 text-lg font-extrabold text-on-surface">
                Ipon AI Financial Analysis
              </DialogTitle>
            </DialogHeader>
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70dvh]">
              {displayContent.length > 0 && (
                <p className="whitespace-pre-wrap font-body-sm text-sm font-medium text-on-surface leading-relaxed">
                  {displayContent.replace(/\*\*/g, "")}
                </p>
              )}
              {renderStructuredWidgets()}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
