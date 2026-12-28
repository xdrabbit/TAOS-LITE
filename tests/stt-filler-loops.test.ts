// Runaway filler loops in long turns (Tom, 2026-12-20): speech followed by
// minutes of quiet came back ending "Ah. Ah. Ah. Ah. …" dozens of times, and
// the translator translated every one. The silence guard (PR #146) judges a
// whole clip and says so in its header; this is the part it left open.
//
// These pin:
//   1. the loop collapse — a unit of 1–4 words repeated 6+ times in a row is
//      cut to two (to none, when it is only an interjection sound), and
//      ordinary repetition ("no, no, no", "sí, sí") is not touched at all
//   2. whisper's trailing no-speech segments are cut, the speech before kept
//   3. the transcriber: collapse happens inside transcribeAudio(), so every
//      surface has it; the log line is numbers only; one env var turns it off
//   4. /api/translate: speech + a minute of silence is translated as the
//      speech alone; a turn that was only the loop is the existing 422; each
//      chunk of a long turn is judged alone, and a quiet chunk contributes ""
//      without costing the chunks that had speech in them
//   5. the translator's prompt was not asked to tidy anything
//
// Every transcript here is invented for the test. The provider is a stub
// that returns what the bug looked like; the audio, where a test needs real
// audio, is the committed synthetic fixture plus generated silence.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  LOOP_KEEP,
  LOOP_MAX_UNIT_WORDS,
  LOOP_MIN_REPEATS,
  collapseLoops,
  loopCollapseEnabled,
  loopLogLine
} from "@/lib/translate/loopCollapse";
import { MIN_NO_SPEECH_PROB, trimTrailingNoSpeech } from "@/lib/translate/silenceGuard";
import { chunkNeedsConfirmation } from "@/lib/translate/shortTranscript";
import { measurePeakDb } from "@/lib/translate/signalLevel";

const FIXTURES = join(process.cwd(), "tests", "fixtures", "stt-silence");
const FFMPEG = join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg");

const times = (unit: string, n: number) => Array.from({ length: n }, () => unit).join(" ");

const SPEECH_ES = "Mañana tengo que ir a la farmacia a recoger la receta de mi mamá.";
const SPEECH_EN = "Tomorrow I need to stop by the pharmacy and pick up the prescription.";

/** A confident logprobs payload: a loop is not low-confidence, which is why the guard cannot see it. */
function confident(text: string): Record<string, unknown> {
  return { text, logprobs: text.split(/\s+/).map((token) => ({ token, logprob: -0.01 })) };
}

// ───────────────────────────────────────────────────────────────────────────
describe("collapseLoops: the thresholds", () => {
  it("are six repeats, two kept, units of up to four words", () => {
    expect(LOOP_MIN_REPEATS).toBe(6);
    expect(LOOP_KEEP).toBe(2);
    expect(LOOP_MAX_UNIT_WORDS).toBe(4);
  });
});

describe("collapseLoops: a loop is removed", () => {
  it("ES: speech, then forty 'Ah.' — the speech is kept exactly, the loop is gone", () => {
    const out = collapseLoops(`${SPEECH_ES} ${times("Ah.", 40)}`);
    expect(out.text).toBe(SPEECH_ES);
    expect(out).toMatchObject({ runs: 1, removed: 40, dropped: 1 });
  });

  it("EN: speech, then twenty 'Oh.' — same", () => {
    const out = collapseLoops(`${SPEECH_EN} ${times("Oh.", 20)}`);
    expect(out.text).toBe(SPEECH_EN);
    expect(out).toMatchObject({ runs: 1, removed: 20, dropped: 1 });
  });

  it("a transcript that is ONLY an interjection loop becomes empty — nothing was heard", () => {
    for (const unit of ["Ah.", "Oh.", "Uh.", "Mm.", "Ajá.", "¡Ah!", "Hmm,", "Uh-huh.", "Um"]) {
      expect(collapseLoops(times(unit, 30)).text, unit).toBe("");
    }
  });

  it("punctuation, case and accents do not hide a loop", () => {
    const out = collapseLoops(`${SPEECH_ES} Ah. ah, ¡Ah! AH. Ah... ah? Ah. Ah.`);
    expect(out.text).toBe(SPEECH_ES);
    expect(collapseLoops(`Claro. ${times("Sí.", 4)} ${times("si", 4)}`).text).toBe("Claro. Sí. Sí.");
  });

  it("a WORD on repeat is cut to two, not to nothing: 'sí' and 'yes' are answers", () => {
    expect(collapseLoops(`Claro. ${times("Sí.", 25)}`).text).toBe("Claro. Sí. Sí.");
    // The speaker's own last word is part of the run: two are kept in all.
    expect(collapseLoops(`Claro que sí. ${times("Sí.", 25)}`).text).toBe("Claro que sí. Sí.");
    const out = collapseLoops(`I think so. ${times("Yes.", 25)}`);
    expect(out.text).toBe("I think so. Yes. Yes.");
    expect(out).toMatchObject({ runs: 1, removed: 23, dropped: 0 });
  });

  it("a phrase of two to four words on repeat is cut to two", () => {
    expect(collapseLoops(`Okay. ${times("Thank you.", 12)}`).text).toBe("Okay. Thank you. Thank you.");
    expect(collapseLoops(`Bueno. ${times("Muchas gracias.", 9)}`).text).toBe("Bueno. Muchas gracias. Muchas gracias.");
    expect(collapseLoops(`Hello. ${times("Thank you for watching.", 7)}`).text).toBe(
      "Hello. Thank you for watching. Thank you for watching."
    );
  });

  it("a loop cut off mid-phrase by the end of the transcript takes its fragment with it", () => {
    expect(collapseLoops(`Okay. ${times("Thank you.", 9)} Thank`).text).toBe("Okay. Thank you. Thank you.");
  });

  it("a loop in the MIDDLE is removed and the speech on both sides is kept, in order", () => {
    expect(collapseLoops(`Bueno, ya llegué. ${times("Ah.", 30)} Y luego fuimos al mercado.`).text).toBe(
      "Bueno, ya llegué. Y luego fuimos al mercado."
    );
    expect(collapseLoops(`We got there. ${times("Yes.", 10)} And then we left.`).text).toBe(
      "We got there. Yes. Yes. And then we left."
    );
  });

  it("two different loops in one transcript are both handled", () => {
    const out = collapseLoops(`Start. ${times("Ah.", 8)} Middle part here. ${times("No.", 8)}`);
    expect(out.text).toBe("Start. Middle part here. No. No.");
    expect(out.runs).toBe(2);
  });

  it("with punctuation between them, an unspaced script is handled the same", () => {
    expect(collapseLoops(`你好。${"啊。".repeat(10)}`).text).toBe("你好。");
  });
});

describe("collapseLoops: what people actually say is left alone — the very same string", () => {
  const SAID = [
    "No, no, no.",
    "No, no, no, no, no.",
    "Sí, sí.",
    "Sí, sí, sí, claro que sí.",
    "What day? Yes. What day?",
    "Okay, okay, okay, okay. I get it.",
    "Bye bye bye bye bye.",
    "Thank you, thank you, thank you, thank you so much.",
    "Ah, ah, ah, ya entiendo.",
    "Oh. Oh. Oh no.",
    "Mm. Mm-hmm. Mm.",
    "Poco a poco, poco a poco, poco a poco se llega lejos.",
    "Row, row, row your boat, gently down the stream. Merrily, merrily, merrily, merrily, life is but a dream.",
    "Uno, dos, tres. Uno, dos, tres. Uno, dos, tres.",
    SPEECH_ES,
    SPEECH_EN,
    ""
  ];
  for (const said of SAID) {
    it(JSON.stringify(said), () => {
      const out = collapseLoops(said);
      expect(out.text).toBe(said);
      expect(out).toMatchObject({ runs: 0, removed: 0, dropped: 0 });
    });
  }

  it("five in a row is still speech; the sixth makes it a loop", () => {
    expect(collapseLoops(times("No.", LOOP_MIN_REPEATS - 1)).runs).toBe(0);
    expect(collapseLoops(times("No.", LOOP_MIN_REPEATS)).text).toBe("No. No.");
  });

  it("digits are never collapsed: a repeated digit is an account number, not a loop", () => {
    const number = "My number is 5 5 5 5 5 5 5 5.";
    expect(collapseLoops(number).text).toBe(number);
    const dose = "Son 10 10 10 10 10 10 10 miligramos.";
    expect(collapseLoops(dose).text).toBe(dose);
  });
});

describe("the log line", () => {
  it("is counts and a model name — never a word of the transcript", () => {
    const text = `${SPEECH_ES} ${times("Ah.", 40)}`;
    const line = loopLogLine("gpt-4o-mini-transcribe", collapseLoops(text), 13);
    expect(line).toBe("[taos-stt] loop_collapsed n=40 runs=1 dropped=1 words_left=13 model=gpt-4o-mini-transcribe");
    expect(line).not.toMatch(/farmacia|receta|\bAh\b/i);
  });

  it("TAOS_STT_LOOP_COLLAPSE=0 is off; anything else is on", () => {
    expect(loopCollapseEnabled(undefined)).toBe(true);
    expect(loopCollapseEnabled("1")).toBe(true);
    expect(loopCollapseEnabled("0")).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("whisper: a trailing run of no-speech segments is cut", () => {
  const seg = (text: string, no_speech_prob: number) => ({ text, no_speech_prob });

  it("speech, then flagged segments → the speech, as written", () => {
    const out = trimTrailingNoSpeech({
      text: " Take one tablet. Thanks for watching. Subscribe.",
      segments: [seg(" Take one tablet.", 0.02), seg(" Thanks for watching.", 0.95), seg(" Subscribe.", 0.97)]
    });
    expect(out).toEqual({ text: "Take one tablet.", trimmed: 2, kept: 1 });
  });

  it("only the TAIL: a flagged segment with speech after it stays", () => {
    expect(
      trimTrailingNoSpeech({ segments: [seg(" One.", 0.02), seg(" Two.", 0.95), seg(" Three.", 0.1)] })
    ).toBeNull();
  });

  it("nothing to cut → null: no flagged tail, all flagged (rule 4's), one segment, no segments, a missing field", () => {
    expect(trimTrailingNoSpeech({ segments: [seg(" One.", 0.02), seg(" Two.", 0.5)] })).toBeNull();
    expect(trimTrailingNoSpeech({ segments: [seg(" One.", 0.95), seg(" Two.", 0.95)] })).toBeNull();
    expect(trimTrailingNoSpeech({ segments: [seg(" One.", 0.95)] })).toBeNull();
    expect(trimTrailingNoSpeech({ text: "One." })).toBeNull();
    expect(trimTrailingNoSpeech(null)).toBeNull();
    expect(trimTrailingNoSpeech({ segments: [seg(" One.", 0.02), { text: " Two." }] })).toBeNull();
  });

  it("uses the guard's own threshold", () => {
    const at = (p: number) => trimTrailingNoSpeech({ segments: [seg(" One.", 0.02), seg(" Two.", p)] });
    expect(at(MIN_NO_SPEECH_PROB)).not.toBeNull();
    expect(at(MIN_NO_SPEECH_PROB - 0.01)).toBeNull();
  });
});

describe("chunkNeedsConfirmation", () => {
  it("a chunk with words but far fewer than speech is confirmed; a chunk of talking is not", () => {
    expect(chunkNeedsConfirmation("Oh.", 96)).toBe(true);
    expect(chunkNeedsConfirmation("Vercel", 3)).toBe(true);
    expect(chunkNeedsConfirmation(SPEECH_EN, 6)).toBe(false);
    expect(chunkNeedsConfirmation(times("word", 300), 270)).toBe(false);
    // An empty chunk is already nothing; there is nothing to confirm.
    expect(chunkNeedsConfirmation("", 96)).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("transcribeAudio(): the loop never leaves the transcriber", () => {
  const ORIGINAL_FETCH = globalThis.fetch;
  let calls: FormData[];
  let answers: Record<string, unknown>;

  async function load() {
    vi.resetModules();
    return import("@/lib/translate/transcribe");
  }
  const clip = () => new File([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 9, 9, 9])], "audio.webm", { type: "audio/webm" });
  const logged = () => vi.mocked(console.log).mock.calls.map((c) => c.map(String).join(" "));

  beforeEach(() => {
    calls = [];
    answers = {};
    delete process.env.TAOS_STT_SILENCE_GUARD;
    delete process.env.TAOS_STT_LOOP_COLLAPSE;
    delete process.env.TAOS_STT_SILENCE_CHECK_MODEL;
    delete process.env.OPENAI_TRANSCRIBE_MODEL;
    globalThis.fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      const form = init?.body as FormData;
      calls.push(form);
      return Response.json(answers[String(form.get("model"))] ?? { text: "" });
    }) as unknown as typeof fetch;
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH;
    delete process.env.TAOS_STT_LOOP_COLLAPSE;
    delete process.env.TAOS_STT_SILENCE_GUARD;
    vi.restoreAllMocks();
  });

  it("ES and EN: speech + loop → the speech; one call; a numbers-only log line", async () => {
    const { transcribeAudioDetailed } = await load();
    for (const speech of [SPEECH_ES, SPEECH_EN]) {
      answers["gpt-4o-mini-transcribe"] = confident(`${speech} ${times("Ah.", 60)}`);
      const out = await transcribeAudioDetailed("k", clip(), { model: "gpt-4o-mini-transcribe" });
      expect(out.text).toBe(speech);
      expect(out.loop).toMatchObject({ runs: 1, removed: 60, dropped: 1 });
    }
    expect(calls).toHaveLength(2);
    const lines = logged().filter((l) => l.startsWith("[taos-stt] loop_collapsed"));
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toMatch(/^\[taos-stt\] loop_collapsed n=60 runs=1 dropped=1 words_left=\d+ model=gpt-4o-mini-transcribe$/);
    }
    expect(logged().join("\n")).not.toMatch(/farmacia|pharmacy|\bAh\b/);
  });

  it("only the loop → '' (the caller's 'nothing heard'), and no second opinion is bought for it", async () => {
    const { transcribeAudio } = await load();
    answers["gpt-4o-mini-transcribe"] = confident(times("Oh.", 20));
    expect(await transcribeAudio("k", clip(), { model: "gpt-4o-mini-transcribe" })).toBe("");
    expect(calls).toHaveLength(1);
  });

  it("legitimate repetition goes through untouched and unlogged", async () => {
    const { transcribeAudioDetailed } = await load();
    const said = "No, no, no. Sí, sí. What day? Yes. What day?";
    answers["gpt-4o-transcribe"] = confident(said);
    const out = await transcribeAudioDetailed("k", clip());
    expect(out.text).toBe(said);
    expect(out.loop).toBeNull();
    expect(logged().some((l) => l.startsWith("[taos-stt]"))).toBe(false);
  });

  it("confirmSpeech is handed the COLLAPSED transcript: a hundred 'Ah.' are not a hundred words", async () => {
    const { transcribeAudio } = await load();
    answers["gpt-4o-mini-transcribe"] = confident(`Vale. ${times("Sí.", 100)}`);
    answers["whisper-1"] = { text: "" };
    const seen: string[] = [];
    const text = await transcribeAudio("k", clip(), {
      model: "gpt-4o-mini-transcribe",
      confirmSpeech: (t) => {
        seen.push(t);
        return chunkNeedsConfirmation(t, 96);
      }
    });
    expect(seen).toEqual(["Vale. Sí. Sí."]);
    // Three words in 96 s is sparse; whisper heard nothing; the chunk is dropped.
    expect(text).toBe("");
    expect(calls.map((f) => f.get("model"))).toEqual(["gpt-4o-mini-transcribe", "whisper-1"]);
  });

  it("whisper: the flagged tail is cut before anything else reads the transcript", async () => {
    const { transcribeAudio } = await load();
    answers["whisper-1"] = {
      text: " Tome una tableta. Gracias por ver el video. Suscríbete.",
      segments: [
        { text: " Tome una tableta.", no_speech_prob: 0.03 },
        { text: " Gracias por ver el video.", no_speech_prob: 0.96 },
        { text: " Suscríbete.", no_speech_prob: 0.97 }
      ]
    };
    expect(await transcribeAudio("k", clip(), { model: "whisper-1", languageCode: "es", omitPrompt: true })).toBe(
      "Tome una tableta."
    );
    expect(logged()).toContain("[taos-stt] tail_trimmed segments=2 kept=1 model=whisper-1");
  });

  it("TAOS_STT_LOOP_COLLAPSE=0: the transcript is what the provider said", async () => {
    process.env.TAOS_STT_LOOP_COLLAPSE = "0";
    const { transcribeAudioDetailed } = await load();
    const looped = `${SPEECH_EN} ${times("Ah.", 12)}`;
    answers["gpt-4o-transcribe"] = confident(looped);
    const out = await transcribeAudioDetailed("k", clip());
    expect(out.text).toBe(looped);
    expect(out.loop).toBeNull();
  });

  it("the collapse does not depend on the silence guard being on", async () => {
    process.env.TAOS_STT_SILENCE_GUARD = "0";
    const { transcribeAudio } = await load();
    answers["gpt-4o-transcribe"] = { text: `${SPEECH_EN} ${times("Ah.", 12)}` };
    expect(await transcribeAudio("k", clip())).toBe(SPEECH_EN);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("/api/translate: long turns with a quiet stretch", () => {
  const ORIGINAL_FETCH = globalThis.fetch;
  const ORIGINAL_KEY = process.env.OPENAI_API_KEY;
  const TURN_ID = "11111111-2222-4333-8444-555555555555";
  let stt: Array<{ model: string }>;
  let chatBodies: string[];
  let sttAnswers: Record<string, unknown>;
  let scratch: string;
  /** The committed synthetic speech clip followed by 60 s of digital silence. */
  let speechThenSilence: Buffer | null = null;

  beforeAll(() => {
    scratch = mkdtempSync(join(tmpdir(), "taos-loops-"));
    if (!existsSync(FFMPEG)) return;
    const out = join(scratch, "speech-then-60s-silence.webm");
    const made = spawnSync(FFMPEG, [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", join(FIXTURES, "normal-speech-en.webm"),
      "-f", "lavfi", "-t", "60", "-i", "anullsrc=r=48000:cl=mono",
      "-filter_complex", "[0:a]aresample=48000,aformat=channel_layouts=mono[a];[a][1:a]concat=n=2:v=0:a=1",
      "-c:a", "libopus", "-b:a", "24k", out
    ]);
    if (made.status === 0) speechThenSilence = readFileSync(out);
  });

  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  beforeEach(() => {
    stt = [];
    chatBodies = [];
    sttAnswers = {};
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.OPENAI_AUTO_TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";
    delete process.env.TAOS_STT_SILENCE_GUARD;
    delete process.env.TAOS_STT_LOOP_COLLAPSE;
    delete process.env.OPENAI_TRANSCRIBE_MODEL;
    process.env.TAOS_STT_NORMALIZE = "0";
    vi.doMock("@/lib/spendGuard", () => ({
      guardSpend: async () => ({ ok: true, user: { id: "u1" }, anonymous: false })
    }));
    globalThis.fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("/audio/transcriptions")) {
        const form = init?.body as FormData;
        const model = String(form.get("model"));
        stt.push({ model });
        return Response.json(sttAnswers[model] ?? { text: "" });
      }
      chatBodies.push(String(init?.body));
      return Response.json({ choices: [{ message: { content: "la traducción" } }] });
    }) as unknown as typeof fetch;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
    delete process.env.OPENAI_AUTO_TRANSCRIBE_MODEL;
    delete process.env.TAOS_STT_NORMALIZE;
    vi.doUnmock("@/lib/spendGuard");
    vi.restoreAllMocks();
  });

  const anyClip = () => new File([new Uint8Array(2000)], "audio.webm", { type: "audio/webm" });
  const logged = () => vi.mocked(console.log).mock.calls.map((c) => c.map(String).join(" "));

  async function post(fields: Record<string, string>, file: File | null = anyClip()) {
    const form = new FormData();
    if (file) form.append("audio", file);
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    vi.resetModules();
    const { POST } = await import("@/app/api/translate/route");
    const res = await POST(new NextRequest("http://localhost/api/translate", { method: "POST", body: form }));
    return {
      status: res.status,
      body: (await res.json()) as { error?: string; original?: string; translation?: string; chunk?: { index: number; text: string } }
    };
  }

  /** What the translator was asked to translate. */
  function translated(): string {
    const body = JSON.parse(chatBodies[0]) as { messages: Array<{ role: string; content: string }> };
    return body.messages.find((m) => m.role === "user")?.content ?? "";
  }

  const es = { sourceLanguage: "es", targetLanguage: "en", tone: "detailed" };
  const en = { sourceLanguage: "en", targetLanguage: "es", tone: "detailed" };
  const auto = { sourceLanguage: "auto", targetLanguage: "en", pairA: "en", pairB: "es", tone: "detailed" };

  it("real audio — speech then 60 s of silence — whose transcript came back looped: the speech is translated, the loop is not", async () => {
    if (!speechThenSilence) return; // no ffmpeg in this checkout; the text-level tests still run
    const file = new File([new Uint8Array(speechThenSilence)], "audio.webm", { type: "audio/webm" });
    // The clip is not silent as a whole: the level rule must not drop it.
    expect(await measurePeakDb(file)).toBeGreaterThan(-60);
    sttAnswers["gpt-4o-transcribe"] = confident(`Take one tablet and call me if you feel dizzy. ${times("Ah.", 45)}`);
    const { status, body } = await post({ ...en, rec_ms: "64000" }, file);
    expect(status).toBe(200);
    expect(body.original).toBe("Take one tablet and call me if you feel dizzy.");
    expect(translated()).toBe("Take one tablet and call me if you feel dizzy.");
    expect(chatBodies).toHaveLength(1);
  });

  it("ES, a 173 s turn: speech then a hundred 'Ah.' → the speech alone reaches the translator", async () => {
    sttAnswers["gpt-4o-transcribe"] = confident(`${SPEECH_ES} ${times("Ah.", 100)}`);
    const { status, body } = await post({ ...es, rec_ms: "173000" });
    expect(status).toBe(200);
    expect(body.original).toBe(SPEECH_ES);
    expect(translated()).toBe(SPEECH_ES);
    expect(chatBodies.join("\n")).not.toMatch(/Ah\. Ah\./);
  });

  it("EN: the same", async () => {
    sttAnswers["gpt-4o-transcribe"] = confident(`${SPEECH_EN} ${times("Oh.", 30)}`);
    const { status, body } = await post({ ...en, rec_ms: "120000" });
    expect(status).toBe(200);
    expect(body.original).toBe(SPEECH_EN);
    expect(translated()).toBe(SPEECH_EN);
  });

  it("a turn that was ONLY the loop is 'Nothing was heard', and no translation is requested", async () => {
    sttAnswers["gpt-4o-mini-transcribe"] = confident(times("Ah.", 100));
    const { status, body } = await post({ ...auto, rec_ms: "173000" });
    expect(status).toBe(422);
    expect(body.error).toBe("Nothing was heard — try again. · No se escuchó nada — intenta de nuevo.");
    expect(chatBodies).toHaveLength(0);
  });

  it("legitimate repetition is translated exactly as said", async () => {
    const said = "No, no, no. Sí, sí. ¿Qué día? Sí. ¿Qué día?";
    sttAnswers["gpt-4o-transcribe"] = confident(said);
    const { body } = await post({ ...es, rec_ms: "6000" });
    expect(body.original).toBe(said);
    expect(translated()).toBe(said);
  });

  it("a one-recording turn is never sent for a second opinion just for being sparse", async () => {
    // Per-chunk confirmation is for chunks of a long turn only; a slow
    // single-clip turn keeps the path it had (the short-transcript retry).
    sttAnswers["gpt-4o-transcribe"] = confident("Bueno, pues nada.");
    sttAnswers["whisper-1"] = { text: "" };
    const { status, body } = await post({ ...es, rec_ms: "5000" });
    expect(status).toBe(200);
    expect(body.original).toBe("Bueno, pues nada.");
    expect(stt.map((c) => c.model)).toEqual(["gpt-4o-transcribe"]);
  });

  describe("a turn recorded in chunks", () => {
    const part = (index: number, ms: number) => ({
      ...auto,
      chunk_part: "1",
      chunk_index: String(index),
      chunk_ms: String(ms),
      turn_id: TURN_ID
    });

    it("a chunk of talking is transcribed once — no second opinion, nothing dropped", async () => {
      sttAnswers["gpt-4o-mini-transcribe"] = confident(times("y entonces nos fuimos todos a casa temprano", 50));
      const { status, body } = await post(part(0, 270000));
      expect(status).toBe(200);
      expect(body.chunk?.text.split(" ")).toHaveLength(400);
      expect(stt.map((c) => c.model)).toEqual(["gpt-4o-mini-transcribe"]);
      expect(logged().some((l) => l.includes("chunk_dropped"))).toBe(false);
    });

    it("a quiet MIDDLE chunk the transcriber wrote a word for: a second model hears nothing, the chunk contributes ''", async () => {
      sttAnswers["gpt-4o-mini-transcribe"] = confident("Oh.");
      sttAnswers["whisper-1"] = { text: "" };
      const { status, body } = await post(part(1, 270000));
      expect(status).toBe(200);
      expect(body.chunk).toEqual({ index: 1, text: "" });
      expect(stt.map((c) => c.model)).toEqual(["gpt-4o-mini-transcribe", "whisper-1"]);
      expect(logged()).toContain("[taos-stt] chunk_dropped idx=1 chunk_ms=270000 part=1");
    });

    it("a sparse chunk with REAL speech in it: the second model hears it, the chunk is kept", async () => {
      sttAnswers["gpt-4o-mini-transcribe"] = confident(SPEECH_ES);
      sttAnswers["whisper-1"] = {
        text: ` ${SPEECH_ES}`,
        segments: [{ text: ` ${SPEECH_ES}`, no_speech_prob: 0.02 }]
      };
      const { body } = await post(part(1, 270000));
      expect(body.chunk?.text).toBe(SPEECH_ES);
      expect(logged().some((l) => l.includes("chunk_dropped"))).toBe(false);
    });

    it("a quiet chunk that came back as a loop is '' without asking anyone", async () => {
      sttAnswers["gpt-4o-mini-transcribe"] = confident(times("Oh.", 20));
      const { body } = await post(part(1, 96000));
      expect(body.chunk).toEqual({ index: 1, text: "" });
      expect(stt.map((c) => c.model)).toEqual(["gpt-4o-mini-transcribe"]);
      const lines = logged().filter((l) => l.startsWith("[taos-stt]"));
      expect(lines).toEqual([
        "[taos-stt] loop_collapsed n=20 runs=1 dropped=1 words_left=0 model=gpt-4o-mini-transcribe",
        "[taos-stt] chunk_dropped idx=1 chunk_ms=96000 part=1"
      ]);
    });

    it("a 366 s turn whose quiet LAST chunk looped: the earlier chunk's speech is the whole turn", async () => {
      sttAnswers["gpt-4o-transcribe"] = confident(times("Oh.", 20));
      const { status, body } = await post({
        ...es,
        rec_ms: "366000",
        chunk_index: "1",
        chunk_ms: "96000",
        turn_id: TURN_ID,
        prior: JSON.stringify([{ text: SPEECH_ES, ms: 270000 }])
      });
      expect(status).toBe(200);
      expect(body.original).toBe(SPEECH_ES);
      expect(translated()).toBe(SPEECH_ES);
      expect(logged()).toContain("[taos-stt] chunk_dropped idx=1 chunk_ms=96000 part=0");
    });

    it("a silent middle chunk between two spoken ones: both spoken chunks survive, in order", async () => {
      sttAnswers["gpt-4o-transcribe"] = confident(times("y entonces nos fuimos todos a casa", 30));
      const { status, body } = await post({
        ...es,
        rec_ms: "600000",
        chunk_index: "2",
        chunk_ms: "60000",
        turn_id: TURN_ID,
        prior: JSON.stringify([
          { text: SPEECH_ES, ms: 270000 },
          { text: "", ms: 270000 }
        ])
      });
      expect(status).toBe(200);
      expect(body.original?.startsWith(`${SPEECH_ES} y entonces nos fuimos`)).toBe(true);
    });

    it("every chunk quiet → the existing 422", async () => {
      sttAnswers["gpt-4o-transcribe"] = confident(times("Ah.", 50));
      const { status } = await post({
        ...es,
        rec_ms: "366000",
        chunk_index: "1",
        chunk_ms: "96000",
        turn_id: TURN_ID,
        prior: JSON.stringify([{ text: "", ms: 270000 }])
      });
      expect(status).toBe(422);
      expect(chatBodies).toHaveLength(0);
    });
  });

  it("nothing in any log line is a word of a transcript", async () => {
    sttAnswers["gpt-4o-transcribe"] = confident(`${SPEECH_ES} ${times("Ah.", 100)}`);
    await post({ ...es, rec_ms: "173000" });
    const out = [console.log, console.warn, console.error]
      .flatMap((s) => vi.mocked(s).mock.calls)
      .map((c) => c.map(String).join(" "))
      .join("\n");
    expect(out).toContain("[taos-stt] loop_collapsed n=100");
    expect(out).not.toMatch(/farmacia|receta|mamá|\bAh\b/);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("the fix is before translation, not in the translator's prompt", () => {
  it("lib/translate/prompts.ts and paraphrase.ts say nothing about repetition, loops or fillers", () => {
    for (const file of ["lib/translate/prompts.ts", "lib/translate/paraphrase.ts"]) {
      const src = readFileSync(join(process.cwd(), file), "utf8");
      expect(src, file).not.toMatch(/loopCollapse|collapseLoops|runaway|filler loop/i);
    }
  });

  it("the collapse runs inside the one transcriber, so every surface has it", () => {
    const src = readFileSync(join(process.cwd(), "lib/translate/transcribe.ts"), "utf8");
    expect(src).toContain("collapseLoops(raw)");
  });
});
