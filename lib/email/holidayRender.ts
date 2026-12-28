// The 12 Days emails as subject + HTML + plain text, English and Spanish in
// one message as a duet (Tom, 2026-12-22). The words are in
// content/holiday/emails.ts and content/holiday/spotlights.ts; this file is
// only the layout, the same old-fashioned table HTML as lib/email/render.ts
// (no web fonts, static images only, nothing that tracks an open).
//
// What can appear: the fixed copy, links on the email origin, the unsubscribe
// URL and the footer address. There is no parameter through which anything
// about the reader could arrive.

import {
  HOLIDAY_EMAIL_CHROME,
  HOLIDAY_EMAILS,
  SCROOGE,
  SUBSCRIBE_PATH,
  type HolidayEmailKind
} from "@/content/holiday/emails";
import { SPOTLIGHT_VIDEO_COPY, spotlightFor, spotlightVideoPath } from "@/content/holiday/spotlights";

export interface HolidayRenderInput {
  kind: HolidayEmailKind;
  /** https://taoslite.com — no trailing slash. */
  origin: string;
  unsubscribeUrl: string;
  footerAddress: string;
}

export interface RenderedHolidayEmail {
  subject: string;
  html: string;
  text: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// The duet (Tom, 2026-12-22): each English paragraph, then its Spanish
// answering it from the other side, under a yin-yang with both titles. The
// yin-yang is the only image: a static file on the site
// (public/email/holiday/<kind>.png, drawn by scripts/holiday-email-art.mjs),
// the same for every reader, with no query string — so it can't tell us who
// opened what. Every word in it is also in the text below it. A spotlight
// day with a video adds its poster (public/holiday/video/<day>.jpg, the same
// rule: static, no query string), linked to the public watch page
// /12days/<day> — an email can't play a video or overlay a play button.
const PINE = "#0f3a2e";
const EMBER = "#d8402b";
const EN_BUBBLE =
  "margin:0;padding:14px 16px;border-radius:4px 16px 16px 16px;background:#ffffff;border:1px solid #e4ddd2;" +
  "font-size:16px;line-height:1.55;color:#14201c;";
const ES_BUBBLE =
  "margin:0;padding:14px 16px;border-radius:16px 4px 16px 16px;background:#fbebe6;border:1px solid #f3d3ca;" +
  "font-size:16px;line-height:1.55;color:#3a1510;";
const BOX_TITLE = "display:block;margin:0 0 6px;font-size:16px;font-weight:700;";
const LINK_EN = `color:${PINE};font-weight:600;text-decoration:underline;`;
const LINK_ES = `color:#b4321f;font-weight:600;text-decoration:underline;`;

/** One English bubble and its Spanish answer, offset to the other side. */
function duet(enHtml: string, esHtml: string, last = false): string {
  return (
    `<tr><td style="padding:0 36px 6px 0;"><div lang="en" style="${EN_BUBBLE}">${enHtml}</div></td></tr>` +
    `<tr><td style="padding:0 0 ${last ? 0 : 16}px 36px;"><div lang="es" style="${ES_BUBBLE}">${esHtml}</div></td></tr>`
  );
}

function button(label: string, url: string, color: string, lang: "en" | "es"): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 0;"><tr><td lang="${lang}" style="background:${color};border-radius:999px;">` +
    `<a href="${esc(url)}" style="display:inline-block;padding:12px 24px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)}</a>` +
    `</td></tr></table>`
  );
}

export function renderHolidayEmail(input: HolidayRenderInput): RenderedHolidayEmail {
  const { kind, origin } = input;
  const email = HOLIDAY_EMAILS[kind];
  const { en, es } = email;
  const subject = `${en.subject} · ${es.subject}`;
  const preheader = `${en.preheader} · ${es.preheader}`;
  const spot = email.spotlightDay ? spotlightFor(email.spotlightDay) : null;
  const buttonUrl = `${origin}${email.path}`;
  const subscribeUrl = `${origin}${SUBSCRIBE_PATH}`;
  const art = `${origin}/email/holiday/${kind}.png`;
  const { en: ce, es: cs } = HOLIDAY_EMAIL_CHROME;
  const unsub = esc(input.unsubscribeUrl);

  const rows: string[] = [];
  const text: string[] = [en.title, es.title, ""];
  const count = Math.max(en.paragraphs.length, es.paragraphs.length);
  for (let i = 0; i < count; i++) {
    const a = en.paragraphs[i] ?? "";
    const b = es.paragraphs[i] ?? "";
    rows.push(duet(esc(a), esc(b)));
    text.push(a, "", b, "");
  }

  if (spot) {
    const box = (lang: "en" | "es", link: string) =>
      `<span style="${BOX_TITLE}">${esc(spot.title[lang])}</span>${esc(spot.line[lang])}<br>` +
      spot.links.map((l) => `<a href="${esc(origin + l.href)}" style="${link}">${esc(l.label[lang])}</a>`).join(" &middot; ");
    rows.push(duet(box("en", LINK_EN), box("es", LINK_ES)));
    for (const lang of ["en", "es"] as const) {
      text.push(spot.title[lang], spot.line[lang], ...spot.links.map((l) => `${l.label[lang]}: ${origin}${l.href}`), "");
    }
    if (spot.video) {
      const watch = SPOTLIGHT_VIDEO_COPY.watchVideo;
      const watchUrl = `${origin}${spotlightVideoPath(spot.day)}`;
      const alt = `▶ ${watch.en}: ${spot.title.en} · ${watch.es}: ${spot.title.es}`;
      rows.push(
        `<tr><td align="center" style="padding:0 0 16px;">` +
          `<a href="${esc(watchUrl)}" style="display:inline-block;text-decoration:none;">` +
          `<img src="${esc(origin + spot.video.poster)}" width="200" height="356" alt="${esc(alt)}" style="display:block;width:200px;height:356px;border:0;border-radius:16px;background:#14201c;"></a>` +
          `<p style="margin:8px 0 0;font-size:15px;line-height:1.4;">` +
          `<a href="${esc(watchUrl)}" lang="en" style="${LINK_EN}">&#9654; ${esc(watch.en)}</a> &middot; ` +
          `<a href="${esc(watchUrl)}" lang="es" style="${LINK_ES}">${esc(watch.es)}</a></p>` +
          `</td></tr>`
      );
      text.push(`▶ ${watch.en} · ${watch.es}: ${watchUrl}`, "");
    }
  }

  if (email.scrooge) {
    const box = (lang: "en" | "es", link: string) =>
      `<span style="${BOX_TITLE}">${esc(SCROOGE[lang].title)}</span>${esc(SCROOGE[lang].body)}<br>` +
      `<a href="${esc(subscribeUrl)}" style="${link}">${esc(SCROOGE[lang].link)}</a>`;
    rows.push(duet(box("en", LINK_EN), box("es", LINK_ES)));
    for (const lang of ["en", "es"] as const) {
      text.push(SCROOGE[lang].title, SCROOGE[lang].body, `${SCROOGE[lang].link}: ${subscribeUrl}`, "");
    }
  }

  rows.push(
    duet(
      `${esc(ce.signoff)}${button(en.button, buttonUrl, PINE, "en")}`,
      `${esc(cs.signoff)}${button(es.button, buttonUrl, EMBER, "es")}`,
      true
    )
  );
  text.push(`${en.button}: ${buttonUrl}`, `${es.button}: ${buttonUrl}`, "", `${ce.signoff} · ${cs.signoff}`);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f3ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3ee;">
      <tr>
        <td align="center" style="padding:28px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;">
            <tr>
              <td align="center" style="padding:0 0 6px;font-size:14px;font-weight:600;color:${PINE};">The 12 Days of TAOS · <span lang="es" style="color:${EMBER};">Los 12 Días de TAOS</span></td>
            </tr>
            <tr>
              <td align="center" style="padding:8px 0 10px;"><img src="${esc(art)}" width="220" height="220" alt="${esc(en.title)} · ${esc(es.title)}" style="display:block;width:220px;height:220px;border:0;"></td>
            </tr>
            <tr>
              <td align="center" style="padding:0 0 22px;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.15;font-weight:700;color:${PINE};">${esc(en.title)}</p>
                <p lang="es" style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.2;font-style:italic;color:${EMBER};">${esc(es.title)}</p>
              </td>
            </tr>
            <tr>
              <td>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${rows.join("\n                  ")}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 6px 0;font-size:12px;line-height:1.6;color:#6b756f;">
                ${esc(ce.why)} <a href="${unsub}" style="color:#6b756f;text-decoration:underline;">${esc(ce.unsubscribe)}</a><br>
                <span lang="es">${esc(cs.why)} <a href="${unsub}" style="color:#6b756f;text-decoration:underline;">${esc(cs.unsubscribe)}</a></span><br>
                ${esc(input.footerAddress)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

  const footer = [
    "",
    "--",
    ce.why,
    `${ce.unsubscribe}: ${input.unsubscribeUrl}`,
    cs.why,
    `${cs.unsubscribe}: ${input.unsubscribeUrl}`,
    input.footerAddress,
    ""
  ];
  return { subject, html, text: [...text, ...footer].join("\n") };
}
