"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fill, type ChromeCopy } from "@/lib/chrome/copy";
import {
  DEFAULT_WORD_SHOT_GOAL,
  GAME_MODES,
  WORD_SHOT_GOALS,
  cardDirection,
  cardFor,
  choicesFor,
  formatSeconds,
  freshDeck,
  readStoredNumber,
  storeNumber,
  wordShotBestKey,
  wordShotPace,
  wordShotTime,
  wordsPerMinute,
  type Card,
  type Choice,
  type GameMode,
  type WordShotGoal
} from "@/lib/games/words";
import { makeBeeper } from "./sound";

// TAOS Word Shot — the speed challenge, ported from Tom's artifact page
// (2026-12-18). A word shows; four targets float; tap the right translation.
// The clock counts up until you clear the goal, and every miss adds two
// seconds. Best times are kept on this phone, one per direction and goal.
// The rules live in lib/games/words.ts; this file is only the screen.

type Screen = "start" | "play" | "end";

interface Feedback {
  idx: number;
  ok: boolean;
  pop: string;
}

interface Missed {
  prompt: string;
  answer: string;
}

export function WordShotGame({ c }: { c: ChromeCopy }): JSX.Element {
  const [screen, setScreen] = useState<Screen>("start");
  const [mode, setMode] = useState<GameMode>("es");
  const [goal, setGoal] = useState<WordShotGoal>(DEFAULT_WORD_SHOT_GOAL);
  const [sound, setSound] = useState(true);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [now, setNow] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [fastest, setFastest] = useState(0);
  const [missed, setMissed] = useState<Missed[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const deck = useRef<number[]>([]);
  const wordStart = useRef(0);
  const nextT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beeper = useMemo(() => makeBeeper(), []);
  const beep = useCallback(
    (f: number, s: number, t: OscillatorType, slide?: number) => {
      if (sound) beeper(f, s, t, slide);
    },
    [beeper, sound]
  );

  // The best for whichever direction and goal is picked, read from this phone.
  useEffect(() => {
    setBest(readStoredNumber(wordShotBestKey(mode, goal)));
  }, [mode, goal]);

  // The clock: ten frames a second while a run is on.
  useEffect(() => {
    if (screen !== "play") return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [screen]);

  useEffect(
    () => () => {
      if (nextT.current) clearTimeout(nextT.current);
    },
    []
  );

  const deal = useCallback(() => {
    if (deck.current.length === 0) deck.current = freshDeck();
    const index = deck.current.shift() as number;
    const next = cardFor(index, cardDirection(mode));
    setCard(next);
    setChoices(choicesFor(next));
    setFeedback(null);
    wordStart.current = Date.now();
  }, [mode]);

  const start = useCallback(() => {
    if (nextT.current) clearTimeout(nextT.current);
    const t = Date.now();
    deck.current = freshDeck();
    setHits(0);
    setMisses(0);
    setStreak(0);
    setFastest(0);
    setMissed([]);
    setNewBest(false);
    setStartAt(t);
    setNow(t);
    setFinalMs(0);
    setScreen("play");
    beep(660, 0.12, "square", 990);
    deal();
  }, [beep, deal]);

  const finish = useCallback(
    (endAt: number, missCount: number) => {
      const total = wordShotTime(endAt - startAt, missCount);
      const key = wordShotBestKey(mode, goal);
      const prev = readStoredNumber(key);
      const isBest = !prev || total < prev;
      if (isBest) {
        storeNumber(key, total);
        setBest(total);
      }
      setNewBest(isBest);
      setFinalMs(total);
      setNow(endAt);
      setFeedback(null);
      setScreen("end");
      beep(660, 0.12, "square", 1320);
      setTimeout(() => beep(990, 0.25, "square", 1760), 130);
    },
    [beep, goal, mode, startAt]
  );

  const shoot = (i: number) => {
    if (feedback || screen !== "play" || !card) return;
    const t = Date.now();
    const choice = choices[i];
    if (choice.correct) {
      const split = Math.max(1, t - wordStart.current);
      const total = hits + 1;
      setHits(total);
      setStreak((s) => s + 1);
      setFastest((f) => (f && f < split ? f : split));
      setNow(t);
      setFeedback({ idx: i, ok: true, pop: formatSeconds(split) });
      beep(880, 0.08, "square", 1320);
      nextT.current =
        total >= goal ? setTimeout(() => finish(t, misses), 250) : setTimeout(deal, 200);
    } else {
      const answer = card.answer;
      const prompt = card.prompt;
      setMissed((list) => list.filter((w) => w.prompt !== prompt).concat([{ prompt, answer }]));
      setMisses((m) => m + 1);
      setStreak(0);
      setNow(t);
      setFeedback({ idx: i, ok: false, pop: "+2s" });
      beep(180, 0.25, "sawtooth", 70);
      nextT.current = setTimeout(deal, 700);
    }
  };

  const quit = () => {
    if (nextT.current) clearTimeout(nextT.current);
    setFeedback(null);
    setScreen("start");
  };

  const elapsed = screen === "play" ? wordShotTime(now - startAt, misses) : finalMs;
  const modeLabel = (m: GameMode) =>
    m === "es" ? "ES → EN" : m === "en" ? "EN → ES" : c.gamesMixed;
  const pace = screen === "play" ? wordShotPace(elapsed, hits, goal, best) : null;
  const paceText = !best
    ? c.wordShotFirstRun
    : pace === "ahead"
      ? c.wordShotAhead
      : pace === "behind"
        ? c.wordShotBehind
        : fill(c.gamesBest, { value: formatSeconds(best) });

  if (screen === "start") {
    return (
      <section data-game="word-shot" className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="text-5xl font-bold leading-[0.95] tracking-tight text-[#FFF7F2]">
            WORD
            <br />
            SHOT
          </h2>
          <p className="text-base text-[#C9B8AE]">{fill(c.wordShotPitch, { goal })}</p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#C9B8AE]">
            {c.gamesDirection}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {GAME_MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`h-[52px] rounded-2xl border-2 text-sm font-bold tracking-wide ${
                  mode === m
                    ? "border-[#FF6A1A] bg-[#FF6A1A] text-[#140C09]"
                    : "border-[#4A2E22] bg-[#1F130E] text-[#FFF7F2]"
                }`}
              >
                {modeLabel(m)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#C9B8AE]">
            {c.wordShotWords}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {WORD_SHOT_GOALS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={goal === g}
                onClick={() => setGoal(g)}
                className={`h-11 rounded-2xl border-2 text-sm font-bold ${
                  goal === g
                    ? "border-[#FF6A1A] bg-[#FF6A1A] text-[#140C09]"
                    : "border-[#4A2E22] bg-[#1F130E] text-[#FFF7F2]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#C9B8AE]">
            {c.gamesHowToPlay}
          </div>
          {[c.wordShotStep1, c.wordShotStep2, fill(c.wordShotStep3, { goal })].map((step, i) => (
            <div key={step} className="flex gap-2.5 text-[15px] leading-snug text-[#FFF7F2]">
              <span className="font-mono text-[#FF8A3D]">0{i + 1}</span>
              <span>{step}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="font-mono text-sm text-[#C9B8AE]">
            {fill(c.gamesBest, { value: best ? formatSeconds(best) : "--" })}
          </div>
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => setSound((s) => !s)}
            className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3.5 text-sm text-[#FFF7F2]"
          >
            {sound ? c.gamesSoundOn : c.gamesSoundOff}
          </button>
        </div>

        <button
          type="button"
          data-game-start=""
          onClick={start}
          className="h-16 rounded-[18px] bg-[#FF6A1A] text-xl font-bold tracking-widest text-[#140C09] transition active:scale-[0.99]"
        >
          {fill(c.wordShotStart, { goal })}
        </button>
      </section>
    );
  }

  if (screen === "play") {
    return (
      <section data-game="word-shot" className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={quit}
            className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3 text-sm text-[#FFF7F2]"
          >
            {c.gamesQuit}
          </button>
          <div className="font-mono text-3xl font-bold tabular-nums text-[#FF6A1A]">
            {formatSeconds(elapsed)}
          </div>
          <div className="flex flex-col items-end font-mono">
            <span className="text-[10px] uppercase tracking-widest text-[#C9B8AE]">{c.wordShotWords}</span>
            <span className="text-xl font-bold text-[#FFF7F2]">
              {hits}/{goal}
            </span>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded bg-[#2B1A13]">
          <div
            className="h-1.5 rounded bg-[#FF6A1A] transition-[width]"
            style={{ width: `${Math.min(100, (hits / goal) * 100)}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-xs tracking-wide">
          <span className="text-[#C9B8AE]">{fill(c.gamesStreak, { value: streak })}</span>
          <span className={`font-bold ${pace === "behind" ? "text-[#C9B8AE]" : "text-[#FF8A3D]"}`}>
            {paceText}
          </span>
        </div>

        <div className="relative mt-1.5 flex min-h-[150px] flex-col items-center justify-center gap-2.5 rounded-[22px] border border-[#4A2E22] bg-[#1F130E] px-5 py-5 text-center">
          <div className="font-mono text-xs uppercase tracking-widest text-[#FF8A3D]">
            {card?.dir === "es" ? c.gamesSpanishToEnglish : c.gamesEnglishToSpanish}
          </div>
          <div data-game-prompt="" className="text-4xl font-bold leading-tight text-[#FFF7F2] [overflow-wrap:anywhere]">
            {card?.prompt}
          </div>
          {feedback ? (
            <div
              key={`${card?.index}-${feedback.idx}`}
              className={`games-pop absolute right-4 top-3 font-mono text-xl font-bold ${
                feedback.ok ? "text-[#FF8A3D]" : "text-[#FF5A4F]"
              }`}
            >
              {feedback.pop}
            </div>
          ) : null}
        </div>

        <div className="grid flex-1 grid-cols-2 content-center justify-items-center gap-x-3 gap-y-4 py-2">
          {choices.map((choice, i) => {
            let look = "border-[#FF6A1A] bg-[#241510] text-[#FFF7F2]";
            let extra = "";
            if (feedback) {
              if (i === feedback.idx && feedback.ok) look = "scale-110 border-[#FFF7F2] bg-[#FF6A1A] text-[#140C09]";
              else if (i === feedback.idx) {
                look = "border-[#FF5A4F] bg-[#3A1210] text-[#FFB3AD]";
                extra = "games-shake";
              } else if (choice.correct && !feedback.ok) look = "scale-105 border-[#FFF7F2] bg-[#2E1C14] text-[#FFF7F2]";
              else look = "border-[#FF6A1A] bg-[#241510] text-[#FFF7F2] opacity-30";
            }
            return (
              <div key={`${card?.index}-${choice.text}`} className="games-bob" style={{ animationDelay: `${-0.7 * i}s` }}>
                <button
                  type="button"
                  data-game-target={choice.correct ? "right" : "wrong"}
                  onClick={() => shoot(i)}
                  aria-label={choice.text}
                  className={`flex h-[148px] w-[148px] items-center justify-center rounded-full border-[3px] p-4 text-center text-base font-bold leading-tight shadow-[inset_0_0_0_10px_#140C09] transition ${look} ${extra}`}
                >
                  {choice.text}
                </button>
              </div>
            );
          })}
        </div>

        <div className="text-center font-mono text-[11px] uppercase tracking-widest text-[#8F7A6E]">
          {c.wordShotTapTarget}
        </div>
      </section>
    );
  }

  const wpm = wordsPerMinute(goal, finalMs);
  return (
    <section data-game="word-shot" className="flex flex-col gap-5">
      <div className="font-mono text-sm uppercase tracking-widest text-[#FF8A3D]">
        {fill(c.wordShotDone, { goal })} · {modeLabel(mode)}
      </div>
      <div className="flex flex-col gap-1.5">
        <div data-game-final="" className="text-6xl font-bold leading-none text-[#FFF7F2]">
          {formatSeconds(finalMs)}
        </div>
        <div className={`font-mono text-sm ${newBest ? "text-[#FF8A3D]" : "text-[#C9B8AE]"}`}>
          {newBest ? c.gamesNewBest : fill(c.gamesBest, { value: formatSeconds(best) })}
        </div>
        <div className="font-mono text-xs text-[#C9B8AE]">
          {misses
            ? fill(c.wordShotMisses, { count: misses, seconds: misses * 2 })
            : c.wordShotNoMisses}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          [c.wordShotPerWord, formatSeconds(finalMs / goal)],
          [c.wordShotPerMinute, wpm === null ? "--" : String(wpm)],
          [c.gamesFastest, fastest ? formatSeconds(fastest) : "--"]
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 rounded-2xl border border-[#4A2E22] bg-[#1F130E] p-3">
            <div className="font-mono text-[10px] uppercase tracking-wide text-[#C9B8AE]">{label}</div>
            <div className="text-xl font-bold text-[#FFF7F2]">{value}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <div className="font-mono text-[11px] uppercase tracking-widest text-[#C9B8AE]">
          {missed.length ? c.gamesWordsToPractice : c.wordShotCleanRun}
        </div>
        {missed.slice(-5).map((w) => (
          <div key={w.prompt} className="flex justify-between gap-3 rounded-xl bg-[#1F130E] px-3 py-2.5 text-[15px]">
            <span className="font-bold text-[#FFF7F2]">{w.prompt}</span>
            <span className="text-right text-[#FF8A3D]">{w.answer}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setScreen("start")}
          className="h-[60px] rounded-2xl border border-[#4A2E22] bg-[#1F130E] font-bold tracking-wide text-[#FFF7F2]"
        >
          {c.gamesMenu}
        </button>
        <button
          type="button"
          onClick={start}
          className="h-[60px] rounded-2xl bg-[#FF6A1A] font-bold tracking-wide text-[#140C09]"
        >
          {c.gamesPlayAgain}
        </button>
      </div>
    </section>
  );
}
