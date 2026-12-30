import { gravityLesson, type GravityDirection, type GravityLesson } from "./lesson";

export type GravitySession = "starter" | "past";
type Pair = { en: string; es: string };
export const pastDiscussion = {
  id: "life-conversations.past",
  title: { en: "What happened", es: "Lo que pasó" },
  songTitle: { en: "What You Told Me Yesterday", es: "Lo que me dijiste ayer" },
  passage: {
    en: "You told me last night that you were coming, but I didn't know what time. I was waiting and thinking about you. I wanted to tell you something, but I didn't realize you were busy. Now I understand what you told me yesterday.",
    es: "Me dijiste anoche que ibas a venir, pero no sabía a qué hora. Estaba esperando y pensando en ti. Te quería decir algo, pero no me di cuenta de que estabas ocupada. Ahora entiendo lo que me dijiste ayer.",
  },
  days: [
    { en: "You told me last night", es: "Me dijiste anoche" },
    { en: "You were going to come", es: "Ibas a venir" },
    { en: "But I didn't know", es: "Pero no sabía" },
    { en: "I was waiting", es: "Estaba esperando" },
    { en: "I wanted to tell you", es: "Te quería decir" },
    { en: "I didn't realize", es: "No me di cuenta" },
    { en: "What you told me yesterday", es: "Lo que me dijiste ayer" },
  ] satisfies readonly Pair[],
  lyrics: [
    { en: "You told me yesterday", es: "Me dijiste ayer" },
    { en: "I thought you were coming", es: "Pensé que ibas a venir" },
    { en: "I wanted to see you", es: "Quería verte" },
    { en: "But I didn't know", es: "Pero no sabía" },
    { en: "What happened?", es: "¿Qué pasó?" },
    { en: "You told me last night that you were coming", es: "Me dijiste anoche que ibas a venir" },
    { en: "I was waiting", es: "Estaba esperando" },
    { en: "I didn't realize", es: "No me di cuenta" },
    { en: "I told you", es: "Te dije" },
    { en: "You asked me", es: "Me preguntaste" },
    { en: "I asked you", es: "Te pregunté" },
  ] satisfies readonly Pair[],
} as const;

// Local calendar, Monday=0. The preview repeats one curated week until a
// versioned server-side curriculum is introduced.
export function discussionDay(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function sessionLesson(direction: GravityDirection, session: GravitySession): GravityLesson {
  if (session === "starter") return gravityLesson(direction);
  const spanish = direction === "en-es";
  const pairs = [
    { en: "You told me last night", es: "Me dijiste anoche" },
    { en: "I thought you were coming", es: "Pensé que ibas a venir" },
    { en: "I didn't know what time", es: "No sabía a qué hora" },
    { en: "You told me last night", es: "Me dijiste anoche" },
    { en: "You asked me yesterday", es: "Me preguntaste ayer" },
  ];
  const patterns = spanish
    ? ["Me + dijiste + tiempo", "Pensé que + imperfecto", "No sabía + pregunta indirecta", "", ""]
    : ["You told me + time", "I thought + past", "I didn't know + question word", "", ""];
  return {
    id: pastDiscussion.id,
    moduleId: "time-plans",
    version: 1,
    direction,
    target: spanish ? "es" : "en",
    learner: spanish ? "en" : "es",
    challenges: pairs.map((pair, i) => ({
      id: ["told", "thought", "time", "recall", "transfer"][i],
      phrase: { move: "past", target: spanish ? pair.es : pair.en, meaning: spanish ? pair.en : pair.es },
      alternatives: [],
      pattern: patterns[i],
    })),
    lyrics: pastDiscussion.lyrics,
  };
}

// Only approved Suno song-page URLs. Never commit account-specific links,
// provider credentials, or direct media URLs into this public repository.
export function approvedSongUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin === "https://suno.com" &&
      /^\/song\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.pathname) &&
      !url.username && !url.password && !url.search && !url.hash
      ? url.href : null;
  } catch { return null; }
}
