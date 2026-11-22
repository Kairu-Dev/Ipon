"use client";

import { useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { SETTINGS_STRINGS as t } from "@/locale/settings";
import { ActivityEntityType } from "@convex/activityLogs";
import { Clock } from "lucide-react";

export function ActivityHistoryTab() {
  const [filter, setFilter] = useState<"all" | ActivityEntityType>("all");

  const queryArgs = filter === "all" ? {} : { entityType: filter };
  const { results, status, loadMore } = usePaginatedQuery(
    api.activityLogs.getActivityHistory,
    queryArgs,
    { initialNumItems: 20 }
  );

  return (
    <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl p-5 space-y-4">
      <div>
        <h2 className="font-h2 text-lg font-bold text-on-surface">{t.HISTORY_TITLE}</h2>
        <p className="text-secondary text-sm">{t.HISTORY_SUBTITLE}</p>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {t.HISTORY_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value as "all" | ActivityEntityType)}
            className={`min-h-10 px-3.5 py-1.5 rounded-full font-label-xs whitespace-nowrap transition-colors ${
              filter === f.value
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* History List */}
      {status === "LoadingFirstPage" ? (
        <div className="py-8 text-center font-body-sm text-secondary">Loading activity...</div>
      ) : results.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Clock className="w-8 h-8 text-outline mx-auto" />
          <p className="font-body-sm text-on-surface-variant">{t.HISTORY_EMPTY}</p>
        </div>
      ) : (
        <div className="divide-y divide-outline-variant/25 border border-outline-variant/30 rounded-xl overflow-hidden">
          {results.map((item) => {
            const dateLabel = new Date(item.createdAt).toLocaleString("en-PH", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <div
                key={String(item._id)}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-surface-container-lowest hover:bg-surface-container-low/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-body-sm text-on-surface truncate">{item.summary}</p>
                  <span className="font-label-xs text-[11px] text-on-surface-variant uppercase">
                    {item.entityType.replace("_", " ")} • {item.action}
                  </span>
                </div>
                <span className="font-label-xs text-on-surface-variant whitespace-nowrap shrink-0">
                  {dateLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {status === "CanLoadMore" && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => loadMore(20)}
            className="min-h-11 px-5 py-2 rounded-xl border border-primary text-primary font-label-xs hover:bg-primary/10"
          >
            {t.HISTORY_LOAD_MORE}
          </button>
        </div>
      )}
    </div>
  );
}
