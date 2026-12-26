import type { LessonPhrase } from "@/lib/tutor/lesson";
import type { TutorModuleId } from "@/lib/tutor/modules";

export type GravityDirection = "en-es" | "es-en";
export interface GravityChallenge {
  id: string;
  phrase: LessonPhrase;
  alternatives: readonly string[];
  pattern: string;
}
export interface GravityLesson {
  id: string;
  moduleId: TutorModuleId;
  version: number;
  direction: GravityDirection;
  target: "es" | "en";
  learner: "en" | "es";
  challenges: readonly GravityChallenge[];
  /** Original generic practice verse; no provider recording or lyrics. */
  lyrics: readonly { en: string; es: string }[];
  audio?: { src: string; permission: string };
}
const lines = [
  { en: "I want to learn Spanish", es: "Quiero aprender español" },
  { en: "I need to learn Spanish", es: "Necesito aprender español" },
  { en: "I have to learn Spanish", es: "Tengo que aprender español" },
] as const;

/** Language-specific realizations of the existing needs-wants intent, not a new curriculum. */
export function gravityLesson(direction: GravityDirection): GravityLesson {
  const es = direction === "en-es";
  const reverse = lines.map(({ en, es: spanish }) => ({
    en: en.replace("Spanish", "English"),
    es: spanish.replace("español", "inglés"),
  }));
  const practice = es ? lines : reverse;
  const make = (
    id: string,
    en: string,
    spanish: string,
    index: number,
  ): GravityChallenge => ({
    id,
    phrase: {
      move: "request",
      target: es ? spanish : en,
      meaning: es ? en : spanish,
    },
    alternatives: es
      ? [`Yo ${spanish[0].toLowerCase()}${spanish.slice(1)}`]
      : [],
    pattern: es
      ? [
          "Quiero + infinitivo",
          "Necesito + infinitivo",
          "Tengo que + infinitivo",
        ][index]
      : ["I want to + verb", "I need to + verb", "I have to + verb"][index],
  });
  return {
    id: "needs-wants.learn-language",
    moduleId: "needs-wants",
    version: 1,
    direction,
    target: es ? "es" : "en",
    learner: es ? "en" : "es",
    challenges: [
      ...practice.map((line, i) =>
        make(["want", "need", "have-to"][i], line.en, line.es, i),
      ),
      make("recall", practice[0].en, practice[0].es, 0),
      make(
        "transfer",
        "I need to practice every day",
        "Necesito practicar cada día",
        1,
      ),
    ],
    lyrics: practice,
  };
}
export function normalizeSentence(text: string): string {
  return text
    .normalize("NFC")
    .toLocaleLowerCase()
    .replace(/[.,!?¡¿;:]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function checkSentence(
  challenge: GravityChallenge,
  answer: string,
): boolean {
  const normalized = normalizeSentence(answer);
  return [challenge.phrase.target, ...challenge.alternatives].some(
    (valid) => normalizeSentence(valid) === normalized,
  );
}
export function wordTiles(challenge: GravityChallenge): string[] {
  const words = challenge.phrase.target.split(" ");
  if (challenge.alternatives.length) words.push("Yo");
  // Stable scrambled order survives reload, including repeated word occurrences.
  return words
    .filter((_, i) => i % 2 === 1)
    .reverse()
    .concat(words.filter((_, i) => i % 2 === 0).reverse());
}
