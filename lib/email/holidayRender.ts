// The 12 Days emails as subject + HTML + plain text — English first, then
// Spanish, in one message (Tom, 2026-12-22). The words are in
// content/holiday/emails.ts and content/holiday/spotlights.ts; this file is
// only the layout, the same old-fashioned table HTML as lib/email/render.ts
// (no web fonts, no images, nothing that tracks an open).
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
import { spotlightFor } from "@/content/holiday/spotlights";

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

const P = "margin:0 0 14px;font-size:16px;line-height:1.55;color:#4a3b28;";
const BOX = "margin:0 0 18px;padding:14px 16px;border-radius:14px;background:#fbf5ea;border:1px solid #eadfcd;";
const LINK = "color:#b45309;font-weight:600;text-decoration:underline;";

function section(kind: HolidayEmailKind, lang: "en" | "es", origin: string): { html: string; text: string[] } {
  const email = HOLIDAY_EMAILS[kind];
  const side = email[lang];
  const spot = email.spotlightDay ? spotlightFor(email.spotlightDay) : null;
  const buttonUrl = `${origin}${email.path}`;
  const subscribeUrl = `${origin}${SUBSCRIBE_PATH}`;
  const chrome = HOLIDAY_EMAIL_CHROME[lang];

  const html: string[] = [
    `<p lang="${lang}" style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;color:#3b2a14;">${esc(side.title)}</p>`,
    ...side.paragraphs.map((p) => `<p lang="${lang}" style="${P}">${esc(p)}</p>`)
  ];
  const text: string[] = [side.title, "", ...side.paragraphs.flatMap((p) => [p, ""])];

  if (spot) {
    const links = spot.links.map((l) => `<a href="${esc(origin + l.href)}" style="${LINK}">${esc(l.label[lang])}</a>`).join(" &middot; ");
    html.push(
      `<div lang="${lang}" style="${BOX}"><p style="margin:0 0 6px;font-size:16px;font-weight:600;color:#3b2a14;">${esc(spot.title[lang])}</p>` +
        `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:#4a3b28;">${esc(spot.line[lang])}</p>` +
        `<p style="margin:0;font-size:15px;">${links}</p></div>`
    );
    text.push(spot.title[lang], spot.line[lang], ...spot.links.map((l) => `${l.label[lang]}: ${origin}${l.href}`), "");
  }

  if (email.scrooge) {
    const s = SCROOGE[lang];
    html.push(
      `<div lang="${lang}" style="${BOX}"><p style="margin:0 0 6px;font-size:16px;font-weight:600;color:#3b2a14;">${esc(s.title)}</p>` +
        `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:#4a3b28;">${esc(s.body)}</p>` +
        `<p style="margin:0;font-size:15px;"><a href="${esc(subscribeUrl)}" style="${LINK}">${esc(s.link)}</a></p></div>`
    );
    text.push(s.title, s.body, `${s.link}: ${subscribeUrl}`, "");
  }

  html.push(
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;"><tr><td style="background:#b45309;border-radius:999px;">` +
      `<a href="${esc(buttonUrl)}" style="display:inline-block;padding:13px 26px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(side.button)}</a>` +
      `</td></tr></table>`,
    `<p lang="${lang}" style="margin:0;font-size:16px;line-height:1.5;color:#4a3b28;">${esc(chrome.signoff)}</p>`
  );
  text.push(`${side.button}: ${buttonUrl}`, "", chrome.signoff);
  return { html: html.join("\n              "), text };
}

export function renderHolidayEmail(input: HolidayRenderInput): RenderedHolidayEmail {
  const email = HOLIDAY_EMAILS[input.kind];
  const subject = `${email.en.subject} · ${email.es.subject}`;
  const preheader = `${email.en.preheader} · ${email.es.preheader}`;
  const en = section(input.kind, "en", input.origin);
  const es = section(input.kind, "es", input.origin);
  const { en: ce, es: cs } = HOLIDAY_EMAIL_CHROME;
  const unsub = esc(input.unsubscribeUrl);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f0e6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f0e6;">
      <tr>
        <td align="center" style="padding:28px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
            <tr>
              <td style="padding:0 4px 14px;font-size:14px;font-weight:600;letter-spacing:0.04em;color:#b45309;">TAOS · The 12 Days of TAOS</td>
            </tr>
            <tr>
              <td style="background:#ffffff;border:1px solid #eadfcd;border-radius:18px;padding:26px 24px;">
              ${en.html}
              </td>
            </tr>
            <tr><td style="height:16px;line-height:16px;font-size:0;">&nbsp;</td></tr>
            <tr>
              <td lang="es" style="background:#ffffff;border:1px solid #eadfcd;border-radius:18px;padding:26px 24px;">
              <p style="margin:0 0 12px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#9a7b4f;">En español</p>
              ${es.html}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 6px 0;font-size:12px;line-height:1.6;color:#8a7a64;">
                ${esc(ce.why)} <a href="${unsub}" style="color:#8a7a64;text-decoration:underline;">${esc(ce.unsubscribe)}</a><br>
                <span lang="es">${esc(cs.why)} <a href="${unsub}" style="color:#8a7a64;text-decoration:underline;">${esc(cs.unsubscribe)}</a></span><br>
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

  const text = [
    ...en.text,
    "",
    "— En español —",
    "",
    ...es.text,
    "",
    "--",
    ce.why,
    `${ce.unsubscribe}: ${input.unsubscribeUrl}`,
    cs.why,
    `${cs.unsubscribe}: ${input.unsubscribeUrl}`,
    input.footerAddress,
    ""
  ].join("\n");

  return { subject, html, text };
}
