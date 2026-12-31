// A transcriber stuck on one word. Pure, so it can be tested without audio.
//
// Reported by Tom 2026-12-20: long home turns (auto mode, gpt-4o-mini-
// transcribe) where speech was followed by minutes of quiet or room noise
// came back ending in "Ah. Ah. Ah. Ah. …" or "Oh. Oh. Oh. …", dozens of
// times, until the turn ended — and the translator, correctly, translated
// every one. It is the gap lib/translate/silenceGuard.ts names in its own
// header ("real speech followed by a long silence with an invented tail"):
// that guard judges a whole clip, and here the clip is not silent.
//
// A decoder that loops is confident in its loop, so token confidence does
// not separate it from speech. What does is the shape: nobody says the same
// one-to-four words twenty times in a row. This file finds that shape in the
// transcript — after the silence guard, before translation — and removes it.
//
// ── The rule ───────────────────────────────────────────────────────────────
// A UNIT is 1–4 consecutive words, compared without case, accents or
// punctuation ("Ah." = "ah," = "¡Ah!"; "Sí" = "si"). A RUN is the same unit
// repeated back to back. A run of LOOP_MIN_REPEATS (6) or more is a loop.
//   - A loop is cut to LOOP_KEEP (2) occurrences: "Yes. Yes." survives a
//     hundred "Yes."; whatever the speaker did say is still said.
//   - A loop whose unit is nothing but interjection sounds (FILLERS: ah, oh,
//     uh, mm, ajá …) is removed whole. Two of nothing is still nothing, and
//     a transcript that was only such a loop becomes "" — "nothing heard".
//
// ── Why six ────────────────────────────────────────────────────────────────
// People do repeat: "no, no, no", "sí, sí", "bye bye bye", "okay okay okay
// okay", "thank you, thank you, thank you". Three is ordinary, four happens,
// five is a stretch. The loops this was written for run to dozens (≈100 in
// 173 s; ≈20 in the quiet last 96 s of a 366 s turn). Six leaves every
// ordinary repetition alone and costs nothing against the real thing. Under
// the threshold nothing is touched — not shortened, not re-punctuated.
//
// ── What it deliberately does not do ───────────────────────────────────────
// - No unit containing a digit is ever collapsed. "0 0 0 0 0 0" is an
//   account number, and this app is used at pharmacy counters.
// - FILLERS does not decide WHAT is a loop — only repetition does. The list
//   chooses between keeping two and keeping none. It is a closed class of
//   sounds, not a list of sentences a model likes to invent (silenceGuard.ts
//   explains why there is none of those).
// - Unspaced scripts written without punctuation ("啊啊啊啊啊啊") are one
//   token here and pass through. With punctuation ("啊。啊。啊。") they are
//   handled like any other.
// - It does not judge the words around the loop. Speech before or after a
//   run is returned byte for byte.

/** How many back-to-back occurrences of a unit make a loop. */
export const LOOP_MIN_REPEATS = 6;
/** How many occurrences a collapsed loop keeps (0 for an interjection). */
export const LOOP_KEEP = 2;
/** The longest unit, in words. */
export const LOOP_MAX_UNIT_WORDS = 4;

/**
 * Interjection sounds, accent-stripped and lower-cased. A loop made only of
 * these is dropped instead of kept twice. Sounds, not words: "sí", "yes",
 * "no", "ok" are answers and are NOT here.
 */
const FILLERS = new Set([
  "ah", "aah", "ahh", "oh", "ooh", "ohh", "uh", "uhh", "um", "umm", "uhm", "eh", "ehh", "er", "erm",
  "em", "mm", "mmm", "mmmm", "hm", "hmm", "hmmm", "mhm", "mmhm", "huh", "aha", "aja", "ay", "uy", "ha",
  "呃", "嗯", "啊", "哦"
]);

/** TAOS_STT_LOOP_COLLAPSE=0 turns it off. Anything else is on. */
export function loopCollapseEnabled(raw: string | undefined = process.env.TAOS_STT_LOOP_COLLAPSE): boolean {
  return (raw ?? "").trim() !== "0";
}

interface Word {
  /** Comparison key: NFKD, accents stripped, lower-cased. */
  key: string;
  start: number;
  end: number;
  digit: boolean;
}

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

function wordsOf(text: string): Word[] {
  const out: Word[] = [];
  for (const m of text.matchAll(WORD)) {
    const raw = m[0];
    out.push({
      key: raw.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase(),
      start: m.index,
      end: m.index + raw.length,
      digit: /\p{N}/u.test(raw)
    });
  }
  return out;
}

/** How many times the n-word unit at `i` repeats back to back, counting itself. */
function repeatsAt(words: Word[], i: number, n: number): number {
  let k = 1;
  for (let at = i + n; at + n <= words.length; at += n, k += 1) {
    for (let j = 0; j < n; j += 1) {
      if (words[at + j].key !== words[i + j].key) return k;
    }
  }
  return k;
}

export interface LoopCollapse {
  /** The transcript with every loop collapsed; the input itself when none was found. */
  text: string;
  /** How many loops were found. */
  runs: number;
  /** How many words were removed in total — the `n=` on the log line. */
  removed: number;
  /** How many of the loops were interjection-only and removed whole. */
  dropped: number;
}

/**
 * Find and collapse runaway repetition. Returns the input unchanged (same
 * string) when there is none — which is nearly always.
 */
export function collapseLoops(text: string): LoopCollapse {
  const words = wordsOf(text);
  let out = "";
  let cursor = 0;
  let runs = 0;
  let removed = 0;
  let dropped = 0;
  let i = 0;
  while (i < words.length) {
    // The unit that covers the most words from here; the shortest on a tie,
    // so "ah ah ah ah ah ah" is six "ah", not three "ah ah".
    let unit = 0;
    let repeats = 0;
    for (let n = 1; n <= LOOP_MAX_UNIT_WORDS && i + n * LOOP_MIN_REPEATS <= words.length; n += 1) {
      const k = repeatsAt(words, i, n);
      if (k >= LOOP_MIN_REPEATS && k * n > unit * repeats) {
        unit = n;
        repeats = k;
      }
    }
    const span = words.slice(i, i + unit);
    if (!unit || span.some((w) => w.digit)) {
      i += 1;
      continue;
    }
    let last = i + unit * repeats; // first word after the run
    // A loop cut off mid-unit by the end of the transcript ("… thank you.
    // Thank") — the fragment is part of the loop.
    const tail = words.length - last;
    if (tail > 0 && tail < unit && words.slice(last).every((w, j) => w.key === span[j].key)) last = words.length;
    const filler = span.every((w) => FILLERS.has(w.key));
    const keepWords = filler ? 0 : unit * LOOP_KEEP;
    // Keep: everything up to the run, then its first `keepWords` words as
    // written, with the punctuation that followed them ("Yes. Yes."). Resume
    // at the whitespace after the run's last word, so that word's own
    // punctuation is not kept a second time.
    const next = last < words.length ? words[last].start : text.length;
    out += text.slice(cursor, words[i].start);
    if (keepWords > 0) {
      out += text.slice(words[i].start, words[i + keepWords].start).replace(/[\s¡¿"“«(\[]+$/u, "");
      const gap = text.slice(words[last - 1].end, next).search(/\s/);
      cursor = gap >= 0 ? words[last - 1].end + gap : next;
    } else {
      // Nothing of the run stays, so neither does its punctuation — nor an
      // opening mark that belonged to it ("… coche. ¡Ah! ¡Ah! …").
      cursor = next;
      out = out.replace(/[¡¿"“«(\[]+$/u, "");
    }
    runs += 1;
    removed += last - i - keepWords;
    if (filler) dropped += 1;
    i = last;
  }
  if (runs === 0) return { text, runs: 0, removed: 0, dropped: 0 };
  out += text.slice(cursor);
  const cleaned = out.replace(/[ \t]{2,}/g, " ").trim();
  // What is left may be punctuation alone ("¡" from a transcript that was
  // only the loop): that is nothing.
  return { text: /[\p{L}\p{N}]/u.test(cleaned) ? cleaned : "", runs, removed, dropped };
}

/** One log line for a collapse. Numbers only — never the words. */
export function loopLogLine(model: string, c: LoopCollapse, wordsLeft: number): string {
  return `[taos-stt] loop_collapsed n=${c.removed} runs=${c.runs} dropped=${c.dropped} words_left=${wordsLeft} model=${model}`;
}
