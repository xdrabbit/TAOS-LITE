// @vitest-environment jsdom
//
// History → Reload · Recargar (Tom, 2026-12-05).
//
// "Go into History, pick any conversation, and reload it into the main
// screen" — to hear it again, flip it into the other voice, or redo it when
// it was translated wrong.
//
// This mounts the real home screen with a History list, taps Reload, and
// pins what Tom asked for:
//
//   1. the card is populated as if the turn had just happened: translation,
//      HEARD, the direction, the pair — and the turn says it is from history;
//   2. reloading BY ITSELF does nothing else: no translate, no speech, no
//      saved row, nothing off the free meter;
//   3. whose row it is, is the database's answer: the id is read again
//      through the signed-in session (row-level security), and a row that
//      does not come back is not loaded;
//   4. Play, Flip, Redo and Share work on it through the handlers home
//      already has — the kept recording when the review store has one, the
//      stored text otherwise;
//   5. a long turn reloads and plays like a long turn.
//
// The route that finds a kept recording, and the two pure helpers, are in
// tests/history-reload-kept.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PAIR_STORAGE_KEY, pairForReload } from "@/lib/translate/pair";
import type { LanguageCode } from "@/lib/languages/catalog";
import { copyFor, fill } from "@/lib/chrome/copy";
import type { HistoryRow, NewTranslation } from "@/lib/supabase";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const MINE = "11111111-1111-4111-8111-111111111111";
const ITALIAN = "22222222-2222-4222-8222-222222222222";
const LONG = "33333333-3333-4333-8333-333333333333";
const SOMEONE_ELSES = "99999999-9999-4999-8999-999999999999";

function row(id: string, over: Partial<HistoryRow> = {}): HistoryRow {
  return {
    id,
    created_at: "2026-12-01T18:30:00.000Z",
    source_lang: "es",
    target_lang: "en",
    tone: "detailed",
    original_text: "¿Dónde está la estación?",
    translation_text: "Where is the station?",
    engine: "elevenlabs",
    session_id: null,
    ...over
  };
}

const LONG_TEXT = Array.from({ length: 400 }, (_, i) => `This is sentence number ${i} of a long turn.`).join(" ");

const db = vi.hoisted(() => ({
  /** What the LIST shows — it may hold a row the database will not give back. */
  listed: [] as unknown[],
  /** What row-level security lets this session read, by id. */
  readable: new Map<string, unknown>(),
  reads: [] as string[],
  saved: [] as unknown[],
  usageReads: 0,
  subscriber: false,
  founder: false,
  speech: [] as Array<Record<string, unknown>>
}));

vi.mock("@/lib/supabase", () => ({
  getMonthlyUsage: async () => {
    db.usageReads += 1;
    return { translations: 0, tutorSeconds: 0 };
  },
  getTier: () => (db.subscriber ? "premium" : "free"),
  isSubscriber: () => db.subscriber,
  saveTranslation: async (input: unknown) => {
    db.saved.push(input);
  },
  // The free meter as the screen computes it: 25 less what it has counted.
  translationsLeft: (_p: unknown, u: { translations: number } | null) =>
    db.subscriber ? Infinity : 25 - (u?.translations ?? 0),
  listHistory: async () => db.listed,
  getHistoryItem: async (id: string) => {
    db.reads.push(id);
    return db.readable.get(id) ?? null;
  },
  deleteHistoryItem: async () => {},
  clearHistory: async () => {},
  startCheckout: async () => {},
  startPackCheckout: async () => {}
}));

vi.mock("@/lib/founderClient", () => ({ useFounder: () => db.founder, askFounder: async () => db.founder }));

vi.mock("@/lib/authClient", () => ({
  jsonAuthHeaders: async () => ({ "Content-Type": "application/json", Authorization: "Bearer me" }),
  authHeaders: async () => ({ Authorization: "Bearer me" })
}));

vi.mock("@/lib/tts/speech", () => ({
  requestSpeech: async (req: Record<string, unknown>) => {
    db.speech.push(req);
    return new Blob(["mp3"], { type: "audio/mpeg" });
  },
  isTextOnlyLanguage: () => false,
  TEXT_ONLY_TITLE: "Text only"
}));

vi.mock("@/lib/tts/shareAudio", () => ({
  SHARE_COVER_ART: false,
  SHARE_TEXT_WITH_FILE: false,
  brandSharedAudio: async (blob: Blob) => new File([blob], "taos.mp3", { type: "audio/mpeg" }),
  loadShareCoverArt: async () => null,
  logShareTap: () => {},
  shareAudioFile: async (file: File) => {
    shared.push(file);
    return "shared";
  },
  shareFileName: () => "taos.mp3",
  shareText: (line: string) => line
}));
const shared: File[] = [];

vi.mock("@/lib/wakeLock", () => ({ keepWake: () => () => {} }));

interface Call {
  url: string;
  json: Record<string, unknown> | null;
  form: Record<string, string | { bytes: number; type: string }> | null;
}
let calls: Call[] = [];
/** What POST /api/review/kept answers; null = no kept recording. */
let kept: { reviewId: string; audioUrl: string | null; mime: string; recMs: number } | null = null;

const called = (part: string) => calls.filter((c) => c.url.includes(part));
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  db.listed = [row(MINE), row(ITALIAN, { source_lang: "en", target_lang: "it", original_text: "Good morning", translation_text: "Buongiorno" }), row(LONG, { source_lang: "en", target_lang: "es", original_text: LONG_TEXT, translation_text: LONG_TEXT }), row(SOMEONE_ELSES, { translation_text: "Not yours to read" })];
  // Everything in the list is readable EXCEPT the row that is not this user's.
  db.readable = new Map((db.listed as HistoryRow[]).filter((r) => r.id !== SOMEONE_ELSES).map((r) => [r.id, r]));
  db.reads = [];
  db.saved = [];
  db.usageReads = 0;
  db.subscriber = false;
  db.founder = false;
  db.speech = [];
  shared.length = 0;
  calls = [];
  kept = null;
  window.localStorage.clear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  URL.createObjectURL = () => "blob:probe";
  URL.revokeObjectURL = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = String(input);
      const call: Call = { url, json: null, form: null };
      if (init?.body instanceof FormData) {
        call.form = {};
        init.body.forEach((v, k) => {
          call.form![k] = typeof v === "string" ? v : { bytes: v.size, type: v.type };
        });
      } else if (typeof init?.body === "string") {
        call.json = JSON.parse(init.body) as Record<string, unknown>;
      }
      calls.push(call);
      if (url.includes("/api/review/kept")) return json({ kept });
      if (url.includes("https://storage.example/clip")) {
        // Not `new Response(blob)`: a jsdom Blob inside a Node Response is
        // "[object Blob]" on Node 24 and throws on Node 22, which is CI.
        const clip = new Blob(["kept-clip-bytes"], { type: "audio/webm" });
        return { ok: true, status: 200, blob: async () => clip } as unknown as Response;
      }
      if (url.includes("/api/review/redo")) {
        return json({ turn: { redo: { original_text: "re-heard", translation_text: "re-translated", model: "whisper-1" } } });
      }
      if (url.includes("/api/text-translate")) {
        return json({ translation: `text:${call.json?.sourceLanguage}>${call.json?.targetLanguage}` });
      }
      if (url.includes("/api/translate")) {
        return json({
          original: "heard again",
          translation: `audio:${call.form?.sourceLanguage}>${call.form?.targetLanguage}`,
          sourceLanguage: call.form?.sourceLanguage,
          targetLanguage: call.form?.targetLanguage
        });
      }
      return json({}, 404);
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

const en = copyFor("en");

async function mountHome(pair: [LanguageCode, LanguageCode] = ["en", "es"]) {
  window.localStorage.setItem(PAIR_STORAGE_KEY, JSON.stringify(pair));
  const { TranslatorShell } = await import("@/components/TranslatorShell");
  const { DevicePairProvider } = await import("@/lib/translate/useLanguagePair");
  render(
    createElement(
      DevicePairProvider,
      { pair },
      createElement(TranslatorShell, { email: "owner@example.com", profile: null, onSignOut: () => {} })
    )
  );
  await act(async () => {});
}

async function openHistory() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: en.navAccount }));
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("menuitem", { name: en.navHistory }));
  });
  await act(async () => {});
}

const reloadButtons = () => Array.from(document.querySelectorAll<HTMLButtonElement>("[data-history-reload]"));

/** Tap Reload on the list row showing `text`. */
async function reload(text: string) {
  const item = screen.getByText(text).closest("li")!;
  await act(async () => {
    fireEvent.click(item.querySelector("[data-history-reload]")!);
  });
  await act(async () => {});
}

async function openMore() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: en.moreAria }));
  });
}
const moreRow = (name: string) => document.querySelector<HTMLButtonElement>(`[data-more-row="${name}"]`);
const card = () => document.querySelector("[data-result-card]")!;
const historyIsOpen = () => screen.queryByText("History · Historial") !== null;

describe("the History list", () => {
  it("offers Reload on every row, as a big button", async () => {
    await mountHome();
    await openHistory();
    const buttons = reloadButtons();
    expect(buttons).toHaveLength(4);
    for (const b of buttons) {
      expect(b.textContent).toContain("Reload · Recargar");
      expect(b.className).toContain("min-h-[48px]");
      expect(b.className).toContain("flex-1");
    }
  });

  it("has no Reload where nobody handles it", async () => {
    const { HistoryDrawer } = await import("@/components/HistoryDrawer");
    render(createElement(HistoryDrawer, { open: true, onClose: () => {} }));
    await act(async () => {});
    expect(screen.getByText("Where is the station?")).toBeTruthy();
    expect(reloadButtons()).toHaveLength(0);
  });
});

describe("reloading a turn", () => {
  it("puts it on the home card as if it had just happened, and closes History", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");

    expect(historyIsOpen()).toBe(false);
    const text = card().textContent ?? "";
    expect(text).toContain("Where is the station?");
    expect(text).toContain(`${en.heard}:`);
    expect(text).toContain("¿Dónde está la estación?");
    // es → en: the header names the listener's language.
    expect(text).toContain(`${en.translationLabel} · English`);
    // …and the speaker card shows who said it.
    expect(screen.getByText("Español")).toBeTruthy();
    // It says where it came from, and when.
    const badge = document.querySelector("[data-reloaded-badge]");
    expect(badge?.textContent).toContain(fill(en.reloadedFrom, { when: "" }).trim());
    expect(badge?.textContent).toMatch(/\d/);
    // Play and More are there to act on it.
    expect(screen.getByRole("button", { name: en.playAria })).toBeTruthy();
    expect(screen.getByRole("button", { name: en.moreAria })).toBeTruthy();
  });

  it("does nothing else by itself: no translation, no speech, no row, nothing off the meter", async () => {
    await mountHome();
    const before = screen.getByText(fill(en.trialLeft, { count: 25 }));
    expect(before).toBeTruthy();
    const usageReads = db.usageReads;
    await openHistory();
    await reload("Where is the station?");

    expect(db.saved).toHaveLength(0);
    expect(db.speech).toHaveLength(0);
    expect(called("/api/translate")).toHaveLength(0);
    expect(called("/api/text-translate")).toHaveLength(0);
    expect(called("/api/tts")).toHaveLength(0);
    // Not a founder: nobody is even asked about a kept recording.
    expect(called("/api/review/kept")).toHaveLength(0);
    // The free banner still reads 25, and the count was not re-read either.
    expect(screen.getByText(fill(en.trialLeft, { count: 25 }))).toBeTruthy();
    expect(db.usageReads).toBe(usageReads);
  });

  it("moves the pills to the turn's own two languages", async () => {
    await mountHome(["en", "es"]);
    await openHistory();
    await reload("Buongiorno");
    expect(card().textContent).toContain(`${en.translationLabel} · Italiano`);
    expect(JSON.parse(window.localStorage.getItem(PAIR_STORAGE_KEY) ?? "[]")).toEqual(["en", "it"]);
    // The turn survived the pair change that normally clears the card.
    expect(card().textContent).toContain("Buongiorno");
    expect(card().textContent).toContain("Good morning");
  });

  it("stops being a reloaded turn when the direction is swapped away", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await act(async () => {
      fireEvent.click(screen.getByLabelText(en.autoDetectLanguage));
    });
    await act(async () => {
      fireEvent.click(screen.getByText(en.swap).closest("button")!);
    });
    expect(document.querySelector("[data-reloaded-badge]")).toBeNull();
    expect(card().textContent).not.toContain("Where is the station?");
  });
});

describe("whose row it is", () => {
  it("reads the row again by id, through the session, before loading it", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    expect(db.reads).toEqual([MINE]);
  });

  it("does not load a row the database will not give this session", async () => {
    await mountHome();
    await openHistory();
    // On the list (say a stale or tampered one), but row-level security
    // returns nothing for it.
    await reload("Not yours to read");

    expect(db.reads).toEqual([SOMEONE_ELSES]);
    expect(historyIsOpen()).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain(en.reloadGone);
    expect(card().textContent).not.toContain("Not yours to read");
    expect(document.querySelector("[data-reloaded-badge]")).toBeNull();
    expect(db.saved).toHaveLength(0);
  });

  it("getHistoryItem asks for one id with the browser's own session and nothing else", () => {
    const src = readFileSync(join(process.cwd(), "lib/supabase.ts"), "utf8");
    const fn = src.slice(src.indexOf("export async function getHistoryItem"), src.indexOf("export async function deleteHistoryItem"));
    // The anon-key client carrying the user's session: RLS is the filter.
    expect(fn).toMatch(/await supabase\.from\(TABLE\)\.select\("\*"\)\.eq\("id", id\)\.maybeSingle\(\)/);
    expect(fn).not.toMatch(/supabaseAdmin|service/i);
    expect(src).not.toContain("supabaseAdmin");
  });
});

describe("Play and Share on a reloaded turn", () => {
  it("Play speaks the stored translation, in the turn's own direction", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: en.playAria }));
    });
    await act(async () => {});
    expect(db.speech).toHaveLength(1);
    expect(db.speech[0]).toMatchObject({ text: "Where is the station?", sourceLanguage: "es", targetLanguage: "en" });
    expect(db.saved).toHaveLength(0);
  });

  it("Share hands over the same audio through the same share path", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("share")!);
    });
    await waitFor(() => expect(shared).toHaveLength(1));
    expect(db.speech[0]).toMatchObject({ text: "Where is the station?", sourceLanguage: "es", targetLanguage: "en" });
    expect(db.saved).toHaveLength(0);
  });

  it("a long turn reloads whole and is spoken in pieces, like a long turn", async () => {
    await mountHome();
    await openHistory();
    await act(async () => {
      fireEvent.click(reloadButtons()[2]);
    });
    await act(async () => {});
    expect(card().textContent).toContain("sentence number 399");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: en.playAria }));
    });
    await waitFor(() => expect(db.speech.length).toBeGreaterThan(1));
    expect(db.speech.map((r) => r.text).join(" ")).toContain("sentence number 399");
    expect(db.saved).toHaveLength(0);
  });
});

describe("Flip and Redo with no kept recording: the stored text", () => {
  it("offers Flip even under auto-detect — a reloaded turn has a known direction", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    // Auto-detect is on by default, which hides Flip for a spoken turn.
    expect((screen.getByLabelText(en.autoDetectLanguage) as HTMLInputElement).checked).toBe(true);
    await openMore();
    expect(moreRow("flip")).not.toBeNull();
    expect(moreRow("redo")).not.toBeNull();
    expect(moreRow("share")).not.toBeNull();
  });

  it("Flip sends the stored words the other way through /api/text-translate, and saves it as a new turn", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("flip")!);
    });
    await waitFor(() => expect(card().textContent).toContain("text:en>es"));

    const sent = called("/api/text-translate");
    expect(sent).toHaveLength(1);
    expect(sent[0].json).toEqual({ text: "¿Dónde está la estación?", sourceLanguage: "en", targetLanguage: "es" });
    // No audio existed, so the audio route was never asked.
    expect(called("/api/translate")).toHaveLength(0);
    // A Flip is a new turn, as it is for a spoken one: one row, one on the meter.
    expect(db.saved).toHaveLength(1);
    expect(db.saved[0] as NewTranslation).toMatchObject({
      source_lang: "en",
      target_lang: "es",
      original_text: "¿Dónde está la estación?",
      translation_text: "text:en>es",
      tone: "detailed"
    });
    expect(screen.getByText(fill(en.trialLeft, { count: 24 }))).toBeTruthy();
    // The card now reads the other way.
    expect(card().textContent).toContain(`${en.translationLabel} · Español`);
  });

  it("Redo translates the stored words again, shows both, and saves nothing", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("redo")!);
    });
    await waitFor(() => expect(document.querySelector("[data-redo-result]")).not.toBeNull());

    const sent = called("/api/text-translate");
    expect(sent).toHaveLength(1);
    expect(sent[0].json).toEqual({ text: "¿Dónde está la estación?", sourceLanguage: "es", targetLanguage: "en" });
    expect(called("/api/review/redo")).toHaveLength(0);
    const second = document.querySelector("[data-redo-result]")!.textContent ?? "";
    expect(second).toContain("text:es>en");
    expect(second).toContain(en.reloadFromText);
    // The first answer is still above it, untouched.
    expect(card().textContent).toContain("Where is the station?");
    expect(db.saved).toHaveLength(0);
    expect(screen.getByText(fill(en.trialLeft, { count: 25 }))).toBeTruthy();
  });

  it("a failed Flip leaves the reloaded turn on the card", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    (fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async () => json({ error: "nope" }, 502));
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("flip")!);
    });
    await waitFor(() => expect(screen.getByText("nope")).toBeTruthy());
    expect(card().textContent).toContain("Where is the station?");
    expect(db.saved).toHaveLength(0);
  });
});

describe("Flip and Redo with a kept recording (a founder, within the review window)", () => {
  beforeEach(() => {
    db.founder = true;
    db.subscriber = true;
    kept = { reviewId: "44444444-4444-4444-8444-444444444444", audioUrl: "https://storage.example/clip?token=x", mime: "audio/webm", recMs: 4200 };
  });

  it("asks once which recording belongs to the row, by the row's id", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await waitFor(() => expect(called("storage.example/clip")).toHaveLength(1));
    const asked = called("/api/review/kept");
    expect(asked).toHaveLength(1);
    expect(asked[0].json).toEqual({ id: MINE });
  });

  it("Redo is the existing redo: POST /api/review/redo with the kept turn's id", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await waitFor(() => expect(called("storage.example/clip")).toHaveLength(1));
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("redo")!);
    });
    await waitFor(() => expect(document.querySelector("[data-redo-result]")).not.toBeNull());
    expect(called("/api/review/redo")[0].json).toEqual({ id: kept!.reviewId });
    expect(called("/api/text-translate")).toHaveLength(0);
    expect(document.querySelector("[data-redo-result]")!.textContent).toContain("re-translated");
    expect(db.saved).toHaveLength(0);
  });

  it("Flip is the existing flip: the kept audio through /api/translate, the other way", async () => {
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await waitFor(() => expect(called("storage.example/clip")).toHaveLength(1));
    await act(async () => {});
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("flip")!);
    });
    await waitFor(() => expect(card().textContent).toContain("audio:en>es"));

    const sent = called("/api/translate");
    expect(sent).toHaveLength(1);
    expect(sent[0].form).toMatchObject({ sourceLanguage: "en", targetLanguage: "es", tone: "detailed", rec_ms: "4200" });
    expect((sent[0].form!.audio as { bytes: number }).bytes).toBe("kept-clip-bytes".length);
    expect(called("/api/text-translate")).toHaveLength(0);
    // translateBlob saves the flipped turn, as it does for any Flip.
    expect(db.saved).toHaveLength(1);
    expect(db.saved[0] as NewTranslation).toMatchObject({ source_lang: "en", target_lang: "es", translation_text: "audio:en>es" });
  });

  it("a kept clip too long to send is Redo-only: Flip falls back to the stored text", async () => {
    kept = { ...kept!, audioUrl: null, recMs: 540000 };
    await mountHome();
    await openHistory();
    await reload("Where is the station?");
    await waitFor(() => expect(called("/api/review/kept")).toHaveLength(1));
    await act(async () => {});
    await openMore();
    await act(async () => {
      fireEvent.click(moreRow("flip")!);
    });
    await waitFor(() => expect(card().textContent).toContain("text:en>es"));
    expect(called("/api/translate")).toHaveLength(0);
  });

  it("never lets Flip re-run the PREVIOUS recording on a reloaded turn", () => {
    // By source: the last recording's refs are dropped before the turn goes on
    // the card, so flipLast() finds no blob until the kept clip arrives.
    const shell = readFileSync(join(process.cwd(), "components/TranslatorShell.tsx"), "utf8");
    const fn = shell.slice(shell.indexOf("async function reloadFromHistory"), shell.indexOf("async function attachKeptAudio"));
    expect(fn).toMatch(/lastBlobRef\.current = null;[\s\S]*lastLongTurnRef\.current = null;[\s\S]*setTranslation\(row\.translation_text\)/);
  });
});

describe("the pair a reloaded turn needs", () => {
  it("keeps the very same pair for a turn between its two languages, either way round", () => {
    const pair = ["en", "es"] as const;
    expect(pairForReload(pair, "es", "en")).toBe(pair);
    expect(pairForReload(pair, "en", "es")).toBe(pair);
  });

  it("keeps the owner's side and swaps in the other language", () => {
    expect(pairForReload(["en", "es"], "en", "it")).toEqual(["en", "it"]);
    expect(pairForReload(["en", "es"], "it", "en")).toEqual(["en", "it"]);
    expect(pairForReload(["es", "en"], "it", "es")).toEqual(["es", "it"]);
  });

  it("takes the turn's own direction when neither language is the owner's", () => {
    expect(pairForReload(["en", "es"], "bs", "it")).toEqual(["bs", "it"]);
  });
});
