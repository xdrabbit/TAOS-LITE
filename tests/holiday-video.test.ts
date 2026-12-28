// The 12 Days how-to videos: an optional `video` per spotlight, a public watch
// page at /12days/<day> that 404s for a day without one, and the banner's
// Watch button only when there is something to watch.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  SPOTLIGHTS,
  spotlightFor,
  spotlightVideoPath,
  spotlightWithVideo
} from "@/content/holiday/spotlights";
import WatchPage, { dynamicParams, generateStaticParams } from "@/app/12days/[day]/page";

vi.mock("next/navigation", async () => {
  const actual = await vi.importActual<typeof import("next/navigation")>("next/navigation");
  return { ...actual, usePathname: () => "/12days/2026-12-25" };
});

describe("spotlight videos", () => {
  it("every day with a video has its files in public/, and Christmas Day has one", () => {
    for (const s of SPOTLIGHTS.filter((x) => x.video)) {
      expect(existsSync(join(process.cwd(), "public", s.video!.src)), s.day).toBe(true);
      expect(existsSync(join(process.cwd(), "public", s.video!.poster)), s.day).toBe(true);
    }
    expect(spotlightFor("2026-12-25")?.video).toEqual({
      src: "/holiday/video/2026-12-25.mp4",
      poster: "/holiday/video/2026-12-25.jpg"
    });
  });

  it("every video is a day-named MP4 and JPEG under /holiday/video/", () => {
    for (const s of SPOTLIGHTS) {
      if (!s.video) continue;
      expect(s.video.src).toBe(`/holiday/video/${s.day}.mp4`);
      expect(s.video.poster).toBe(`/holiday/video/${s.day}.jpg`);
    }
  });

  it("spotlightWithVideo is null for a day without one, or outside the 12 Days", () => {
    expect(spotlightWithVideo("2026-12-25")?.day).toBe("2026-12-25");
    expect(spotlightWithVideo("2026-12-24")).toBeNull();
    expect(spotlightWithVideo("2027-02-01")).toBeNull();
    expect(spotlightVideoPath("2026-12-25")).toBe("/12days/2026-12-25");
  });
});

describe("the watch page /12days/<day>", () => {
  it("is built only for days with a video, and anything else is not rendered", () => {
    expect(generateStaticParams()).toEqual(SPOTLIGHTS.filter((s) => s.video).map((s) => ({ day: s.day })));
    expect(dynamicParams).toBe(false);
  });

  it("404s for a day without a video, a day outside the window, and nonsense", () => {
    for (const day of ["2026-12-24", "2027-01-06", "2027-02-01", "nonsense"]) {
      let digest: unknown;
      try {
        WatchPage({ params: { day } });
      } catch (e) {
        digest = (e as { digest?: unknown }).digest;
      }
      expect(digest, day).toBe("NEXT_NOT_FOUND");
    }
  });

  it("plays the day's video inline, with both languages and a way into TAOS", () => {
    const spot = spotlightFor("2026-12-25")!;
    const out = renderToStaticMarkup(createElement(() => WatchPage({ params: { day: "2026-12-25" } })));
    expect(out).toContain(`src="${spot.video!.src}"`);
    expect(out).toContain(`poster="${spot.video!.poster}"`);
    expect(out).toMatch(/<video[^>]*playsinline/i);
    expect(out).toContain('preload="none"');
    const plain = out.replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
    for (const text of [spot.title.en, spot.title.es, spot.line.en, spot.line.es, "Open TAOS · Abrir TAOS"]) {
      expect(plain).toContain(text);
    }
    expect(out).toContain('href="/"');
  });

  it("is public: no SessionGate, no sign-in", () => {
    const src = readFileSync("app/12days/[day]/page.tsx", "utf8");
    const imports = src.split("\n").filter((l) => /^import |\bfrom "/.test(l)).join("\n");
    expect(imports).not.toMatch(/SessionGate|supabase|authClient|release/);
  });
});

describe("the banner's Watch button", () => {
  it("appears only when the day has a video, and plays it inline", () => {
    const src = readFileSync("components/HolidayBanner.tsx", "utf8");
    expect(src).toContain("{spot.video ? (");
    expect(src).toMatch(/<video[\s\S]*controls[\s\S]*playsInline[\s\S]*preload="none"/);
  });
});
