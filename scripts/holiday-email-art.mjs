// Draws the yin-yang at the top of each 12 Days email: the English title along
// the white half, the Spanish along the red half (Tom, 2026-12-22). Emails
// can't show SVG or web fonts, so this writes one PNG per email into
// public/email/holiday/, served as plain static files.
//
// Run on a Mac with Google Chrome:  node scripts/holiday-email-art.mjs
// (uses npx tsx to read the titles from content/holiday/emails.ts).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SIZE = 440; // drawn at 2x; the email shows it at 220px
const root = resolve(new URL("..", import.meta.url).pathname);
const titles = JSON.parse(
  execFileSync("npx", ["-y", "tsx", "-e",
    'import {HOLIDAY_EMAILS as E} from "./content/holiday/emails.ts"; console.log(JSON.stringify(Object.fromEntries(Object.entries(E).map(([k,v])=>[k,[v.en.title,v.es.title]]))))'],
    { cwd: root, encoding: "utf8" })
);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const page = (en, es) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,400&display=block">
<style>html,body{margin:0;background:transparent}svg{display:block;width:${SIZE}px;height:${SIZE}px}</style></head><body>
<svg viewBox="-110 -110 220 220">
  <defs>
    <path id="t" d="M-85.7,-7.5 A86,86 0 0,1 74.5,-43"/>
    <path id="b" d="M-81.4,47 A94,94 0 0,0 93.6,8.2"/>
  </defs>
  <circle r="108" fill="none" stroke="#d8402b" stroke-opacity=".45" stroke-width="1.5"/>
  <circle r="100" fill="#fbfaf7" stroke="#e4ddd2"/>
  <path d="M-100,0 A100,100 0 0,0 100,0 A50,50 0 0,0 0,0 A50,50 0 0,1 -100,0Z" fill="#d8402b"/>
  <circle cx="-50" r="13" fill="#d8402b"/><circle cx="50" r="13" fill="#fbfaf7"/>
  <text data-fit="205" font-family="Fraunces,Georgia,serif" font-weight="600" font-size="16" fill="#0f3a2e"><textPath href="#t" startOffset="50%" text-anchor="middle">${esc(en)}</textPath></text>
  <text data-fit="225" font-family="Fraunces,Georgia,serif" font-style="italic" font-size="16" fill="#fbfaf7"><textPath href="#b" startOffset="50%" text-anchor="middle">${esc(es)}</textPath></text>
</svg>
<script>
document.fonts.ready.then(() => document.querySelectorAll("text[data-fit]").forEach((t) => {
  const m = document.createElementNS("http://www.w3.org/2000/svg", "text");
  for (const k of ["font-family", "font-size", "font-style", "font-weight"]) if (t.getAttribute(k)) m.setAttribute(k, t.getAttribute(k));
  m.textContent = t.textContent; t.ownerSVGElement.appendChild(m);
  const len = m.getComputedTextLength(), max = +t.dataset.fit; m.remove();
  if (len > max) t.setAttribute("font-size", (16 * max / len).toFixed(2));
}));
</script></body></html>`;

const dir = mkdtempSync(join(tmpdir(), "holiday-art-"));
for (const [kind, [en, es]] of Object.entries(titles)) {
  const file = join(dir, `${kind}.html`);
  writeFileSync(file, page(en, es));
  const out = join(root, "public/email/holiday", `${kind}.png`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--default-background-color=00000000", `--window-size=${SIZE},${SIZE}`, "--virtual-time-budget=8000",
    `--screenshot=${out}`, `file://${file}`], { stdio: "ignore" });
  console.log(out);
}
