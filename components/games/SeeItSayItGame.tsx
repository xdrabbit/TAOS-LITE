"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { fill, type ChromeCopy } from "@/lib/chrome/copy";
import {
  GAME_MODES,
  SEE_SAY_BEST_KEY,
  SEE_SAY_MODE_KEY,
  SEE_SAY_ROUND_MS,
  answerMatches,
  cardDirection,
  cardFor,
  freshDeck,
  isGameMode,
  normalizeAnswer,
  readStoredNumber,
  seeSayMultiplier,
  seeSayPoints,
  storeNumber,
  type Card,
  type GameMode
} from "@/lib/games/words";
import { makeBeeper } from "./sound";

// TAOS See It, Say It — ported from Tom's artifact page (2026-12-18). A word
// shows; say its translation out loud and it counts the moment the words land.
// On an iPhone the mic is the KEYBOARD's (Apple's, or TAOS Dictate's): the
// round focuses the answer box inside the Start tap so the keyboard opens, and
// every keystroke or dictated word is checked as it arrives. Typing works too.
//
// No speech is sent anywhere and nothing is paid for: the keyboard does the
// listening on the phone, and "Hear it" uses the phone's own voice
// (speechSynthesis) where the browser has one, and hides otherwise.

type Screen = "start" | "play" | "end";

interface Missed {
  prompt: string;
  answer: string;
  lang: "es" | "en";
}

interface Round {
  score: number;
  streak: number;
  hits: number;
  times: number[];
  missed: Missed[];
  endsAt: number;
}

function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function speak(text: string, lang: "es" | "en"): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "es" ? "es-MX" : "en-US";
    window.speechSynthesis.speak(u);
  } catch {
    // The phone has no voice for it: nothing to do.
  }
}

export function SeeItSayItGame({ c }: { c: ChromeCopy }): JSX.Element {
  const [screen, setScreen] = useState<Screen>("start");
  const [mode, setMode] = useState<GameMode>("es");
  const [sound, setSound] = useState(true);
  const [best, setBest] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [lastRound, setLastRound] = useState<Round | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [answer, setAnswer] = useState("");
  const [locked, setLocked] = useState(false);
  const [state, setCardState] = useState<"idle" | "ok" | "no">("idle");
  const [reveal, setReveal] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [pop, setPop] = useState<{ id: number; text: string } | null>(null);
  const [left, setLeft] = useState(SEE_SAY_ROUND_MS);
  const [voice, setVoice] = useState(false);

  const input = useRef<HTMLInputElement>(null);
  const deck = useRef<number[]>([]);
  const shownAt = useRef(0);
  const nextT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beeper = useMemo(() => makeBeeper(), []);
  const beep = useCallback(
    (f: number, s: number, t: OscillatorType, slide?: number) => {
      if (sound) beeper(f, s, t, slide);
    },
    [beeper, sound]
  );

  useEffect(() => {
    setBest(readStoredNumber(SEE_SAY_BEST_KEY));
    setVoice(canSpeak());
    try {
      const stored = window.localStorage.getItem(SEE_SAY_MODE_KEY);
      if (isGameMode(stored)) setMode(stored);
    } catch {
      // Storage off: start on ES → EN.
    }
  }, []);

  useEffect(
    () => () => {
      if (nextT.current) clearTimeout(nextT.current);
    },
    []
  );

  const pickMode = (m: GameMode) => {
    setMode(m);
    try {
      window.localStorage.setItem(SEE_SAY_MODE_KEY, m);
    } catch {
      // Not kept; fine.
    }
  };

  const deal = useCallback(() => {
    if (deck.current.length === 0) deck.current = freshDeck();
    const index = deck.current.shift() as number;
    setCard(cardFor(index, cardDirection(mode)));
    shownAt.current = performance.now();
    setLocked(false);
    setCardState("idle");
    setReveal(null);
    setAnswer("");
    setHeard("");
  }, [mode]);

  const finish = useCallback(
    (r: Round) => {
      if (nextT.current) clearTimeout(nextT.current);
      const isBest = r.score > best;
      if (isBest) {
        storeNumber(SEE_SAY_BEST_KEY, r.score);
        setBest(r.score);
      }
      setNewBest(isBest && r.score > 0);
      setLastRound(r);
      setRound(null);
      input.current?.blur();
      setScreen("end");
      beep(520, 0.5, "triangle", 180);
    },
    [beep, best]
  );

  // The countdown: ten frames a second, and the round ends at zero.
  useEffect(() => {
    if (screen !== "play" || !round) return;
    const id = setInterval(() => {
      const remaining = Math.max(0, round.endsAt - performance.now());
      setLeft(remaining);
      if (remaining <= 0) finish(round);
    }, 100);
    return () => clearInterval(id);
  }, [screen, round, finish]);

  const begin = () => {
    if (nextT.current) clearTimeout(nextT.current);
    deck.current = freshDeck();
    const r: Round = {
      score: 0,
      streak: 0,
      hits: 0,
      times: [],
      missed: [],
      endsAt: performance.now() + SEE_SAY_ROUND_MS
    };
    // Synchronously, so the box is on screen before focus() — iOS only opens
    // the keyboard for a focus() inside the tap that started the round.
    flushSync(() => {
      setRound(r);
      setLeft(SEE_SAY_ROUND_MS);
      setScreen("play");
      deal();
    });
    input.current?.focus();
    beep(660, 0.12, "square", 990);
  };

  const correct = () => {
    if (!round || !card) return;
    const secs = (performance.now() - shownAt.current) / 1000;
    const pts = seeSayPoints(secs, round.streak);
    const next: Round = {
      ...round,
      score: round.score + pts,
      streak: round.streak + 1,
      hits: round.hits + 1,
      times: [...round.times, secs]
    };
    setRound(next);
    setLocked(true);
    setCardState("ok");
    setReveal(`✓ ${card.answer} · ${secs.toFixed(1)}s`);
    setHeard("");
    setPop({ id: Date.now(), text: `+${pts}` });
    beep(880, 0.09, "square", 1320);
    nextT.current = setTimeout(deal, 550);
  };

  const check = (said: string, final: boolean): boolean => {
    if (!round || locked || !card) return false;
    if (answerMatches(said, card.accepts)) {
      correct();
      return true;
    }
    if (final && normalizeAnswer(said)) {
      setHeard(fill(c.seeSayHeard, { text: said.trim() }));
      setCardState("idle");
      setTimeout(() => setCardState("no"), 0);
      beep(200, 0.15, "sawtooth", 120);
    }
    return false;
  };

  const onInput = (value: string) => {
    setAnswer(value);
    check(value, false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!check(answer, true)) input.current?.select();
  };

  const skip = () => {
    if (!round || locked || !card) return;
    const already = round.missed.some((w) => w.prompt === card.prompt);
    setRound({
      ...round,
      streak: 0,
      missed: already ? round.missed : [...round.missed, { prompt: card.prompt, answer: card.answer, lang: card.answerLang }]
    });
    setLocked(true);
    setReveal(fill(c.seeSayAnswerIs, { answer: card.answer }));
    beep(300, 0.2, "triangle", 200);
    nextT.current = setTimeout(deal, 1800);
    input.current?.focus();
  };

  const quit = () => {
    if (nextT.current) clearTimeout(nextT.current);
    setRound(null);
    input.current?.blur();
    setScreen("start");
  };

  const modeLabel = (m: GameMode) =>
    m === "es" ? "ES → EN" : m === "en" ? "EN → ES" : c.gamesMixed;

  if (screen === "start") {
    return (
      <section data-game="see-say" className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="text-5xl font-bold leading-[1.02] tracking-tight text-[#FFF7F2]">
            See it.
            <br />
            Say it.
          </h2>
          <p className="text-base text-[#C9B8AE]">{c.seeSayPitch}</p>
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
                onClick={() => pickMode(m)}
                className={`h-[52px] rounded-2xl border-2 text-sm font-bold ${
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
        <ol className="m-0 grid list-none gap-2 p-0">
          {[c.seeSayStep1, c.seeSayStep2, c.seeSayStep3].map((step, i) => (
            <li key={step} className="flex gap-2.5 text-[15px] text-[#FFF7F2]">
              <b className="min-w-[18px] text-[#FF8A3D]">{i + 1}</b>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <div className="rounded-2xl border border-[#4A2E22] bg-[#1F130E] p-3.5 text-sm text-[#C9B8AE]">
          {c.seeSayHowMic}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-semibold text-[#C9B8AE]">{fill(c.gamesBest, { value: best })}</div>
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => setSound((s) => !s)}
            className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3.5 text-sm font-semibold text-[#FFF7F2]"
          >
            {sound ? c.gamesSoundOn : c.gamesSoundOff}
          </button>
        </div>
        <button
          type="button"
          data-game-start=""
          onClick={begin}
          className="h-16 w-full rounded-[18px] bg-[#FF6A1A] text-xl font-bold text-[#140C09] transition active:scale-[0.99]"
        >
          {c.seeSayStart}
        </button>
      </section>
    );
  }

  if (screen === "play" && round) {
    const low = left < 10_000;
    return (
      <section data-game="see-say" className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={quit}
            className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3.5 text-sm font-semibold text-[#FFF7F2]"
          >
            {c.gamesQuit}
          </button>
          <div className={`text-3xl font-bold tabular-nums ${low ? "text-[#FF5A4F]" : "text-[#FFF7F2]"}`}>
            {Math.ceil(left / 1000)}s
          </div>
          <div className="text-right text-xs text-[#C9B8AE]">
            {c.seeSayScore}
            <b data-game-score="" className="block text-2xl tabular-nums text-[#FFF7F2]">
              {round.score}
            </b>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded bg-[#2B1A13]">
          <div
            className={`h-full transition-[width] duration-200 ease-linear ${low ? "bg-[#FF5A4F]" : "bg-[#FF6A1A]"}`}
            style={{ width: `${(left / SEE_SAY_ROUND_MS) * 100}%` }}
          />
        </div>
        <div className="flex justify-between text-sm text-[#C9B8AE]">
          <span>{fill(c.gamesStreak, { value: round.streak })}</span>
          <b className="text-[#FF8A3D]">x{seeSayMultiplier(round.streak)}</b>
        </div>
        <div
          className={`relative flex min-h-[200px] flex-col items-center justify-center gap-2.5 rounded-3xl border bg-[#1F130E] px-5 py-6 text-center ${
            state === "ok"
              ? "border-[#7BE495] shadow-[0_0_0_3px_rgba(123,228,149,0.25)]"
              : state === "no"
                ? "games-shake border-[#4A2E22]"
                : "border-[#4A2E22]"
          }`}
        >
          <div className="text-sm font-semibold text-[#FF8A3D]">
            {card?.answerLang === "en" ? c.seeSaySayEnglish : c.seeSaySaySpanish}
          </div>
          <div data-game-prompt="" className="text-4xl font-bold leading-tight text-[#FFF7F2] [overflow-wrap:anywhere]">
            {card?.prompt}
          </div>
          <div className="min-h-[26px] text-lg text-[#C9B8AE]">{reveal}</div>
          {pop ? (
            <div key={pop.id} className="games-pop absolute right-4 top-3 text-xl font-bold text-[#7BE495]">
              {pop.text}
            </div>
          ) : null}
        </div>
        <form className="flex gap-2.5" autoComplete="off" onSubmit={onSubmit}>
          <label htmlFor="see-say-answer" className="sr-only">
            {c.seeSayAnswerLabel}
          </label>
          <input
            id="see-say-answer"
            ref={input}
            type="text"
            inputMode="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            lang={card?.answerLang}
            value={answer}
            onChange={(e) => onInput(e.target.value)}
            placeholder={`${card?.answerLang === "en" ? c.seeSaySayEnglish : c.seeSaySaySpanish}…`}
            className="h-[60px] flex-1 rounded-2xl border-2 border-[#FF6A1A] bg-[#241510] px-4 text-xl font-semibold text-[#FFF7F2] placeholder:text-[#9A867B]"
          />
        </form>
        <div className="min-h-[22px] text-center text-[15px] text-[#C9B8AE]" aria-live="polite">
          {heard}
        </div>
        <div className={`grid gap-2.5 ${voice ? "grid-cols-2" : "grid-cols-1"}`}>
          <button
            type="button"
            onClick={skip}
            className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3.5 text-sm font-semibold text-[#FFF7F2]"
          >
            {c.seeSaySkip}
          </button>
          {voice ? (
            <button
              type="button"
              disabled={!reveal || !card}
              onClick={() => card && speak(card.answer, card.answerLang)}
              className="min-h-[44px] rounded-xl border border-[#4A2E22] bg-[#1F130E] px-3.5 text-sm font-semibold text-[#FFF7F2] disabled:opacity-40"
            >
              {c.seeSayHear}
            </button>
          ) : null}
        </div>
        <div className="text-center text-sm text-[#9A867B]">{c.seeSayTip}</div>
      </section>
    );
  }

  const r = lastRound;
  const avg = r && r.times.length ? `${(r.times.reduce((a, b) => a + b, 0) / r.times.length).toFixed(1)}s` : "–";
  const fastest = r && r.times.length ? `${Math.min(...r.times).toFixed(1)}s` : "–";
  return (
    <section data-game="see-say" className="flex flex-col gap-5">
      <div className="text-sm font-semibold text-[#FF8A3D]">{c.seeSayRoundOver}</div>
      <div>
        <div data-game-final="" className="text-6xl font-bold leading-none text-[#FFF7F2]">
          {r?.score ?? 0}
        </div>
        <div className="mt-1.5 text-sm font-semibold text-[#C9B8AE]">
          {newBest ? c.gamesNewBest : fill(c.gamesBest, { value: best })}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          [c.seeSaySaidRight, String(r?.hits ?? 0)],
          [c.seeSayAverage, avg],
          [c.gamesFastest, fastest]
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#4A2E22] bg-[#1F130E] p-3">
            <span className="block text-xs text-[#C9B8AE]">{label}</span>
            <b className="text-xl text-[#FFF7F2]">{value}</b>
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <div className="text-sm font-semibold text-[#C9B8AE]">
          {r && r.missed.length ? c.gamesWordsToPractice : c.seeSayCleanRound}
        </div>
        {(r?.missed ?? []).slice(-6).map((w) => (
          <div key={w.prompt} className="flex items-center gap-2.5 rounded-xl bg-[#1F130E] px-3 py-2.5 text-[15px]">
            <span className="flex-1 font-bold text-[#FFF7F2]">{w.prompt}</span>
            <span className="text-right text-[#FF8A3D]">{w.answer}</span>
            {voice ? (
              <button
                type="button"
                aria-label={fill(c.seeSayHearWord, { word: w.answer })}
                onClick={() => speak(w.answer, w.lang)}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-[#2B1A13]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF8A3D" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 9v6h4l5 4V5L8 9H4z" />
                  <path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />
                </svg>
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setScreen("start")}
          className="h-[60px] rounded-2xl border border-[#4A2E22] bg-[#1F130E] text-[17px] font-bold text-[#FFF7F2]"
        >
          {c.gamesMenu}
        </button>
        <button
          type="button"
          onClick={begin}
          className="h-[60px] rounded-2xl bg-[#FF6A1A] text-[17px] font-bold text-[#140C09]"
        >
          {c.gamesPlayAgain}
        </button>
      </div>
    </section>
  );
}
