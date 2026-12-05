// History → Reload, walked in a real browser at phone widths.
//
//   node tests/live-fire/history-reload-browser-check.mjs
//   SHOTS=/tmp/reload-shots node tests/live-fire/history-reload-browser-check.mjs
//
// Needs google-chrome on PATH. Starts its own Next dev server and its own
// throwaway probe page; Supabase, /api/text-translate, /api/tts and
// /api/founder are answered by the page itself, so it talks to no provider,
// reads no real history and costs nothing. `npm test` never runs it.
//
// ── Why, next to tests/history-reload.test.ts ──────────────────────────────
// That file mounts the same screen in jsdom, which has no layout and no
// PostgREST. This one answers what only a browser can:
//
//   1. the Reload button in the History list is at least 48 px tall, on
//      screen, and the list does not make the page pan — at 375, 393 and
//      430 CSS px;
//   2. tapping it closes History and leaves the turn on the home card, with
//      its "From history" line, and the page still exactly as wide as the
//      phone (the reloaded line here is a long one);
//   3. the row is asked for AGAIN, by id, through supabase-js — the request
//      PostgREST would apply row-level security to — and nothing is written;
//   4. More → Flip on the reloaded turn sends the stored words the other way
//      through /api/text-translate and writes one new history row.
//
// ── What it cannot say ─────────────────────────────────────────────────────
// Desktop Chrome, not iOS Safari. And the database is this page: that RLS
// really returns only the signed-in person's rows is the table's policy,
// which no test in this repo can see.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const APP_PORT = process.env.PORT ?? "3055";
const SHOTS = process.env.SHOTS ?? "";
const SHOT_TAG = process.env.SHOT_TAG ?? "after";
const WIDTHS = [375, 393, 430];
const ROOT = new URL("../../", import.meta.url);
const PROBE_DIR = new URL("app/history-reload-probe/", ROOT);
const TYPES = [new URL(".next/types/app/history-reload-probe/", ROOT)];
const APP = `http://localhost:${APP_PORT}/history-reload-probe`;
const work = mkdtempSync(join(tmpdir(), "taos-history-reload-"));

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

const LONG = "Mañana por la mañana tenemos que salir muy temprano porque el tren a Sarajevo sale a las seis y cuarto, y todavía hay que comprar los boletos en la ventanilla.";
const ROWS = [
  { id: "11111111-1111-4111-8111-111111111111", created_at: "2026-12-01T18:30:00.000Z", source_lang: "es", target_lang: "en", tone: "detailed", original_text: LONG, translation_text: "Tomorrow morning we have to leave very early because the train to Sarajevo leaves at a quarter past six, and we still have to buy the tickets at the window.", engine: "elevenlabs", session_id: null },
  { id: "22222222-2222-4222-8222-222222222222", created_at: "2026-11-30T09:05:00.000Z", source_lang: "en", target_lang: "es", tone: "detailed", original_text: "Good morning", translation_text: "Buenos días", engine: "openai", session_id: null }
];

// What the page asked Supabase and the app's routes for, for the rig to read.
const log: Array<{ method: string; url: string; body: string }> = [];
if (typeof window !== "undefined") {
  (window as unknown as { __probeLog: typeof log }).__probeLog = log;
  window.localStorage.setItem("taos.translate.languages", JSON.stringify(["en", "es"]));
  const session = { user: { id: "probe", email: "probe@example.com" }, access_token: "probe" };
  (supabase.auth as unknown as { getSession: unknown }).getSession = async () => ({ data: { session }, error: null });
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.includes("supabase.co") || url.includes("/api/")) {
      log.push({ method, url, body: typeof init?.body === "string" ? init.body : "" });
    }
    // Not a founder: no kept recording, so Flip works from the stored text.
    if (url.includes("/api/founder")) return new Response(null, { status: 403 });
    if (url.includes("/api/text-translate")) return json({ translation: "FLIPPED: the same words, read the other way." });
    if (url.includes("/api/tts")) return json({ error: "probe" }, 401);
    if (url.includes("/rest/v1/taos_lite_translations")) {
      if (method !== "GET") return json(null, 201);
      const id = /[?&]id=eq\\.([0-9a-f-]+)/.exec(url)?.[1];
      return json(id ? ROWS.filter((r) => r.id === id) : ROWS);
    }
    if (url.includes("supabase.co")) return json([], 200);
    return real(input, init);
  };
}

const profile = { id: "probe", email: "probe@example.com", plan: "comp", subscription_status: "comp", tier: null } as unknown as Profile;

export default function HistoryReloadProbe() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return null;
  return <TranslatorShell email="probe@example.com" profile={profile} onSignOut={() => {}} />;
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

const LOG = `window.__probeLog`;
const count = (method, part) =>
  evaluate(`${LOG}.filter((c) => c.method === ${JSON.stringify(method)} && c.url.includes(${JSON.stringify(part)})).length`);

for (const width of WIDTHS) {
  const tag = `${width}px`;
  await send("Emulation.setDeviceMetricsOverride", { width, height: 852, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url: APP });
  await waitFor(`!!document.querySelector("button.h-20")`, "the record button");

  // Avatar → History.
  await evaluate(`document.querySelector('button[aria-label="Account"]').click()`);
  await waitFor(`!!document.querySelector('[role="menuitem"][aria-label="History"]')`, "the account menu");
  await evaluate(`document.querySelector('[role="menuitem"][aria-label="History"]').click()`);
  await waitFor(`document.querySelectorAll("[data-history-reload]").length === 2`, "two History rows with Reload");
  await sleep(200);

  const buttons = await evaluate(`[...document.querySelectorAll("[data-history-reload]")].map((b) => { const r = b.getBoundingClientRect(); return { h: r.height, w: r.width, left: r.left, right: r.right, text: b.textContent.trim() }; })`);
  check(`${tag}: every row has a Reload button at least 48 px tall`, buttons.every((b) => b.h >= 48 && /Reload/.test(b.text)), buttons.map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`).join(", "));
  check(`${tag}: the Reload buttons are on screen`, buttons.every((b) => b.left >= 0 && b.right <= width));
  let page = await evaluate(`({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth })`);
  check(`${tag}: the History list does not widen the page`, page.scroll <= width && page.inner <= width, `scrollWidth ${page.scroll}`);
  check(`${tag}: nothing in the list is wider than the phone`, (await evaluate(offenders(width))).length === 0);
  await shot(`history-${width}`);

  const writesBefore = (await count("POST", "/rest/v1/")) + (await count("PATCH", "/rest/v1/")) + (await count("DELETE", "/rest/v1/"));
  await evaluate(`document.querySelector("[data-history-reload]").click()`);
  await waitFor(`!!document.querySelector("[data-reloaded-badge]")`, "the reloaded turn on the card");
  await sleep(300);

  check(`${tag}: History closed itself`, await evaluate(`document.querySelectorAll("[data-history-reload]").length === 0`));
  const cardText = await evaluate(`document.querySelector("[data-result-card]").innerText`);
  check(`${tag}: the card holds the translation, the heard line and the direction`, /train to Sarajevo/.test(cardText) && /tren a Sarajevo/.test(cardText) && /TRANSLATION · ENGLISH/i.test(cardText), cardText.slice(0, 60).replace(/\n/g, " "));
  check(`${tag}: it says it came from history, with its date`, /From history · .*\d/.test(await evaluate(`document.querySelector("[data-reloaded-badge]").innerText`)));
  check(`${tag}: the row was read again by id`, (await count("GET", "id=eq.11111111-1111-4111-8111-111111111111")) === 1);
  const writesAfter = (await count("POST", "/rest/v1/")) + (await count("PATCH", "/rest/v1/")) + (await count("DELETE", "/rest/v1/"));
  check(`${tag}: reloading wrote nothing and translated nothing`, writesAfter === writesBefore && (await count("POST", "/api/text-translate")) === 0 && (await count("POST", "/api/translate")) === 0 && (await count("POST", "/api/tts")) === 0, `writes ${writesBefore} -> ${writesAfter}`);
  page = await evaluate(`({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth })`);
  check(`${tag}: the reloaded card does not widen the page`, page.scroll <= width && page.inner <= width, `scrollWidth ${page.scroll}`);
  const off = await evaluate(offenders(width));
  check(`${tag}: nothing on home is wider than the phone`, off.length === 0, off.slice(0, 3).join(" | "));
  await evaluate(`document.querySelector("[data-result-card]").scrollIntoView({ block: "start" })`);
  await sleep(150);
  await shot(`reloaded-${width}`);

  // More → Flip: offered although auto-detect is on, and it runs from the text.
  await evaluate(`document.querySelector("[data-more-button]").click()`);
  await waitFor(`!!document.querySelector('[data-more-row="flip"]')`, "Flip in the More sheet");
  const rows = await evaluate(`[...document.querySelectorAll("[data-more-row]")].map((b) => b.getAttribute("data-more-row"))`);
  check(`${tag}: More offers Flip, Redo and Share on a reloaded turn`, ["flip", "redo", "share", "close"].every((n) => rows.includes(n)), rows.join(","));
  await evaluate(`document.querySelector('[data-more-row="flip"]').click()`);
  await waitFor(`document.querySelector("[data-result-card]").innerText.includes("FLIPPED")`, "the flipped translation");
  const sent = await evaluate(`${LOG}.filter((c) => c.url.includes("/api/text-translate")).map((c) => c.body)`);
  const flip = sent.length === 1 ? JSON.parse(sent[0]) : null;
  check(`${tag}: Flip sent the stored words the other way`, !!flip && flip.sourceLanguage === "en" && flip.targetLanguage === "es" && /tren a Sarajevo/.test(flip.text), sent[0]?.slice(0, 80));
  await sleep(300);
  const saved = await evaluate(`${LOG}.filter((c) => c.method === "POST" && c.url.includes("/rest/v1/taos_lite_translations")).map((c) => c.body)`);
  check(`${tag}: the Flip — and only the Flip — wrote one history row`, saved.length === 1 && /FLIPPED/.test(saved[0]) && /"source_lang":"en"/.test(saved[0]), `${saved.length} insert(s)`);
}

ws.close();
console.log(failures.length === 0 ? "\nall checks passed" : `\n${failures.length} check(s) failed`);
process.exit(failures.length === 0 ? 0 : 1);
