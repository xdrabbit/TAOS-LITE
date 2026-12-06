// Nothing on the home screen may be wider than the phone.
//
//   node tests/live-fire/home-width-browser-check.mjs
//   SHOTS=/tmp/home-shots node tests/live-fire/home-width-browser-check.mjs
//
// Needs google-chrome on PATH. Starts its own Next dev server and its own
// throwaway probe page; /api/translate, /api/tts, /api/founder and Supabase
// are answered by the page itself, so it talks to no provider and costs
// nothing. It drives Chrome over CDP, so `npm test` never runs it.
//
// ── Why ────────────────────────────────────────────────────────────────────
// Tom, 2026-12-05, iPhone Pro, production 1f1d5e2: with a result on the card
// the whole home screen slid sideways — the header, the language pills and
// the card all cut off on the left — and he had to re-press buttons many
// times. Liz, on a Pro Max, saw it less. Measured here on that commit, in
// English with Auto-detect off (so Flip shows) for a founder (so Redo shows):
//
//   viewport   page laid out at   the card header's action row
//     375 px        486 px        Flip · Redo · Share · Play = 342 px,
//     393 px        487 px        starting 144 px in, beside the label
//     430 px        486 px
//   and in Spanish (Voltear · Rehacer · Compartir · Oír = 406 px): 545 px
//   at all three widths.
//
// One row of four pills beside an uppercase label, `justify-between` with no
// wrap. A pannable page turns a drifting touch into a pan and fires no click
// (tests/nav-tap-targets.test.ts tells that story for the header) — the same
// bug, one card lower. The fix is components/ResultActions.tsx.
//
// The measure is the DEVICE width, never window.innerWidth: with a mobile
// viewport Chrome widens the layout viewport to fit an overflowing page, so
// on the broken build innerWidth itself read 486.
//
// ── What it checks ─────────────────────────────────────────────────────────
// At 375, 393 and 430 CSS px (iPhone mini / Pro / Pro Max), in English and
// Spanish, with four voice engines (a founder with Google on):
//
//   1. the page cannot pan: scrollWidth <= innerWidth;
//   2. no element's box ends past the right edge or starts before the left;
//   3. Play is one button at least 56 px tall and most of the card wide;
//   4. More opens a sheet whose rows are at least 48 px tall and on screen,
//      holding Flip, Redo and Share; the Close row closes it;
//   5. no voice engine label is truncated.
//
// ── What it cannot say ─────────────────────────────────────────────────────
// Desktop Chrome with a phone-sized viewport. iOS Safari lays text out with
// its own font metrics; a row that fits by 2 px here is not proven there.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const APP_PORT = process.env.PORT ?? "3054";
const SHOTS = process.env.SHOTS ?? "";
const SHOT_TAG = process.env.SHOT_TAG ?? "after";
const WIDTHS = [375, 393, 430];
const ROOT = new URL("../../", import.meta.url);
const PROBE_DIR = new URL("app/home-width-probe/", ROOT);
const TYPES = [new URL(".next/types/app/home-width-probe/", ROOT)];
const APP = `http://localhost:${APP_PORT}/home-width-probe`;
const work = mkdtempSync(join(tmpdir(), "taos-home-width-"));

const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "FAIL  "}${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

mkdirSync(PROBE_DIR, { recursive: true });
writeFileSync(
  new URL("page.tsx", PROBE_DIR),
  `"use client";
import { useEffect, useState } from "react";
import { TranslatorShell } from "@/components/TranslatorShell";
import { supabase, type Profile } from "@/lib/supabase";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// A second of silence, so Play has something real to hold.
function wav(): Blob {
  const n = 8000;
  const b = new DataView(new ArrayBuffer(44 + n));
  const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); b.setUint32(4, 36 + n, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true);
  b.setUint16(32, 1, true); b.setUint16(34, 8, true); s(36, "data"); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return new Blob([b], { type: "audio/wav" });
}

if (typeof window !== "undefined") {
  const es = new URLSearchParams(window.location.search).get("lang") === "es";
  window.localStorage.setItem("taos.translate.languages", JSON.stringify(es ? ["es", "en"] : ["en", "es"]));
  // A signed-in founder, as far as the screen can tell.
  const session = { user: { id: "probe", email: "probe@example.com" }, access_token: "probe" };
  (supabase.auth as unknown as { getSession: unknown }).getSession = async () => ({ data: { session }, error: null });
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/api/founder")) return new Response(null, { status: 204 });
    if (url.includes("/api/translate")) {
      return json({
        original: es ? "¿Dónde está la estación de tren más cercana?" : "Where is the nearest train station?",
        translation: es ? "Where is the nearest train station?" : "¿Dónde está la estación de tren más cercana?",
        sourceLanguage: es ? "es" : "en",
        targetLanguage: es ? "en" : "es",
        reviewId: "probe-review"
      });
    }
    if (url.includes("/api/tts")) return new Response(wav(), { status: 200, headers: { "Content-Type": "audio/wav" } });
    if (url.includes("/api/review/redo")) return json({ error: "probe" }, 500);
    if (url.includes("supabase.co")) return json([], 200);
    return real(input, init);
  };
}

const profile = { id: "probe", email: "probe@example.com", plan: "comp", subscription_status: "comp", tier: null } as unknown as Profile;

export default function HomeWidthProbe() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return null;
  return <TranslatorShell email="probe@example.com" profile={profile} onSignOut={() => {}} googleTtsEnabled />;
}
`
);

const cleanup = () => {
  for (const dir of [PROBE_DIR, ...TYPES]) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* already gone */
    }
  }
  rmSync(work, { recursive: true, force: true });
};

const dev = spawn("node", ["node_modules/next/dist/bin/next", "dev", "--port", APP_PORT], {
  cwd: ROOT.pathname,
  stdio: "ignore",
  detached: true
});
let chrome = null;
const shutdown = () => {
  chrome?.kill("SIGKILL");
  try {
    process.kill(-dev.pid, "SIGKILL");
  } catch {
    dev.kill("SIGKILL");
  }
  cleanup();
};
process.on("exit", shutdown);

async function serverReady() {
  let last = "no response";
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(APP);
      if (res.ok) return;
      last = `HTTP ${res.status}`;
    } catch (e) {
      last = String(e);
    }
    await sleep(1000);
  }
  throw new Error(`Nothing served ${APP} after 120s — ${last}`);
}

await serverReady();
const CDP_PORT = 9400 + Math.floor(Math.random() * 400);
chrome = spawn(
  "google-chrome",
  [
    "--headless=new",
    "--no-first-run",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    `--user-data-dir=${join(work, "profile")}`,
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
    `--remote-debugging-port=${CDP_PORT}`,
    "about:blank"
  ],
  { stdio: "ignore" }
);

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
      const page = targets.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error("Chrome never opened its debugging port");
}

const ws = new WebSocket(await connect());
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expression, what, ms = 20000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await evaluate(expression)) return;
    await sleep(150);
  }
  throw new Error(`timed out waiting for ${what}`);
}
async function shot(name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
}

// Every element whose box leaves the viewport sideways. Fixed overlays that
// are closed render nothing, so anything found here is on the page.
const offenders = (w) => `(() => {
  const w = ${w};
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > w + 0.5 || r.left < -0.5) {
      out.push((el.tagName.toLowerCase() + " " + (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30) + " [" + Math.round(r.left) + ".." + Math.round(r.right) + "]"));
    }
  }
  return out;
})()`;

await send("Page.enable");
await send("Runtime.enable");

for (const lang of ["en", "es"]) {
  for (const width of WIDTHS) {
    const tag = `${lang} ${width}px`;
    await send("Emulation.setDeviceMetricsOverride", { width, height: 852, deviceScaleFactor: 2, mobile: true });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await send("Page.navigate", { url: `${APP}?lang=${lang}` });
    await waitFor(`!!document.querySelector("button.h-20")`, "the record button");
    // Auto-detect off, so Flip is offered — the widest the old row ever got.
    await evaluate(`(() => { const box = document.querySelectorAll('input[type=checkbox]')[0]; if (box.checked) box.click(); })()`);
    // The four engines need the founder answer; wait for the fourth pill.
    await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Google")`, "the Google engine pill");
    await evaluate(`document.querySelector("button.h-20").click()`);
    await sleep(1600);
    await evaluate(`document.querySelector("button.h-20").click()`);
    await waitFor(`document.body.innerText.includes("train")`, "the translation on the card");
    await sleep(700);

    // Against the DEVICE width, never window.innerWidth: with a mobile
    // viewport Chrome widens the layout viewport to fit an overflowing page,
    // so innerWidth reports the overflow as if it were the phone.
    const page = await evaluate(`({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth })`);
    check(`${tag}: the page cannot pan sideways`, page.scroll <= width && page.inner <= width, `scrollWidth ${page.scroll}, innerWidth ${page.inner}`);
    const off = await evaluate(offenders(width));
    check(`${tag}: nothing is wider than the phone`, off.length === 0, off.slice(0, 4).join(" | "));
    await evaluate(`document.querySelector("[data-result-card]")?.scrollIntoView({ block: "start" })`);
    await sleep(150);
    await shot(`${SHOT_TAG}-${lang}-${width}`);

    const play = await evaluate(`(() => {
      const b = document.querySelector("[data-play-button]");
      const card = document.querySelector("[data-result-card]");
      if (!b || !card) return null;
      const r = b.getBoundingClientRect();
      return { h: r.height, w: r.width, card: card.getBoundingClientRect().width };
    })()`);
    check(`${tag}: Play is one big button`, !!play && play.h >= 56 && play.w >= play.card * 0.6, play ? `${Math.round(play.w)}x${Math.round(play.h)} in a ${Math.round(play.card)} card` : "no [data-play-button]");

    const hasMore = await evaluate(`!!document.querySelector("[data-more-button]")`);
    check(`${tag}: a More button is on the card`, hasMore);
    if (hasMore) {
      await evaluate(`document.querySelector("[data-more-button]").click()`);
      await waitFor(`!!document.querySelector("[data-more-menu]")`, "the More sheet");
      await sleep(250);
      const rows = await evaluate(`[...document.querySelectorAll("[data-more-menu] [data-more-row]")].map((b) => { const r = b.getBoundingClientRect(); return { name: b.getAttribute("data-more-row"), h: r.height, left: r.left, right: r.right, bottom: r.bottom, vh: window.innerHeight, vw: ${width} }; })`);
      check(`${tag}: the sheet holds Flip, Redo, Share and Close`, ["flip", "redo", "share", "close"].every((n) => rows.some((r) => r.name === n)), rows.map((r) => r.name).join(","));
      check(`${tag}: every row is at least 48 px tall and on screen`, rows.length > 0 && rows.every((r) => r.h >= 48 && r.left >= 0 && r.right <= r.vw && r.bottom <= r.vh), rows.map((r) => `${r.name} ${Math.round(r.h)}`).join(", "));
      const sheetPage = await evaluate(`({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth })`);
      check(`${tag}: the open sheet does not widen the page`, sheetPage.scroll <= width && sheetPage.inner <= width, `scrollWidth ${sheetPage.scroll}`);
      await shot(`${SHOT_TAG}-${lang}-${width}-menu`);
      await evaluate(`document.querySelector('[data-more-row="close"]').click()`);
      await sleep(150);
      check(`${tag}: Close closes it`, await evaluate(`!document.querySelector("[data-more-menu]")`));
    }

    const engines = await evaluate(`[...document.querySelectorAll("[data-engine-pill]")].map((b) => ({ name: b.textContent.trim(), clipped: b.scrollWidth > b.clientWidth + 0.5, h: b.getBoundingClientRect().height }))`);
    check(`${tag}: four voice engine labels, none truncated`, engines.length === 4 && engines.every((e) => !e.clipped), engines.map((e) => `${e.name}${e.clipped ? " (clipped)" : ""}`).join(", ") || "no [data-engine-pill]");
    await evaluate(`window.scrollTo(0, document.documentElement.scrollHeight)`);
    await sleep(150);
    await shot(`${SHOT_TAG}-${lang}-${width}-controls`);
  }
}

ws.close();
console.log(failures.length === 0 ? "\nall checks passed" : `\n${failures.length} check(s) failed`);
process.exit(failures.length === 0 ? 0 : 1);
