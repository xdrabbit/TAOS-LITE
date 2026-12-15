import {
  checkSentence,
  normalizeSentence,
  wordTiles,
  type GravityLesson,
} from "./lesson";

export interface GravityProgress {
  round: number;
  selected: number[];
  draft: string;
  result: "correct" | "incorrect" | null;
  attempts: number;
  lastSubmission: string | null;
}
export const freshGravity = (): GravityProgress => ({
  round: 0,
  selected: [],
  draft: "",
  result: null,
  attempts: 0,
  lastSubmission: null,
});
export function gravityStorageKey(
  userId: string,
  lesson: GravityLesson,
): string {
  return `taos.gravity.v1:${encodeURIComponent(userId)}:${lesson.id}:${lesson.direction}:content-${lesson.version}`;
}
export function answerFor(p: GravityProgress, lesson: GravityLesson): string {
  return p.round < 3
    ? p.selected.map((i) => wordTiles(lesson.challenges[p.round])[i]).join(" ")
    : p.draft;
}
export function submitGravity(
  p: GravityProgress,
  lesson: GravityLesson,
): GravityProgress {
  const challenge = lesson.challenges[p.round];
  if (!challenge || p.result === "correct") return p;
  const answer = answerFor(p, lesson);
  const normalized = normalizeSentence(answer);
  if (!normalized || p.lastSubmission === normalized) return p;
  return {
    ...p,
    attempts: p.attempts + 1,
    lastSubmission: normalized,
    result: checkSentence(challenge, answer) ? "correct" : "incorrect",
  };
}
export function advanceGravity(
  p: GravityProgress,
  lesson: GravityLesson,
): GravityProgress {
  if (p.result !== "correct" || p.round >= lesson.challenges.length) return p;
  return { ...freshGravity(), round: p.round + 1, attempts: p.attempts };
}
export function readGravity(
  key: string,
  lesson: GravityLesson,
): GravityProgress {
  try {
    const p = JSON.parse(
      window.localStorage.getItem(key) ?? "null",
    ) as GravityProgress | null;
    if (
      !p ||
      !Number.isInteger(p.round) ||
      p.round < 0 ||
      p.round > lesson.challenges.length ||
      !Number.isInteger(p.attempts) ||
      p.attempts < 0 ||
      p.attempts > 100000 ||
      typeof p.draft !== "string" ||
      p.draft.length > 300 ||
      ![null, "correct", "incorrect"].includes(p.result) ||
      !(p.lastSubmission === null || typeof p.lastSubmission === "string") ||
      !Array.isArray(p.selected) ||
      new Set(p.selected).size !== p.selected.length
    )
      return freshGravity();
    const tiles = lesson.challenges[p.round]
      ? wordTiles(lesson.challenges[p.round])
      : [];
    if (
      p.selected.some((i) => !Number.isInteger(i) || i < 0 || i >= tiles.length)
    )
      return freshGravity();
    // Stored preview results are convenience data, never certified progress.
    if (
      p.result === "correct" &&
      p.round < lesson.challenges.length &&
      !checkSentence(lesson.challenges[p.round], answerFor(p, lesson))
    )
      return freshGravity();
    return p;
  } catch {
    return freshGravity();
  }
}
export function saveGravity(key: string, p: GravityProgress): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
