import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOLIDAY_EMAILS, SCROOGE, type HolidayEmailKind } from "@/content/holiday/emails";
import { spotlightFor } from "@/content/holiday/spotlights";
import { renderHolidayEmail } from "@/lib/email/holidayRender";

// The duet layout (Tom, 2026-12-22): each English paragraph, then its Spanish.
const KINDS = Object.keys(HOLIDAY_EMAILS) as HolidayEmailKind[];
const ORIGIN = "https://taoslite.com";
const render = (kind: HolidayEmailKind) =>
  renderHolidayEmail({ kind, origin: ORIGIN, unsubscribeUrl: `${ORIGIN}/api/email/unsubscribe?u=x&s=y`, footerAddress: "PO Box 1" });
const html = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

describe("12 Days email layout", () => {
  for (const kind of KINDS) {
    it(`${kind}: English and Spanish paragraphs alternate, in order`, () => {
      const { html: out, text } = render(kind);
      const { en, es } = HOLIDAY_EMAILS[kind];
      let at = 0;
      en.paragraphs.forEach((p, i) => {
        for (const line of [p, es.paragraphs[i]]) {
          const next = out.indexOf(html(line), at);
          expect(next, line.slice(0, 40)).toBeGreaterThan(at);
          at = next;
        }
      });
      expect(text.indexOf(en.paragraphs[0])).toBeLessThan(text.indexOf(es.paragraphs[0]));
      expect(text.indexOf(es.paragraphs[0])).toBeLessThan(text.indexOf(en.paragraphs[1] ?? es.paragraphs[0]) + 1);
    });

    it(`${kind}: the yin-yang is a static file that exists, with both titles as alt text`, () => {
      const { html: out } = render(kind);
      const { en, es } = HOLIDAY_EMAILS[kind];
      expect(out).toContain(`src="${ORIGIN}/email/holiday/${kind}.png"`);
      expect(out).toContain(`alt="${html(en.title)} · ${html(es.title)}"`);
      expect(existsSync(`public/email/holiday/${kind}.png`)).toBe(true);
      // The only image besides a spotlight video's poster, and nothing
      // per-reader in either address.
      const day = HOLIDAY_EMAILS[kind].spotlightDay;
      const poster = day ? spotlightFor(day)?.video : undefined;
      expect(out.match(/<img /g)).toHaveLength(poster ? 2 : 1);
      for (const m of out.matchAll(/<img src="([^"]+)"/g)) expect(m[1]).not.toContain("?");
    });
  }

  it("the gift card offer appears in both languages only where it belongs", () => {
    for (const kind of KINDS) {
      const { html: out } = render(kind);
      const want = HOLIDAY_EMAILS[kind].scrooge;
      expect(out.includes(html(SCROOGE.en.title)), kind).toBe(want);
      expect(out.includes(html(SCROOGE.es.title)), kind).toBe(want);
    }
  });

  it("Present shows Day 1's video poster, linked to the public watch page, with both languages", () => {
    const { html: out, text } = render("present");
    const spot = spotlightFor("2026-12-25")!;
    const watch = `${ORIGIN}/12days/2026-12-25`;
    expect(out).toContain(`src="${ORIGIN}/holiday/video/2026-12-25.jpg"`);
    expect(out).toContain(
      `alt="${html(`▶ Watch the video: ${spot.title.en} · Ver el video: ${spot.title.es}`)}"`
    );
    // The image itself is the link, and so is the line under it.
    expect(out).toMatch(new RegExp(`<a href="${watch}"[^>]*><img src="${ORIGIN}/holiday/video/2026-12-25\\.jpg"`));
    expect(out.match(new RegExp(`href="${watch}"`, "g"))).toHaveLength(3);
    expect(out).toContain("&#9654; Watch the video</a>");
    expect(out).toContain(">Ver el video</a>");
    expect(text).toContain(`▶ Watch the video · Ver el video: ${watch}`);
    // With the spotlight block, after its links.
    expect(out.indexOf(`src="${ORIGIN}/holiday/video/`)).toBeGreaterThan(out.indexOf(`${ORIGIN}/vision`));
  });

  it("a spotlight without a video has no poster and no watch link", () => {
    // Past (Dec 24) and Last (Jan 5) carry spotlights without a video.
    for (const kind of ["past", "last"] as const) {
      const { html: out, text } = render(kind);
      expect(out, kind).not.toContain("/holiday/video/");
      expect(out, kind).not.toContain("/12days/");
      expect(text, kind).not.toContain("/12days/");
    }
    // And Present falls back the same way the day its video is taken out.
    const spot = spotlightFor("2026-12-25")!;
    const video = spot.video;
    try {
      delete spot.video;
      const { html: out } = render("present");
      expect(out).not.toContain("/12days/");
      expect(out.match(/<img /g)).toHaveLength(1);
    } finally {
      spot.video = video;
    }
  });

  it("Future carries Day 2's poster", () => {
    const { html: out } = render("future");
    expect(out).toContain(`src="${ORIGIN}/holiday/video/2026-12-26.jpg"`);
    expect(out).toContain(`${ORIGIN}/12days/2026-12-26`);
  });

  it("both buttons go to the email's own page", () => {
    const { html: out } = render("future");
    expect(out.match(/href="https:\/\/taoslite\.com\/mac"/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
