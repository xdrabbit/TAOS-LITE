// The word list and the pure rules behind /games (2026-12-18).
//
// Both games started life as Claude artifact pages Tom played on his phone:
// TAOS Word Shot (tap the right translation, against the clock) and TAOS See
// It, Say It (say the translation out loud). They are ported here unchanged in
// rules and words; only the UI moved into React. Everything a game decides —
// which four targets to float, whether what you said counts, what a run's
// time or a round's score is — lives in this file so tests/games.test.ts can
// pin it without mounting a screen.
//
// The list is the built-in starter deck. Loading each day's words from your
// own TAOS conversations (or Liz's daily phrases) is the next step, and is
// deliberately NOT in this file yet (ENHANCEMENTS.md).

/** One card: Spanish, English, and the other answers either side accepts. */
export interface WordPair {
  es: string;
  en: string;
  /** Other Spanish answers that count when the prompt is English. */
  esAlt: readonly string[];
  /** Other English answers that count when the prompt is Spanish. */
  enAlt: readonly string[];
}

function p(es: string, en: string, esAlt: string[] = [], enAlt: string[] = []): WordPair {
  return { es, en, esAlt, enAlt };
}

export const WORD_PAIRS: readonly WordPair[] = [
  p("hola", "hello", [], ["hi"]),
  p("gracias", "thank you", [], ["thanks"]),
  p("de nada", "you're welcome", [], ["no problem"]),
  p("por favor", "please"),
  p("lo siento", "I'm sorry", ["perdón", "disculpa"], ["sorry"]),
  p("déjame ver", "let me see", [], ["let me look"]),
  p("recuerdo", "memory", [], ["souvenir", "i remember"]),
  p("arrepentido", "regretful", [], ["sorry", "remorseful", "repentant"]),
  p("¿cómo estás?", "how are you?", ["cómo está", "qué tal"], ["how are you doing", "how's it going"]),
  p("¿qué hora es?", "what time is it?", [], ["what's the time"]),
  p("tengo hambre", "I'm hungry", [], ["hungry"]),
  p("tengo sueño", "I'm sleepy", [], ["i'm tired", "sleepy"]),
  p("tengo frío", "I'm cold", [], ["cold"]),
  p("la cocina", "the kitchen"),
  p("el desayuno", "breakfast"),
  p("la cena", "dinner", [], ["supper"]),
  p("mañana", "tomorrow", [], ["morning"]),
  p("ayer", "yesterday"),
  p("hoy", "today"),
  p("la semana", "the week"),
  p("todavía no", "not yet", ["aún no"]),
  p("ya voy", "I'm coming", [], ["coming", "i'm on my way"]),
  p("¿me ayudas?", "can you help me?", ["me puedes ayudar", "ayúdame"], ["help me", "will you help me"]),
  p("no entiendo", "I don't understand", ["no comprendo"]),
  p("más despacio", "more slowly", ["más lento"], ["slower", "slow down"]),
  p("otra vez", "again", ["de nuevo"], ["one more time"]),
  p("me encanta", "I love it", [], ["i love that"]),
  p("qué bonito", "how beautiful", ["qué lindo", "qué hermoso"], ["how pretty", "how nice", "so pretty"]),
  p("ten cuidado", "be careful", ["cuidado"], ["careful"]),
  p("nos vemos", "see you", ["hasta luego"], ["see you later", "see ya"]),
  p("la llave", "the key"),
  p("el dinero", "the money"),
  p("el trabajo", "the job", [], ["work", "the work"]),
  p("cansado", "tired", ["cansada"]),
  p("feliz", "happy", ["contento", "contenta"]),
  p("enojado", "angry", ["enojada", "enfadado"], ["mad"]),
  p("el perro", "the dog"),
  p("la tienda", "the store", [], ["the shop"]),
  p("cerca", "near", [], ["close", "nearby"]),
  p("lejos", "far", [], ["far away"]),
  p("¿cuánto cuesta?", "how much is it?", ["cuánto es"], ["how much does it cost", "how much"]),
  p("tal vez", "maybe", ["quizás", "quizá", "a lo mejor"], ["perhaps"]),
  p("claro que sí", "of course", ["claro", "por supuesto"], ["sure"]),
  p("a veces", "sometimes"),
  p("siempre", "always"),
  p("nunca", "never", ["jamás"])
];

/**
 * Which way a game runs. "es" shows Spanish and wants English back, "en"
 * shows English and wants Spanish, "mix" flips a coin per card.
 */
export type GameMode = "es" | "en" | "mix";
export const GAME_MODES: readonly GameMode[] = ["es", "en", "mix"];

export function isGameMode(value: unknown): value is GameMode {
  return value === "es" || value === "en" || value === "mix";
}

/** The direction of one card once "mix" has been resolved. */
export type CardDirection = "es" | "en";

export function cardDirection(mode: GameMode, random: () => number = Math.random): CardDirection {
  if (mode === "mix") return random() < 0.5 ? "es" : "en";
  return mode;
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A fresh deck: every card once, in a random order. */
export function freshDeck(random: () => number = Math.random): number[] {
  return shuffle(
    WORD_PAIRS.map((_, i) => i),
    random
  );
}

export interface Card {
  index: number;
  dir: CardDirection;
  prompt: string;
  answer: string;
  /** The language the answer is in, for the keyboard's mic and read-aloud. */
  answerLang: "es" | "en";
  /** Every answer that counts when it is said or typed (See It, Say It). */
  accepts: string[];
}

export function cardFor(index: number, dir: CardDirection): Card {
  const pair = WORD_PAIRS[index];
  return dir === "es"
    ? { index, dir, prompt: pair.es, answer: pair.en, answerLang: "en", accepts: [pair.en, ...pair.enAlt] }
    : { index, dir, prompt: pair.en, answer: pair.es, answerLang: "es", accepts: [pair.es, ...pair.esAlt] };
}

export interface Choice {
  text: string;
  correct: boolean;
}

/**
 * Word Shot's four targets: the right answer plus three others in the same
 * language, never the same text twice, shuffled.
 */
export function choicesFor(card: Card, random: () => number = Math.random, count = 4): Choice[] {
  const used = new Set<string>([card.answer]);
  const out: Choice[] = [{ text: card.answer, correct: true }];
  const others = shuffle(
    WORD_PAIRS.map((_, i) => i).filter((i) => i !== card.index),
    random
  );
  for (const i of others) {
    if (out.length >= count) break;
    const text = card.dir === "es" ? WORD_PAIRS[i].en : WORD_PAIRS[i].es;
    if (used.has(text)) continue;
    used.add(text);
    out.push({ text, correct: false });
  }
  return shuffle(out, random);
}

// ── Word Shot: a speed challenge ──────────────────────────────────────────
// Tom, 2026-12-18: "How fast can you get the words?" The clock counts up
// until you clear the goal; every miss adds two seconds. Time is the score.

export const WORD_SHOT_GOALS = [10, 20, 30] as const;
export type WordShotGoal = (typeof WORD_SHOT_GOALS)[number];
export const DEFAULT_WORD_SHOT_GOAL: WordShotGoal = 20;
export const WORD_SHOT_MISS_PENALTY_MS = 2000;

/** A run's final time: wall time plus two seconds a miss. */
export function wordShotTime(elapsedMs: number, misses: number): number {
  return Math.max(0, elapsedMs) + misses * WORD_SHOT_MISS_PENALTY_MS;
}

/** Ahead of or behind your best, projected from the pace so far. */
export function wordShotPace(
  elapsedMs: number,
  hits: number,
  goal: number,
  bestMs: number
): "ahead" | "behind" | null {
  if (!bestMs || hits <= 0) return null;
  return (elapsedMs / hits) * goal <= bestMs ? "ahead" : "behind";
}

export function wordsPerMinute(words: number, totalMs: number): number | null {
  if (totalMs <= 0) return null;
  return Math.round((words / (totalMs / 1000)) * 60);
}

/** Seconds with one decimal, the way both games print time: "12.3s". */
export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

/** Where a best time is kept on this phone, one per direction and goal. */
export function wordShotBestKey(mode: GameMode, goal: number): string {
  return `taosWordShotTime:${mode}-${goal}`;
}

// ── See It, Say It ────────────────────────────────────────────────────────
// A word shows up; say its translation out loud (the keyboard's mic on an
// iPhone) or type it. Sixty seconds. Faster answers earn more, and every
// three in a row raises the multiplier, up to x4.

export const SEE_SAY_ROUND_MS = 60_000;
export const SEE_SAY_BEST_KEY = "taosSeeSayBest";
export const SEE_SAY_MODE_KEY = "taosSeeSayMode";

export function seeSayMultiplier(streak: number): number {
  return Math.min(4, 1 + Math.floor(Math.max(0, streak) / 3));
}

/**
 * Points for one right answer: 100 for getting it, up to 100 more for speed
 * (full marks inside two seconds, none after eight), times the multiplier
 * the streak had BEFORE this answer.
 */
export function seeSayPoints(seconds: number, streakBefore: number): number {
  const speed = Math.max(0, Math.min(100, Math.round((100 * (8 - seconds)) / 6)));
  return (100 + speed) * seeSayMultiplier(streakBefore);
}

const ARTICLES = new Set(["the", "a", "an", "el", "la", "los", "las", "un", "una", "to"]);
const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bi'm\b/g, "i am"],
  [/\byou're\b/g, "you are"],
  [/\bdon't\b/g, "do not"],
  [/\bwhat's\b/g, "what is"],
  [/\bhow's\b/g, "how is"],
  [/\bit's\b/g, "it is"],
  [/\blet's\b/g, "let us"]
];

/**
 * Fold an answer down to what matters: lower case, no accents, no
 * punctuation, contractions spelled out, and no articles — so "El perro."
 * from the keyboard's mic matches "the dog" and "perro" alike.
 */
export function normalizeAnswer(text: string): string {
  let s = String(text)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  for (const [pattern, value] of CONTRACTIONS) s = s.replace(pattern, value);
  s = s
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/'/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s
    .split(" ")
    .filter((w) => w && !ARTICLES.has(w))
    .join(" ");
}

/**
 * Does what was said (or typed) count? Any accepted answer appearing as whole
 * words anywhere in it counts, so "um, the kitchen" is a hit.
 */
export function answerMatches(said: string, accepts: readonly string[]): boolean {
  const heard = normalizeAnswer(said);
  if (!heard) return false;
  const padded = ` ${heard} `;
  return accepts.some((a) => {
    const n = normalizeAnswer(a);
    return n !== "" && padded.includes(` ${n} `);
  });
}

/** Read a stored whole number, or 0 when there is none or storage is off. */
export function readStoredNumber(key: string): number {
  try {
    const value = parseInt(window.localStorage.getItem(key) ?? "0", 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function storeNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(Math.round(value)));
  } catch {
    // Private mode or storage off: the best just isn't kept.
  }
}
