"use client";

import { useEffect, useState } from "react";
import type { Spotlight } from "@/content/holiday/spotlights";
import type { ChromeCopy } from "@/lib/chrome/copy";
import { denverDay } from "@/lib/holiday";
import { bannerSpotlight, HOLIDAY_DISMISS_KEY, spotlightLang } from "@/lib/holidayBanner";

// The 12 Days of TAOS banner on the signed-in home screen (2026-12-24 →
// 2027-01-05): the day's spotlight, one line and a link or two, hidden for
// the rest of the Taos day with one tap. Decided in the browser AFTER mount
// (the dismissal is in localStorage and the preview is in the URL), so it
// never renders on the server and never fights hydration. Outside the window
// it renders nothing at all. Rules: lib/holidayBanner.ts. Copy:
// content/holiday/spotlights.ts.

export function HolidayBanner({ copy, lang, founder }: { copy: ChromeCopy; lang: string; founder: boolean }): JSX.Element | null {
  const [spot, setSpot] = useState<Spotlight | null>(null);

  useEffect(() => {
    let hiddenDay: string | null = null;
    try {
      hiddenDay = window.localStorage.getItem(HOLIDAY_DISMISS_KEY);
    } catch {
      /* private mode: it just shows again */
    }
    const preview = new URLSearchParams(window.location.search).get("holiday");
    setSpot(bannerSpotlight({ preview, founder, hiddenDay }));
  }, [founder]);

  if (!spot) return null;
  const l = spotlightLang(lang);

  function hide() {
    try {
      window.localStorage.setItem(HOLIDAY_DISMISS_KEY, denverDay());
    } catch {
      /* hidden for this visit only */
    }
    setSpot(null);
  }

  return (
    <div
      data-holiday-banner={spot.day}
      className="flex items-start gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] px-4 py-3 text-sm text-amber-100/85"
    >
      <div className="flex-1">
        <p className="text-[11px] uppercase tracking-wide text-amber-300/80">{copy.holidayKicker}</p>
        <p className="mt-1 font-semibold text-amber-100">{spot.title[l]}</p>
        <p className="mt-0.5 text-amber-100/75">{spot.line[l]}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {spot.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-[36px] items-center rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-stone-950"
            >
              {link.label[l]}
            </a>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={hide}
        aria-label={copy.holidayHide}
        title={copy.holidayHide}
        className="text-lg leading-none text-amber-100/40 transition hover:text-amber-100/80"
      >
        ×
      </button>
    </div>
  );
}
