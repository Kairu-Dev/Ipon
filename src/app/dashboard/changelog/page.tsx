"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  CHANGELOG_ENTRIES,
  CHANGELOG_SEEN_STORAGE_KEY,
  CHANGELOG_STRINGS as t,
  LATEST_CHANGELOG_VERSION,
  type ChangelogTag,
} from "@/locale/changelog";

function getTagClasses(tag: ChangelogTag): string {
  if (tag === "New") {
    return "bg-primary/15 text-primary border-primary/25";
  }
  if (tag === "Improved") {
    return "bg-tertiary-fixed/70 text-on-tertiary-fixed border-outline-variant/40";
  }
  return "bg-surface-container text-on-surface-variant border-outline-variant/50";
}

export default function ChangelogPage() {
  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHANGELOG_SEEN_STORAGE_KEY,
        LATEST_CHANGELOG_VERSION
      );
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/12 text-primary font-label-xs text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {t.BADGE_LATEST}
          </div>
          <h1 className="font-h1 text-h1 text-on-surface">{t.PAGE_TITLE}</h1>
          <p className="font-body-sm text-on-surface-variant max-w-2xl">
            {t.PAGE_SUBTITLE}
          </p>
        </div>

        <Link
          href="/dashboard"
          className="min-h-11 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-sm hover:bg-surface-container-low transition-colors inline-flex items-center gap-2 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t.BTN_BACK_DASHBOARD}
        </Link>
      </div>

      <div className="space-y-4">
        {CHANGELOG_ENTRIES.map((entry, idx) => (
          <article
            key={entry.version}
            className="p-5 sm:p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/60 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-lg bg-primary text-on-primary font-label-xs text-xs font-bold">
                  {entry.version}
                </span>
                <span className="font-label-xs text-xs text-on-surface-variant">
                  {entry.date}
                </span>
              </div>
              {idx === 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-label-xs text-[11px] font-semibold">
                  {t.BADGE_LATEST}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-h3 text-lg font-bold text-on-surface">
                {entry.title}
              </h2>
              <p className="font-body-sm text-sm text-on-surface-variant">
                {entry.summary}
              </p>
            </div>

            <ul className="space-y-2.5 pt-1">
              {entry.highlights.map((item) => (
                <li
                  key={item.text}
                  className="flex items-start gap-2.5 font-body-sm text-sm text-on-surface"
                >
                  <span
                    className={`mt-0.5 px-2 py-0.5 rounded-md border font-label-xs text-[11px] font-bold shrink-0 ${getTagClasses(
                      item.tag
                    )}`}
                  >
                    {item.tag}
                  </span>
                  <span className="leading-relaxed">{item.text}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
