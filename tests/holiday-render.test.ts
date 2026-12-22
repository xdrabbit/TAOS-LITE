import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOLIDAY_EMAILS, SCROOGE, type HolidayEmailKind } from "@/content/holiday/emails";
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
      // The only image, and nothing per-reader in its address.
      expect(out.match(/<img /g)).toHaveLength(1);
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

  it("both buttons go to the email's own page", () => {
    const { html: out } = render("future");
    expect(out.match(/href="https:\/\/taoslite\.com\/mac"/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
