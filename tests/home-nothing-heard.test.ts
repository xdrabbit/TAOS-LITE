// @vitest-environment jsdom
//
// "Nothing was heard" on the home screen (Tom, 2026-12-19).
//
// The red box under the translation showed "Nothing was heard — try again"
// with a Retry button. Retry sent the very same audio again, so it came back
// empty again; and the recording stayed saved on the phone, so it returned as
// "You have a recording that wasn't sent" — Send replayed the silence and
// nothing ever happened. Tom: "Fix it."
//
// Now: the message stays (it tells the person to speak again), there is no
// Retry for it, and the recording is deleted from the phone. Every other
// failure keeps the never-lose-a-turn behavior (tests/home-never-lose-turn).
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PAIR_STORAGE_KEY } from "@/lib/translate/pair";
import { DB_NAME, loadPendingTurn, resetTurnStoreForTests } from "@/lib/translate/turnStore";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

vi.mock("@/lib/supabase", () => ({
  getMonthlyUsage: async () => ({ translations: 0, tutorSeconds: 0 }),
  getTier: () => "premium",
  isSubscriber: () => true,
  saveTranslation: async () => {},
  translationsLeft: () => 999,
  listHistory: async () => [],
  deleteHistoryItem: async () => {},
  clearHistory: async () => {},
  startCheckout: async () => {},
  startPackCheckout: async () => {}
}));

// Founder-ness is the server's answer now (lib/founderClient.ts); nobody here is one.
vi.mock("@/lib/founderClient", () => ({ useFounder: () => false, askFounder: async () => false }));

vi.mock("@/lib/authClient", () => ({
  jsonAuthHeaders: async () => ({ "Content-Type": "application/json" }),
  authHeaders: async () => ({})
}));

vi.mock("@/lib/tts/speech", () => ({
  requestSpeech: async () => null,
  isTextOnlyLanguage: () => false,
  TEXT_ONLY_TITLE: "Text only"
}));

vi.mock("@/lib/wakeLock", () => ({ keepWake: () => () => {} }));

/** What /api/translate answers next. */
let reply: { status: number; body: Record<string, unknown> } = { status: 200, body: {} };
let translateCalls = 0;

const NOTHING_HEARD = "Nothing was heard — try again. · No se escuchó nada — intenta de nuevo.";

class FakeRecorder {
  state: "inactive" | "recording" = "inactive";
  ondataavailable: ((ev: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  static isTypeSupported = () => true;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["audio"], { type: "audio/webm" }) });
    this.onstop?.();
  }
}

beforeEach(async () => {
  translateCalls = 0;
  window.localStorage.clear();
  resetTurnStoreForTests();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
  const track = { stop: () => {}, onended: null };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] })
    }
  });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("/api/translate")) translateCalls += 1;
      return new Response(JSON.stringify(reply.body), {
        status: reply.status,
        headers: { "Content-Type": "application/json" }
      });
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

async function mount() {
  window.localStorage.setItem(PAIR_STORAGE_KEY, JSON.stringify(["en", "es"]));
  const { TranslatorShell } = await import("@/components/TranslatorShell");
  const { DevicePairProvider } = await import("@/lib/translate/useLanguagePair");
  const { pairForDevice } = await import("@/lib/translate/deviceLanguage");
  render(
    createElement(
      DevicePairProvider,
      { pair: pairForDevice(null) },
      createElement(TranslatorShell, { email: "owner@example.com", profile: null, onSignOut: () => {} })
    )
  );
  await act(async () => {});
}

async function speakTurn() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Speak · Hablar/ }));
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(Stop|Detener)/ }));
  });
  // Let the send, the store writes and the delete settle.
  for (let i = 0; i < 5; i += 1) await act(async () => {});
}

/** The store's own answer, a moment after the screen is done with it. */
async function pendingOnPhone() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  return loadPendingTurn(null);
}

describe("nothing heard", () => {
  it("shows the message, offers no Retry, and does not keep the recording", async () => {
    reply = { status: 422, body: { error: NOTHING_HEARD, code: "nothing_heard" } };
    await mount();
    await speakTurn();

    expect(translateCalls).toBe(1);
    expect(screen.getByRole("alert").textContent).toContain("Nothing was heard");
    expect(document.querySelector("[data-retry-button]")).toBeNull();
    expect(await pendingOnPhone()).toBeNull();
    expect(document.querySelector("[data-pending-turn]")).toBeNull();
  });

  it("any other refused send still keeps the recording and offers Retry", async () => {
    reply = { status: 400, body: { error: "Malformed long-turn request." } };
    await mount();
    await speakTurn();

    expect(screen.getByRole("alert").textContent).toContain("Malformed");
    expect(document.querySelector("[data-retry-button]")).not.toBeNull();
    expect(await pendingOnPhone()).not.toBeNull();
  });
});
