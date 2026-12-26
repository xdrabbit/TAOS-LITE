// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gravityLesson, checkSentence, wordTiles } from "@/lib/gravity/lesson";
import {
  advanceGravity,
  freshGravity,
  gravityStorageKey,
  readGravity,
  saveGravity,
  submitGravity,
} from "@/lib/gravity/progress";
import { getTutorModule } from "@/lib/tutor/modules";
import { gravityEnabled } from "@/lib/release";

describe("Gravity's curated lesson and isolated progress", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
  });
  it.each(["en-es", "es-en"] as const)(
    "adapts %s to the existing intent with language-specific patterns",
    (direction) => {
      const l = gravityLesson(direction);
      expect(getTutorModule(l.moduleId)?.id).toBe("needs-wants");
      expect(l.challenges).toHaveLength(5);
      expect(l.target).not.toBe(l.learner);
      expect(l.audio).toBeUndefined();
      for (const c of l.challenges) {
        expect(checkSentence(c, ` ¡${c.phrase.target.toUpperCase()}! `)).toBe(
          true,
        );
        expect(
          checkSentence(c, c.phrase.target.split(" ").reverse().join(" ")),
        ).toBe(false);
        expect(checkSentence(c, c.phrase.meaning)).toBe(false);
        expect(wordTiles(c).length).toBeGreaterThanOrEqual(
          c.phrase.target.split(" ").length,
        );
      }
    },
  );
  it("accepts defined alternatives, but never loses the need/want/have-to distinction", () => {
    const l = gravityLesson("en-es");
    expect(checkSentence(l.challenges[0], "Yo quiero aprender español.")).toBe(
      true,
    );
    expect(checkSentence(l.challenges[1], "Quiero aprender español")).toBe(
      false,
    );
    expect(
      checkSentence(
        gravityLesson("es-en").challenges[0],
        "I want to learn English",
      ),
    ).toBe(true);
  });
  it("requires a correct answer before advancing, deduplicates submissions and preserves retries", () => {
    const l = gravityLesson("en-es");
    const p = freshGravity();
    expect(advanceGravity(p, l)).toBe(p);
    expect(submitGravity(p, l)).toBe(p);
    const wrong = submitGravity({ ...p, selected: [0] }, l);
    expect(wrong.result).toBe("incorrect");
    expect(advanceGravity(wrong, l)).toBe(wrong);
    expect(submitGravity(wrong, l)).toBe(wrong);
    const words = wordTiles(l.challenges[0]);
    const selected = l.challenges[0].phrase.target
      .split(" ")
      .map((word) => words.indexOf(word));
    const right = submitGravity({ ...wrong, selected, result: null }, l);
    expect(right.result).toBe("correct");
    expect(right.attempts).toBe(2);
    expect(submitGravity(right, l)).toBe(right);
    expect(advanceGravity(right, l)).toMatchObject({
      round: 1,
      result: null,
      selected: [],
    });
  });
  it("isolates accounts, direction, lesson and version; resumes state and tolerates corrupt/blocked storage", () => {
    const l = gravityLesson("en-es"),
      key = gravityStorageKey("a", l);
    for (const other of [
      gravityStorageKey("b", l),
      gravityStorageKey("a", gravityLesson("es-en")),
      gravityStorageKey("a", { ...l, version: 2 }),
      gravityStorageKey("a", { ...l, id: "other" }),
    ])
      expect(other).not.toBe(key);
    const p = { ...freshGravity(), selected: [1], attempts: 1 };
    saveGravity(key, p);
    expect(readGravity(key, l)).toEqual(p);
    for (const value of [
      "oops",
      JSON.stringify({ ...p, round: 99 }),
      JSON.stringify({ ...p, selected: [1, 1] }),
      JSON.stringify({ ...p, selected: [999] }),
      JSON.stringify({ ...p, result: "correct" }),
    ]) {
      localStorage.setItem(key, value);
      expect(readGravity(key, l)).toEqual(freshGravity());
    }
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw Error("private");
      });
    expect(saveGravity(key, p)).toBe(false);
    spy.mockRestore();
  });
  it("is default off, and accepts only the existing explicit flag forms", () => {
    for (const value of ["", "0", "false", "yes"]) {
      vi.stubEnv("NEXT_PUBLIC_ENABLE_GRAVITY", value);
      expect(gravityEnabled()).toBe(false);
    }
    for (const value of ["1", "true", " TRUE "]) {
      vi.stubEnv("NEXT_PUBLIC_ENABLE_GRAVITY", value);
      expect(gravityEnabled()).toBe(true);
    }
  });
});
