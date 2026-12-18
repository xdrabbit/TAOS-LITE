// @vitest-environment jsdom
// /games (2026-12-18): Word Shot and See It, Say It, ported from Tom's two
// artifact pages. This pins the rules he played and called a go — Word Shot as
// a speed challenge ("How fast can you get the words?"): the clock counts up,
// every miss adds two seconds; See It, Say It as a 60-second spoken round —
// plus the founders-only gate, so a refactor cannot quietly show the games to
// customers before NEXT_PUBLIC_ENABLE_GAMES is set.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  WORD_PAIRS,
  WORD_SHOT_MISS_PENALTY_MS,
  answerMatches,
  cardFor,
  choicesFor,
  formatSeconds,
  normalizeAnswer,
  seeSayMultiplier,
  seeSayPoints,
  wordShotBestKey,
  wordShotPace,
  wordShotTime,
  wordsPerMinute
} from "@/lib/games/words";
import { gamesEnabled, gamesVisibleTo, HELD_BACK_V1 } from "@/lib/release";

vi.mock("next/navigation", () => ({
  usePathname: () => "/games",
  useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams()
}));

const TOM = "xdrabbit@gmail.com";
const LIZ = "lizmariett@gmail.com";
const ORIGINAL = process.env.NEXT_PUBLIC_ENABLE_GAMES;

function read(path: string): string {
  // Relative to the repo root (vitest's cwd): under jsdom import.meta.url is
  // not a file URL, so the usual new URL(..., import.meta.url) misses.
  return readFileSync(path, "utf8");
}

afterEach(() => {
  cleanup();
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_ENABLE_GAMES;
  else process.env.NEXT_PUBLIC_ENABLE_GAMES = ORIGINAL;
});

describe("the gate — founders only, and the flag is off", () => {
  it("is off by default and for anything that is not an explicit opt-in", () => {
    delete process.env.NEXT_PUBLIC_ENABLE_GAMES;
    expect(gamesEnabled()).toBe(false);
    for (const value of ["", "0", "no", "false", "on"]) {
      process.env.NEXT_PUBLIC_ENABLE_GAMES = value;
      expect(gamesEnabled()).toBe(false);
    }
    for (const value of ["1", "true", " TRUE "]) {
      process.env.NEXT_PUBLIC_ENABLE_GAMES = value;
      expect(gamesEnabled()).toBe(true);
    }
  });

  it("lets both founders in with the flag off, and nobody else", () => {
    delete process.env.NEXT_PUBLIC_ENABLE_GAMES;
    expect(gamesVisibleTo(TOM)).toBe(true);
    expect(gamesVisibleTo(LIZ)).toBe(true);
    expect(gamesVisibleTo("customer@example.com")).toBe(false);
    expect(gamesVisibleTo(null)).toBe(false);
  });

  it("is asked by the page and the nav tile, and leaves HELD_BACK_V1 alone", () => {
    expect(read("lib/release.ts")).toContain("process.env.NEXT_PUBLIC_ENABLE_GAMES");
    expect(read("app/games/page.tsx")).toContain('<FounderGate publicRelease={gamesEnabled()} deny="home">');
    expect(read("components/TranslatorShell.tsx")).toContain("const gamesVisible = gamesEnabled() || founder;");
    expect(read("components/TranslatorShell.tsx")).toContain("{gamesVisible ? (");
    expect([...HELD_BACK_V1]).toEqual(["call", "fast", "video"]);
  });
});

describe("the word list", () => {
  it("keeps the phrases the games were built around", () => {
    const es = WORD_PAIRS.map((p) => p.es);
    for (const word of ["déjame ver", "recuerdo", "arrepentido"]) expect(es).toContain(word);
  });

  it("never repeats a Spanish or an English answer, so a target is never ambiguous", () => {
    expect(new Set(WORD_PAIRS.map((p) => p.es)).size).toBe(WORD_PAIRS.length);
    expect(new Set(WORD_PAIRS.map((p) => p.en)).size).toBe(WORD_PAIRS.length);
  });
});

describe("Word Shot", () => {
  it("floats four distinct targets, exactly one of them right, in the answer's language", () => {
    for (let i = 0; i < WORD_PAIRS.length; i++) {
      for (const dir of ["es", "en"] as const) {
        const card = cardFor(i, dir);
        const choices = choicesFor(card);
        expect(choices).toHaveLength(4);
        expect(new Set(choices.map((c) => c.text)).size).toBe(4);
        expect(choices.filter((c) => c.correct).map((c) => c.text)).toEqual([card.answer]);
        const pool = new Set(WORD_PAIRS.map((p) => (dir === "es" ? p.en : p.es)));
        for (const c of choices) expect(pool.has(c.text)).toBe(true);
      }
    }
  });

  it("is a speed challenge: wall time plus two seconds a miss", () => {
    expect(WORD_SHOT_MISS_PENALTY_MS).toBe(2000);
    expect(wordShotTime(30_000, 0)).toBe(30_000);
    expect(wordShotTime(30_000, 3)).toBe(36_000);
  });

  it("calls the pace against your best from the time per word so far", () => {
    expect(wordShotPace(10_000, 5, 20, 50_000)).toBe("ahead"); // 40s projected
    expect(wordShotPace(15_000, 5, 20, 50_000)).toBe("behind"); // 60s projected
    expect(wordShotPace(10_000, 0, 20, 50_000)).toBeNull();
    expect(wordShotPace(10_000, 5, 20, 0)).toBeNull();
  });

  it("prints time, words a minute and the best key the way the artifact did", () => {
    expect(formatSeconds(12_345)).toBe("12.3s");
    expect(wordsPerMinute(20, 40_000)).toBe(30);
    expect(wordsPerMinute(20, 0)).toBeNull();
    expect(wordShotBestKey("mix", 20)).toBe("taosWordShotTime:mix-20");
  });
});

describe("See It, Say It", () => {
  it("scores 100 for a right answer plus up to 100 for speed, times the streak's multiplier", () => {
    expect(seeSayPoints(1, 0)).toBe(200);
    expect(seeSayPoints(8, 0)).toBe(100);
    expect(seeSayPoints(5, 0)).toBe(150);
    expect(seeSayPoints(1, 3)).toBe(400);
    expect(seeSayMultiplier(0)).toBe(1);
    expect(seeSayMultiplier(3)).toBe(2);
    expect(seeSayMultiplier(99)).toBe(4);
  });

  it("hears an answer however the keyboard's mic spells it", () => {
    expect(normalizeAnswer("¿Cómo estás?")).toBe("como estas");
    expect(normalizeAnswer("The Dog.")).toBe("dog");
    expect(answerMatches("El perro.", cardFor(WORD_PAIRS.findIndex((p) => p.es === "el perro"), "en").accepts)).toBe(true);
    expect(answerMatches("um, the kitchen", ["the kitchen"])).toBe(true);
    expect(answerMatches("I am hungry", ["I'm hungry"])).toBe(true);
    expect(answerMatches("quizás", cardFor(WORD_PAIRS.findIndex((p) => p.es === "tal vez"), "en").accepts)).toBe(true);
  });

  it("does not count a near miss or an empty box", () => {
    expect(answerMatches("", ["hello"])).toBe(false);
    expect(answerMatches("hell", ["hello"])).toBe(false);
    expect(answerMatches("the", ["the dog"])).toBe(false);
  });
});

describe("the screen", () => {
  async function mount(): Promise<HTMLElement> {
    const { GamesShell } = await import("@/components/GamesShell");
    const { container } = render(createElement(GamesShell));
    await act(async () => {});
    return container;
  }

  it("offers both games, and Word Shot's right target counts a hit", async () => {
    const container = await mount();
    expect(container.querySelector('[data-games-pick="word-shot"]')).not.toBeNull();
    expect(container.querySelector('[data-games-pick="see-say"]')).not.toBeNull();

    fireEvent.click(container.querySelector('[data-games-pick="word-shot"]')!);
    fireEvent.click(container.querySelector("[data-game-start]")!);
    const targets = container.querySelectorAll("[data-game-target]");
    expect(targets).toHaveLength(4);
    fireEvent.click(container.querySelector('[data-game-target="right"]')!);
    expect(container.textContent).toContain("1/20");
  });

  it("See It, Say It counts a typed answer the moment it lands", async () => {
    const container = await mount();
    fireEvent.click(container.querySelector('[data-games-pick="see-say"]')!);
    fireEvent.click(container.querySelector("[data-game-start]")!);
    const prompt = container.querySelector("[data-game-prompt]")!.textContent!;
    const pair = WORD_PAIRS.find((p) => p.es === prompt)!;
    expect(pair).toBeTruthy(); // ES → EN is the default direction
    fireEvent.change(container.querySelector("input")!, { target: { value: pair.en } });
    expect(Number(container.querySelector("[data-game-score]")!.textContent)).toBeGreaterThan(0);
  });
});
