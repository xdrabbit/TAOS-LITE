// Never lose a home turn (2026-12-09).
//
// Liz, 12/8: ten minutes of a serious conversation, tap stop, "Problema de
// conexión" — and no way to send it again. Tom, 12/9: "we don't want to lose
// the recording. We try the easy things, and if the easy things don't work,
// we save on the phone and we let the user know."
//
// This file pins the chain (components/TranslatorShell.tsx header above
// newTurnId, lib/translate/turnStore.ts):
//   * every one-second slice is saved on the phone as it is heard;
//   * a saved turn comes back whole — chunks in order, slices in order;
//   * it is deleted only after a translation or a Delete tap;
//   * a failed chunk warns at once and is retried before it is marked lost;
//   * a failed send keeps the audio, offers Retry, and resends by itself.
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { createChunkedRecorder } from "@/lib/translate/chunkedRecorder";
import {
  appendSlice,
  assembleChunks,
  DB_NAME,
  deleteTurn,
  finishChunk,
  loadPendingTurn,
  markEnded,
  MAX_AGE_MS,
  pickPending,
  resetTurnStoreForTests,
  saveTurnMeta,
  type SavedTurnMeta
} from "@/lib/translate/turnStore";
import { copyFor } from "@/lib/chrome/copy";

function meta(id: string, createdAt: number, extra: Partial<SavedTurnMeta> = {}): SavedTurnMeta {
  return {
    id,
    createdAt,
    src: "es",
    tgt: "en",
    pair: ["es", "en"],
    mime: "audio/mp4",
    chunkMs: {},
    ended: false,
    ...extra
  };
}

async function text(b: Blob): Promise<string> {
  return new TextDecoder().decode(await b.arrayBuffer());
}

beforeEach(async () => {
  resetTurnStoreForTests();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
});

describe("turn store: saved on the phone as it is heard", () => {
  it("brings a turn back whole: chunks in order, slices joined in order", async () => {
    const now = Date.now();
    await saveTurnMeta(meta("t1", now));
    // Written out of order on purpose: the store orders them.
    await appendSlice({ turnId: "t1", chunk: 1, seq: 1, blob: new Blob(["D"]) });
    await appendSlice({ turnId: "t1", chunk: 0, seq: 1, blob: new Blob(["B"]) });
    await appendSlice({ turnId: "t1", chunk: 0, seq: 0, blob: new Blob(["A"]) });
    await appendSlice({ turnId: "t1", chunk: 1, seq: 0, blob: new Blob(["C"]) });
    await finishChunk("t1", 0, 270000);
    await markEnded("t1", 272000);

    const got = await loadPendingTurn(null, now + 1000);
    expect(got?.meta.id).toBe("t1");
    expect(got?.meta.ended).toBe(true);
    expect(got?.chunks.map((c) => c.index)).toEqual([0, 1]);
    expect(await text(got!.chunks[0].blob)).toBe("AB");
    expect(await text(got!.chunks[1].blob)).toBe("CD");
    expect(got!.chunks[0].ms).toBe(270000);
    // Chunk 1 never closed (the app died): one second per slice.
    expect(got!.chunks[1].ms).toBe(2000);
    expect(got!.totalMs).toBe(272000);
    expect(got!.chunks[0].blob.type).toBe("audio/mp4");
  });

  it("a turn killed mid-recording (never ended) is still offered", async () => {
    const now = Date.now();
    await saveTurnMeta(meta("t2", now));
    await appendSlice({ turnId: "t2", chunk: 0, seq: 0, blob: new Blob(["x"]) });
    const got = await loadPendingTurn(null, now);
    expect(got?.meta.id).toBe("t2");
    expect(got?.meta.ended).toBe(false);
  });

  it("is gone only after delete — slices too", async () => {
    const now = Date.now();
    await saveTurnMeta(meta("t3", now));
    await appendSlice({ turnId: "t3", chunk: 0, seq: 0, blob: new Blob(["x"]) });
    expect((await loadPendingTurn(null, now))?.meta.id).toBe("t3");
    await deleteTurn("t3");
    expect(await loadPendingTurn(null, now)).toBeNull();
  });

  it("offers the newest, never the turn being recorded, and skips turns with no audio", async () => {
    const now = Date.now();
    await saveTurnMeta(meta("old", now - 60000));
    await appendSlice({ turnId: "old", chunk: 0, seq: 0, blob: new Blob(["o"]) });
    await saveTurnMeta(meta("empty", now - 30000));
    await saveTurnMeta(meta("live", now));
    await appendSlice({ turnId: "live", chunk: 0, seq: 0, blob: new Blob(["l"]) });
    expect((await loadPendingTurn(null, now))?.meta.id).toBe("live");
    expect((await loadPendingTurn("live", now))?.meta.id).toBe("old");
  });

  it("prunes turns older than seven days", async () => {
    const now = Date.now();
    await saveTurnMeta(meta("ancient", now - MAX_AGE_MS - 1));
    await appendSlice({ turnId: "ancient", chunk: 0, seq: 0, blob: new Blob(["a"]) });
    expect(await loadPendingTurn(null, now)).toBeNull();
  });

  it("pure helpers agree", () => {
    const m = meta("p", 0, { chunkMs: { 0: 5000 } });
    const chunks = assembleChunks(m, [
      { turnId: "p", chunk: 0, seq: 0, blob: new Blob(["a"]) },
      { turnId: "other", chunk: 0, seq: 0, blob: new Blob(["z"]) },
      { turnId: "p", chunk: 0, seq: 1, blob: new Blob([]) }
    ]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].ms).toBe(5000);
    expect(pickPending([meta("a", 1), meta("b", 2)], 3, "b")?.id).toBe("a");
  });
});

describe("recorder: every slice reaches the store", () => {
  it("onData sees each flushed slice with its chunk and order", () => {
    const seen: string[] = [];
    class FakeRecorder {
      state = "inactive";
      mimeType = "audio/mp4";
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: ((ev: Event) => void) | null = null;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.onstop?.();
      }
    }
    let current: FakeRecorder | null = null;
    const Recorder = function (this: FakeRecorder) {
      current = new FakeRecorder();
      return current;
    } as unknown as typeof MediaRecorder;
    const rec = createChunkedRecorder({
      stream: {} as MediaStream,
      mime: "audio/mp4",
      bitsPerSecond: 32000,
      chunkMs: 1000,
      onChunk: () => {},
      onData: (index, seq) => seen.push(`${index}:${seq}`),
      Recorder
    });
    rec.start();
    current!.ondataavailable!({ data: new Blob(["a"]) });
    current!.ondataavailable!({ data: new Blob([]) }); // empty: not a slice
    current!.ondataavailable!({ data: new Blob(["b"]) });
    rec.roll();
    current!.ondataavailable!({ data: new Blob(["c"]) });
    expect(seen).toEqual(["0:0", "0:1", "1:0"]);
  });
});

describe("home screen: the chain is wired", () => {
  const shell = readFileSync("components/TranslatorShell.tsx", "utf8");

  it("saves at the first tap and every slice after", () => {
    expect(shell).toMatch(/void saveTurnMeta\(\{/);
    expect(shell).toMatch(/onData: \(index, seq, data\) => \{\s*void appendSlice/);
  });

  it("deletes a turn only after a translation, a deliberate no-audio stop, nothing heard, or Delete", () => {
    const deletes = shell.match(/void deleteTurn\(/g) ?? [];
    // too short, empty, silent, translated, nothing heard, Delete
    expect(deletes.length).toBe(6);
    expect(shell).toMatch(/if \(!res\.ok\) \{[\s\S]{0,200}\}\s*\/\/ Translated[\s\S]{0,200}void deleteTurn\(doneId\)/);
  });

  it("warns mid-turn on a failed chunk and on a dead heartbeat", () => {
    expect(shell).toMatch(/r\.text === null && turnRef\.current === turn\) setSignalLost\(true\)/);
    expect(shell).toMatch(/fetch\("\/api\/ping"/);
    expect(shell).toMatch(/addEventListener\("offline"/);
  });

  it("retries a failed chunk from its audio before marking it lost", () => {
    expect(shell).toMatch(/if \(prior\[i\]\.text !== null\) continue;[\s\S]{0,200}transcribePart\(/);
  });

  it("a failed send keeps the audio, offers Retry, and resends by itself", () => {
    expect(shell).toMatch(/setRetryKind\(held \? \(transient \? "auto" : "manual"\) : null\)/);
    expect(shell).toMatch(/data-retry-button/);
    expect(shell).toMatch(/addEventListener\("online", attempt\)/);
    expect(shell).toMatch(/AUTO_RETRY_LIMIT/);
  });

  // Tom, 2026-12-19: the red "Nothing was heard" box offered Retry, and the
  // silent recording came back as "a recording that wasn't sent" — Send
  // replayed the silence and nothing ever happened. The same audio can only
  // come back empty, so: no Retry, and the recording is dropped.
  it("nothing heard: no Retry, and the recording is not kept on the phone", () => {
    const route = readFileSync("app/api/translate/route.ts", "utf8");
    expect(route).toMatch(/\{ error: NOTHING_HEARD, code: "nothing_heard" \}, \{ status: 422 \}/);
    expect(shell).toMatch(/nothingHeard = res\.status === 422 && payload\.code === "nothing_heard"/);
    expect(shell).toMatch(/if \(nothingHeard\) \{[\s\S]{0,200}void deleteTurn\(silentId\)/);
    expect(shell).toMatch(/const held = lastBlobRef\.current !== null && !nothingHeard;/);
  });

  it("offers a turn left on the phone when the screen opens", () => {
    expect(shell).toMatch(/data-pending-turn/);
    expect(shell).toMatch(/useEffect\(\(\) => \{\s*void refreshPending\(\);/);
  });
});

describe("the words, in English and Spanish", () => {
  it("say the audio is safe", () => {
    expect(copyFor("es").signalLostSaved).toMatch(/guardado/);
    expect(copyFor("es").retry).toBe("Reintentar");
    expect(copyFor("en").savedNotSent).toMatch(/saved on this phone/);
  });
});
