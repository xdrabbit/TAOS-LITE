"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  getProfile,
  billingTier,
  saveTutorAttempt,
  startPackCheckout,
  supabase,
  type Profile
} from "@/lib/supabase";
import { fetchTutorBalance, type TutorBalanceView } from "@/lib/tutor/balanceClient";
import { ENDED_NOTICE, WARN_NOTICE, joinBilingual, minutesLabel } from "@/lib/tutor/meterCopy";
import { MinutesChip } from "./tutor/MinutesChip";
import { OutOfMinutes } from "./tutor/OutOfMinutes";
import { blobToWav16k } from "@/lib/tutor/wav";
import { keepWake } from "@/lib/wakeLock";
import {
  startConversation,
  type ActiveConversation,
  type ConvState,
  type StopReason
} from "@/lib/tutor/conversation";
import { studyRefFromQuery, practiceStorageKey, readPracticeProgress, savePracticeProgress, freshPractice, type StudyPracticeRef } from "@/lib/tutor/studyPractice";
import type { TutorLevel } from "@/lib/tutor/types";
import { StudySentencePreview } from "./tutor/StudySentencePreview";
import { PreparedStudyPicker } from "./tutor/PreparedStudyPicker";
import { ModulesShell } from "./tutor/ModulesShell";
import { LanguagePillRow, LanguageSheet } from "./LanguagePicker";
import { useLanguagePair } from "@/lib/translate/useLanguagePair";
import { languageNative } from "@/lib/languages/catalog";
import { requestSpeech } from "@/lib/tts/speech";
import { SignIn } from "./SignIn";
import { rememberEmailSource } from "@/lib/email/client";
import { Paywall } from "./Paywall";
import { authHeaders } from "@/lib/authClient";
import { ExitHome } from "./ExitHome";
import { gravityEnabled } from "@/lib/release";
import { LearningPreview } from "./gravity/LearningPreview";

// Every drill is said in English — the learner's job is to produce it. Named
// so the tier check in hear() reads a language instead of assuming one.
const DRILL_LANGUAGE = "en";

interface Drill {
  en: string;
  es: string;
}
interface Lesson {
  id: string;
  day: number;
  title: string;
  drills: Drill[];
}
interface WordScore {
  word: string;
  accuracy: number | null;
}
interface AssessResult {
  configured: boolean;
  message?: string;
  error?: string;
  transcript?: string;
  pron?: number | null;
  accuracy?: number | null;
  fluency?: number | null;
  words?: WordScore[];
  coaching?: string;
}

type Status = "idle" | "recording" | "scoring";

/**
 * The three things the tutor screen is.
 *
 * `modules` is the curriculum (docs/tutor-curriculum-plan.md) and the default
 * — it is what the tutor is FOR. `partner` is Conversation Partner: no
 * curriculum, level-matched free talk, the Taiwan use case on its own. And
 * `drills` is the original 30-day English course parsed out of
 * content/tutor-course, kept because it works and Liz has been through part of
 * it; it is EN-only by construction and the modules replace it in every other
 * language.
 */
type Mode = "modules" | "partner" | "drills";

function scoreColor(n: number | null | undefined): string {
  if (typeof n !== "number") return "text-amber-100/60";
  if (n >= 80) return "text-emerald-300";
  if (n >= 60) return "text-amber-300";
  return "text-rose-300";
}

export function TutorShell(): JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  // A visit from the daily email: keep its marker through the sign-in bounce
  // (lib/email/client.ts). Before the gate, so a signed-out tap still counts.
  useEffect(rememberEmailSource, []);

  useEffect(() => {
    let active = true;
    async function load(next: Session | null) {
      setProfile(next ? await getProfile() : null);
      if (active) setReady(true);
    }
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      void load(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, next) => {
      setSession(next);
      void load(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // The meter's answer, held at the top so Modules, Partner and Drills all show
  // the SAME number in the same chip — and so it survives switching between
  // them, which re-mounts everything below.
  const [balance, setBalance] = useState<TutorBalanceView | null>(null);
  const refreshBalance = useCallback(async () => {
    setBalance(await fetchTutorBalance());
  }, []);

  useEffect(() => {
    if (session) void refreshBalance();
    else setBalance(null);
  }, [session, refreshBalance]);

  // Returning from a pack purchase: the webhook credits the minutes a moment
  // later, so re-poll briefly to pick up the new balance. Polling rather than
  // waiting once, because the round trip Stripe → webhook → Supabase is not
  // instant and landing on "0 min left" straight after paying $9.99 is the
  // worst possible first impression of a purchase that did work.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!new URLSearchParams(window.location.search).has("pack")) return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      void getProfile().then(setProfile);
      void refreshBalance();
      if (n >= 5) {
        window.clearInterval(id);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }, 1500);
    return () => window.clearInterval(id);
  }, [refreshBalance]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse text-amber-200/70">Loading…</p>
      </main>
    );
  }
  // Back to /tutor after Google, not to the home screen: the daily email's
  // button lands here signed-out, and "/" is the wrong place to be put down.
  if (!session) return <SignIn redirectPath="/tutor" />;
  // Everyone signed in gets in at their tier; the conversation tab shows upgrade
  // prompts inline when this month's tutor minutes run out.
  const modes = (
    <TutorModes
      key={session.user.id}
      userId={session.user.id}
      profile={profile}
      email={session.user.email ?? ""}
      balance={balance}
      onBalance={refreshBalance}
    />
  );
  return gravityEnabled() ? <LearningPreview key={session.user.id} userId={session.user.id}>{modes}</LearningPreview> : modes;
}

function TutorModes({
  userId,
  profile,
  email,
  balance,
  onBalance
}: {
  userId: string;
  profile: Profile | null;
  email: string;
  balance: TutorBalanceView | null;
  onBalance: () => Promise<void>;
}): JSX.Element {
  const [study] = useState(() => studyRefFromQuery(new URLSearchParams(window.location.search)));
  const [mode, setMode] = useState<Mode>(study ? "partner" : "modules");
  const header = <TutorHeader mode={mode} onMode={setMode} balance={balance} />;
  if (mode === "modules") {
    return <ModulesShell header={header} profile={profile} onBalance={onBalance} />;
  }
  return mode === "drills" ? (
    <Drills mode={mode} onMode={setMode} balance={balance} />
  ) : (
    <Conversation
      study={study ?? undefined}
      userId={userId}
      mode={mode}
      onMode={setMode}
      profile={profile}
      email={email}
      balance={balance}
      onBalance={onBalance}
    />
  );
}

const MODE_LABELS: ReadonlyArray<{ mode: Mode; label: string }> = [
  { mode: "modules", label: "Modules" },
  { mode: "partner", label: "Partner" },
  { mode: "drills", label: "Drills" }
];

function ModeToggle({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }): JSX.Element {
  return (
    <div className="flex rounded-full border border-white/10 bg-white/5 p-0.5 text-xs">
      {MODE_LABELS.map((m) => (
        <button
          key={m.mode}
          type="button"
          onClick={() => onMode(m.mode)}
          className={`rounded-full px-3 py-1.5 transition ${
            mode === m.mode ? "bg-amber-400 text-stone-950" : "text-amber-100/70"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

function TutorHeader({
  mode,
  onMode,
  balance
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
  /** null while unknown — the chip renders nothing rather than a wrong zero. */
  balance?: TutorBalanceView | null;
}): JSX.Element {
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <ExitHome />
        <h1 className="text-lg font-semibold tracking-tight text-amber-200">TAOS·TUTOR</h1>
      </div>
      <div className="flex items-center gap-2">
        <MinutesChip balance={balance ?? null} />
        <ModeToggle mode={mode} onMode={onMode} />
      </div>
    </header>
  );
}

function Drills({
  mode,
  onMode,
  balance
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
  balance: TutorBalanceView | null;
}): JSX.Element {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonIdx, setLessonIdx] = useState(0);
  const [drillIdx, setDrillIdx] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<AssessResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeRef = useRef("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/tutor/lessons")
      .then((r) => r.json())
      .then((d: { lessons?: Lesson[]; error?: string }) => {
        if (!active) return;
        setLessons(d.lessons ?? []);
        if (d.error) setLoadError(d.error);
      })
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : "Could not load lessons."));
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const lesson = lessons[lessonIdx];
  const drill = lesson?.drills[drillIdx];

  function audioEl(): HTMLAudioElement | null {
    if (!audioRef.current && typeof Audio !== "undefined") audioRef.current = new Audio();
    return audioRef.current;
  }

  async function hear() {
    if (!drill) return;
    const a = audioEl();
    if (!a) return;
    try {
      a.play().catch(() => {});
      a.pause();
      // The drills are English prompts, so this is tier 1 today — the target
      // is named anyway so the check is real rather than assumed: if lessons
      // ever arrive in a text-only language (lib/languages/catalog.ts),
      // requestSpeech answers null and the drill card just stays a drill card.
      const blob = await requestSpeech({
        text: drill.en,
        engine: "openai",
        targetLanguage: DRILL_LANGUAGE
      }, { surface: "tutor" });
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      a.src = url;
      await a.play();
    } catch {
      /* ignore */
    }
  }

  function goto(nextLesson: number, nextDrill: number) {
    setLessonIdx(nextLesson);
    setDrillIdx(nextDrill);
    setResult(null);
    setError(null);
  }

  function nextDrillStep() {
    if (!lesson) return;
    if (drillIdx + 1 < lesson.drills.length) goto(lessonIdx, drillIdx + 1);
    else if (lessonIdx + 1 < lessons.length) goto(lessonIdx + 1, 0);
  }

  async function startRecording() {
    setError(null);
    setResult(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone not available. Use HTTPS and allow mic access.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      mimeRef.current = mime;
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => ev.data.size > 0 && chunksRef.current.push(ev.data);
      recorder.onstop = () => void score();
      // Interrupted mic scores what was captured instead of hanging the drill
      // (same fix as TranslatorShell, 7/27).
      recorder.onerror = () => stopRecording();
      for (const track of stream.getAudioTracks()) {
        track.onended = () => stopRecording();
      }
      recorder.start();
      recorderRef.current = recorder;
      setStatus("recording");
    } catch {
      setError("Microphone permission denied.");
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      setStatus("scoring");
      recorder.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function score() {
    const blob = new Blob(chunksRef.current, { type: mimeRef.current || "audio/webm" });
    recorderRef.current = null;
    if (!drill || blob.size === 0) {
      setStatus("idle");
      return;
    }
    try {
      const wav = await blobToWav16k(blob);
      const form = new FormData();
      form.append("audio", wav, "attempt.wav");
      form.append("referenceText", drill.en);
      form.append("language", "en-US");
      const res = await fetch("/api/tutor/assess", {
        method: "POST",
        headers: await authHeaders(),
        body: form
      });
      const payload = (await res.json().catch(() => ({}))) as AssessResult;
      if (!res.ok && !payload.configured) {
        throw new Error(payload.error || "Scoring failed.");
      }
      setResult(payload);
      if (payload.configured && typeof payload.pron === "number") {
        void saveTutorAttempt({
          course: "es-en-30day",
          lesson_id: lesson.id,
          target_phrase: drill.en,
          transcript: payload.transcript ?? null,
          target_lang: "en",
          accuracy_score: payload.accuracy ?? null,
          fluency_score: payload.fluency ?? null,
          pron_score: payload.pron ?? null,
          word_scores: payload.words ?? null
        }).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scoring failed.");
    } finally {
      setStatus("idle");
    }
  }

  const recording = status === "recording";
  const scoring = status === "scoring";

  // The screen stays awake for a speech attempt and nothing else — a lesson
  // read on-screen for ten minutes is not a reason to hold a phone open
  // (lib/wakeLock.ts; 60s grace covers the gap between attempts).
  useEffect(() => {
    if (!recording) return;
    return keepWake("tutor-attempt");
  }, [recording]);

  return (
    <main className="min-h-screen px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)]">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-md flex-col gap-4">
        <TutorHeader mode={mode} onMode={onMode} balance={balance} />

        {/* Lesson picker */}
        {lessons.length > 0 ? (
          <select
            value={lessonIdx}
            onChange={(e) => goto(Number(e.target.value), 0)}
            className="rounded-2xl border border-white/10 bg-[rgba(36,30,24,0.8)] px-3 py-3 text-base text-white outline-none focus:border-amber-300/50"
          >
            {lessons.map((l, i) => (
              <option key={l.id} value={i} className="bg-stone-900">
                Day {l.day} — {l.title}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-amber-100/60">{loadError ?? "Loading lessons…"}</p>
        )}

        {/* Drill card */}
        {drill ? (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex min-h-[30vh] flex-1 flex-col justify-center rounded-3xl border border-white/10 bg-[rgba(18,44,36,0.7)] p-5">
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-emerald-100/50">
                <span>Say it in English</span>
                <span>
                  {drillIdx + 1} / {lesson.drills.length}
                </span>
              </div>
              <p className="text-pretty text-[clamp(1.8rem,7vw,2.8rem)] font-semibold leading-tight text-white">
                {drill.en}
              </p>
              <p className="mt-3 text-base text-amber-50/55">{drill.es}</p>
              <button
                type="button"
                onClick={() => void hear()}
                className="mt-4 self-start rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-emerald-100"
              >
                🔊 Hear it
              </button>
            </div>

            {/* Result */}
            {result ? (
              result.configured === false ? (
                <p className="rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-sm text-amber-100/80">
                  {result.message}
                </p>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[rgba(20,16,14,0.86)] p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-amber-100/60">Pronunciation</span>
                    <span className={`text-3xl font-bold ${scoreColor(result.pron ?? null)}`}>
                      {typeof result.pron === "number" ? Math.round(result.pron) : "—"}
                    </span>
                  </div>
                  {result.words && result.words.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {result.words.map((w, i) => (
                        <span
                          key={`${w.word}-${i}`}
                          className={`rounded-md bg-white/5 px-2 py-1 text-sm ${scoreColor(w.accuracy)}`}
                        >
                          {w.word}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {result.coaching ? (
                    <p className="mt-3 text-sm text-amber-50/85">{result.coaching}</p>
                  ) : null}
                </div>
              )
            ) : null}

            {error ? (
              <p className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </p>
            ) : null}

            {/* Controls */}
            <div className="flex flex-col gap-2 rounded-3xl border border-white/10 bg-[rgba(20,16,14,0.86)] p-4">
              <button
                type="button"
                onClick={() => (recording ? stopRecording() : void startRecording())}
                disabled={scoring}
                className={`flex h-16 items-center justify-center gap-3 rounded-2xl text-lg font-semibold transition active:scale-[0.99] disabled:opacity-60 ${
                  recording
                    ? "animate-pulse bg-amber-400 text-stone-950"
                    : "border border-amber-300/30 bg-stone-50 text-stone-900 hover:bg-white"
                }`}
              >
                <span className={`inline-block rounded-[6px] ${recording ? "h-4 w-4 bg-stone-900/85" : "h-5 w-5 bg-amber-500"}`} />
                {recording ? "Stop" : scoring ? "Scoring…" : "Hold-to-talk: say it"}
              </button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => void startRecording()} disabled={recording || scoring} className="text-amber-100/60 disabled:opacity-40">
                  Try again
                </button>
                <button type="button" onClick={nextDrillStep} className="font-medium text-amber-300">
                  Next phrase →
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

// ── Conversation mode ───────────────────────────────────────────────────────

interface Line {
  role: "user" | "tutor";
  text: string;
}

const CONV_MAX_MS = 10 * 60 * 1000; // hard session cap
const CONV_IDLE_MS = 20 * 1000; // silence auto-off

const STEER_CHIPS: { label: string; directive: string }[] = [
  { label: "Slower", directive: "Please speak more slowly." },
  { label: "More English", directive: "Use a bit more English to help me when I'm stuck." },
  { label: "Kitchen words", directive: "Let's focus on kitchen and cooking vocabulary." },
  { label: "Baseball", directive: "Let's talk about baseball." },
  { label: "Travel", directive: "Let's focus on travel and getting around." },
  { label: "Correct me more", directive: "Be stricter — correct even my small mistakes." }
];

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function Conversation({
  study: entryStudy,
  userId,
  mode,
  onMode,
  profile,
  email,
  balance,
  onBalance
}: {
  study?: StudyPracticeRef;
  userId: string;
  mode: Mode;
  onMode: (m: Mode) => void;
  profile: Profile | null;
  email: string;
  balance: TutorBalanceView | null;
  onBalance: () => Promise<void>;
}): JSX.Element {
  // The tier is still read for the Paywall's "you're on X" line, but WHAT MAY
  // BE SPENT is no longer worked out here. It comes from the server
  // (GET /api/tutor/balance, lib/tutor/meter.ts), because the browser cannot
  // see another tab's open reservation or the founder bypass — and a screen
  // that computes its own allowance is a screen that offers a session the mint
  // then refuses. It is the BILLING tier (what they pay for), not the
  // effective one: during the 12 Days a free account must still see "free"
  // on the Paywall and be able to subscribe (lib/holiday.ts).
  const tier = billingTier(profile);
  const unlimited = balance?.unlimited ?? false;
  const [showPaywall, setShowPaywall] = useState(false);
  const [packBusy, setPackBusy] = useState<string | null>(null);

  // Conversation Partner reaches the whole catalog now, through the same pair
  // the rest of the app holds (lib/translate/useLanguagePair.ts): `theirs` is
  // the language being learned, `mine` is the one the learner already speaks.
  // This was a two-button "Spanish / English" choice until phase 1 — the same
  // ceiling docs/tutor-curriculum-plan.md step 4 exists to remove.
  const { mine, theirs, pills, sheetOpen, setSheetOpen, selectLanguage } = useLanguagePair();
  const [level, setLevel] = useState<TutorLevel>("intermediate");
  const [focus, setFocus] = useState("");
  const [study, setStudy] = useState(entryStudy);
  const [studyPair] = useState(() => new URLSearchParams(window.location.search));
  const target = entryStudy ? studyPair.get("target") ?? theirs : theirs;
  const learner = entryStudy ? studyPair.get("learner") ?? mine : mine;
  const storageKey = study ? practiceStorageKey(userId, study) : "";
  const [practiceProgress, setPracticeProgress] = useState(() => storageKey ? readPracticeProgress(storageKey) : freshPractice());
  const [studyPhrase, setStudyPhrase] = useState("");
  const [studyReady, setStudyReady] = useState(!entryStudy);
  const onStudyLoaded = useCallback((phrase: string) => {
    setStudyPhrase(phrase);
    setStudyReady(true);
  }, []);
  useEffect(() => {
    if (!entryStudy) { setStudy(undefined); setStudyPhrase(""); }
  }, [mine, theirs, entryStudy]);
  useEffect(() => {
    setPracticeProgress(storageKey ? readPracticeProgress(storageKey) : freshPractice());
  }, [storageKey]);

  const [convState, setConvState] = useState<ConvState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [live, setLive] = useState(""); // streaming tutor text buffer
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [steerText, setSteerText] = useState("");

  const sessRef = useRef<ActiveConversation | null>(null);
  const liveRef = useRef("");
  const feedRef = useRef<HTMLDivElement | null>(null);
  // What the meter granted THIS session, so the on-screen clock counts down
  // the real cap rather than a 10 minutes the server never agreed to.
  const [grantedSec, setGrantedSec] = useState<number>(Math.round(CONV_MAX_MS / 1000));

  useEffect(() => {
    return () => {
      void sessRef.current?.stop("user");
    };
  }, []);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, live]);

  // Not known yet ≠ nothing left. A null balance renders "checking", never a
  // paywall — telling a paying customer they are out of minutes because a
  // fetch was slow is the one failure mode worth designing around here.
  const usageReady = balance !== null;
  const quotaBlocked = usageReady && !unlimited && !balance.canStart;

  const active = convState === "connected";
  const connecting =
    convState === "requesting_mic" || convState === "minting" || convState === "connecting";

  async function start() {
    setError(null);
    setNotice(null);
    setLines([]);
    setLive("");
    liveRef.current = "";
    setElapsed(0);
    setMuted(false);

    if (entryStudy && !studyReady) return;
    if (!usageReady) return; // wait until we know the remaining allowance
    if (quotaBlocked) return; // minutes used up — UI shows upgrade instead

    // The client asks for its preferred ten minutes and the SERVER decides.
    // Trimming the request to the remaining balance here would be a second
    // implementation of the allowance rule, in the one place that has the
    // least right to hold it.
    const cap = CONV_MAX_MS;
    const { data: sessionData } = await supabase.auth.getSession();
    const authToken = sessionData.session?.access_token;

    try {
      const sess = await startConversation(
        {
          target,
          learner,
          study,
          studyProgress: practiceProgress,
          level,
          phase: "partner",
          focus: focus.trim(),
          maxDurationMs: cap,
          idleTimeoutMs: CONV_IDLE_MS,
          authToken
        },
        {
          onStudyPhrase: setStudyPhrase,
          onStudyProgress: (progress) => {
            setPracticeProgress(progress);
            savePracticeProgress(storageKey, progress);
          },
          onState: setConvState,
          onError: (m) => setError(m),
          onUserTranscript: (t) => setLines((prev) => [...prev, { role: "user", text: t }]),
          onAssistantDelta: (d) => {
            liveRef.current += d;
            setLive(liveRef.current);
          },
          onAssistantDone: () => {
            const text = liveRef.current.trim();
            liveRef.current = "";
            setLive("");
            if (text) setLines((prev) => [...prev, { role: "tutor", text }]);
          },
          onTick: (e) => setElapsed(e),
          // The meter granted this much — which may be less than the ten
          // minutes asked for. Shown before it matters, so the session being
          // short is something the learner knows rather than discovers.
          onGrant: (g) => {
            setGrantedSec(g.grantedSeconds);
            if (!g.unlimited && g.grantedSeconds < Math.round(CONV_MAX_MS / 1000)) {
              const m = minutesLabel(g.grantedSeconds);
              setNotice(`This session is ${m.en.toLowerCase()} — that's what's left this month.`);
            }
          },
          onWarning: () => setNotice(joinBilingual(WARN_NOTICE)),
          onStopped: (reason: StopReason) => {
            sessRef.current = null;
            // The server already debited this session (POST /api/tutor/session,
            // from the server's own clock). All that is left here is to ask it
            // what the balance says now.
            void onBalance();
            if (reason === "cap") {
              setNotice(joinBilingual(ENDED_NOTICE));
            } else if (reason === "idle") {
              setNotice("Paused after a quiet stretch. Tap Start to keep going.");
            }
          }
        }
      );
      sessRef.current = sess;
    } catch {
      // onError/onStopped already fired; nothing more to do.
    }
  }

  function end() {
    void sessRef.current?.stop("user");
  }

  function sendSteer(directive: string) {
    sessRef.current?.steer(directive);
  }

  function submitSteer() {
    const t = steerText.trim();
    if (!t) return;
    sendSteer(t);
    setSteerText("");
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    sessRef.current?.setMicEnabled(!next);
  }

  const remaining = Math.max(0, grantedSec - elapsed);
  const targetName = languageNative(target);

  if (showPaywall) {
    return (
      <Paywall
        email={email}
        currentTier={tier}
        onClose={() => setShowPaywall(false)}
        onSignOut={() => void supabase.auth.signOut({ scope: "local" })}
      />
    );
  }

  return (
    <main className="min-h-screen px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)]">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-md flex-col gap-4">
        <TutorHeader mode={mode} onMode={onMode} balance={balance} />
        {study ? <section className="rounded-2xl border border-amber-300/30 p-4 text-amber-100">
          <a href="/study" className="underline">Back to Study</a>
          <p className="mt-2 font-semibold">Practice from your Study sentence</p>
          {entryStudy ? <StudySentencePreview userId={userId} selection={entryStudy} target={target} learner={learner} onLoaded={onStudyLoaded} />
            : studyPhrase ? <p>{studyPhrase}</p> : null}
          <p className="mt-2 text-sm">{practiceProgress.retry ? "Try the same idea again" : practiceProgress.stage === "construction" ? "Build the sentence" : "Use the pattern in a new situation"}</p>
          {practiceProgress.error ? <p className="text-sm">Review: {practiceProgress.error}</p> : null}
          <p className="text-xs">Progress is saved on this device. Pronunciation scores remain in Study’s Say it.</p>
        </section> : null}

        {!active && !connecting ? (
          // ── Setup ──
          <section className="flex flex-1 flex-col gap-4">
            <div className="rounded-3xl border border-white/10 bg-[rgba(18,44,36,0.7)] p-5">
              <h2 className="text-xl font-semibold text-white">{study ? "Practice with Tutor" : "Talk with your tutor"}</h2>
              <p className="mt-1 text-sm text-amber-50/70">
                {study ? "One prompt at a time: understand your phrase, build it yourself, then try a small variation. Ask about anything you do not understand." : "A hands-free voice conversation. The tutor listens, talks back, and helps you as you go. Just start talking."}
              </p>

              {!entryStudy ? <div className="mt-5">
                <LanguagePillRow
                  pills={pills}
                  selected={theirs}
                  paired={mine}
                  caption="I want to practice · Quiero practicar"
                  sheetOpen={sheetOpen}
                  onSelect={selectLanguage}
                  onOpenSheet={() => setSheetOpen(true)}
                />
              </div> : <p className="mt-4 text-sm text-amber-100">{languageNative(target)} · {languageNative(learner)}</p>}

              {!entryStudy ? <PreparedStudyPicker target={target} learner={learner} selected={study} onSelect={(ref, phrase) => {
                setStudy(ref);
                setStudyPhrase(phrase);
              }} /> : null}

              <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-emerald-100/50">
                Level
              </label>
              <div className="mt-2 flex gap-2">
                {(["beginner", "intermediate", "advanced"] as TutorLevel[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    aria-pressed={level === lv}
                    onClick={() => setLevel(lv)}
                    className={`flex-1 rounded-2xl border px-2 py-2.5 text-xs font-medium capitalize transition ${
                      level === lv
                        ? "border-amber-300/50 bg-amber-400 text-stone-950"
                        : "border-white/10 bg-white/5 text-amber-100/80"
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>

              {!study ? <>
              <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-emerald-100/50">
                Topic (optional)
              </label>
              <input
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g. ordering at a restaurant, baseball"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[rgba(36,30,24,0.8)] px-3 py-3 text-base text-white outline-none placeholder:text-amber-100/30 focus:border-amber-300/50"
              />
              </> : null}
            </div>

            {error ? (
              <p className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-sm text-amber-100/80">
                {notice}
              </p>
            ) : null}

            {quotaBlocked && balance ? (
              <OutOfMinutes
                balance={balance}
                busy={packBusy}
                onSeePlans={() => setShowPaywall(true)}
                onBuyPack={
                  tier === "basic" || tier === "premium" || tier === "comp"
                    ? (pack) => {
                        setPackBusy(`pack-${pack}`);
                        startPackCheckout(pack).catch((e) => {
                          setError(e instanceof Error ? e.message : "Could not start checkout.");
                          setPackBusy(null);
                        });
                      }
                    : undefined
                }
              />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void start()}
                  disabled={!!entryStudy && !studyReady}
                  className="flex h-16 items-center justify-center gap-3 rounded-2xl border border-amber-300/30 bg-stone-50 text-lg font-semibold text-stone-900 transition active:scale-[0.99] hover:bg-white"
                >
                  <span className="inline-block h-5 w-5 rounded-full bg-emerald-500" />
                  Start talking · {targetName}
                </button>
                <p className="text-center text-xs text-amber-100/40">
                  {unlimited
                    ? "Hands-free · auto-pauses after 20s of silence · 10-min sessions"
                    : !usageReady || !balance
                      ? "Checking your minutes…"
                      : `${joinBilingual(minutesLabel(balance.remainingSeconds))} left · auto-pauses after 20s of silence`}
                </p>
              </>
            )}
          </section>
        ) : (
          // ── Live call ──
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[rgba(20,16,14,0.86)] px-4 py-3">
              <span className="flex items-center gap-2 text-sm">
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    active ? "animate-pulse bg-emerald-400" : "bg-amber-300"
                  }`}
                />
                <span className="text-amber-100/80">
                  {connecting ? "Connecting…" : `Live · ${targetName}`}
                </span>
              </span>
              <span className="font-mono text-sm text-amber-100/70">
                {fmt(elapsed)} <span className="text-amber-100/30">/ {fmt(remaining)} left</span>
              </span>
            </div>

            <div
              ref={feedRef}
              className="flex-1 space-y-2 overflow-y-auto rounded-3xl border border-white/10 bg-[rgba(18,44,36,0.5)] p-4"
              style={{ maxHeight: "46vh" }}
            >
              {lines.length === 0 && !live ? (
                <p className="py-8 text-center text-sm text-amber-100/40">
                  Say hello to get started…
                </p>
              ) : null}
              {lines.map((ln, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                    ln.role === "tutor"
                      ? "bg-white/5 text-emerald-50"
                      : "ml-auto bg-amber-400/15 text-amber-50"
                  }`}
                >
                  {ln.text}
                </div>
              ))}
              {live ? (
                <div className="max-w-[85%] rounded-2xl bg-white/5 px-3.5 py-2 text-sm text-emerald-50/80">
                  {live}
                </div>
              ) : null}
            </div>

            {error ? (
              <p className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                {error}
              </p>
            ) : null}

            {/* Steering */}
            <div className="flex flex-wrap gap-1.5">
              {(study ? [STEER_CHIPS[0], { label: `Explain in ${languageNative(learner)}`, directive: `Please explain briefly in ${languageNative(learner)}, then return to the current practice prompt.` }] : STEER_CHIPS).map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => sendSteer(c.directive)}
                  disabled={!active}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-amber-100/80 transition active:scale-95 disabled:opacity-40"
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={steerText}
                onChange={(e) => setSteerText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitSteer()}
                placeholder="Tell the tutor what to do…"
                disabled={!active}
                className="flex-1 rounded-2xl border border-white/10 bg-[rgba(36,30,24,0.8)] px-3 py-2.5 text-sm text-white outline-none placeholder:text-amber-100/30 focus:border-amber-300/50 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={submitSteer}
                disabled={!active || !steerText.trim()}
                className="rounded-2xl border border-amber-300/30 bg-amber-400/90 px-4 text-sm font-medium text-stone-950 disabled:opacity-40"
              >
                Send
              </button>
            </div>

            {/* Controls */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleMute}
                disabled={!active}
                className={`flex-1 rounded-2xl border px-3 py-3 text-sm font-medium transition disabled:opacity-40 ${
                  muted
                    ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                    : "border-white/10 bg-white/5 text-amber-100/80"
                }`}
              >
                {muted ? "🔇 Mic off" : "🎙️ Mic on"}
              </button>
              <button
                type="button"
                onClick={end}
                className="flex-1 rounded-2xl border border-rose-400/40 bg-rose-500/20 px-3 py-3 text-sm font-semibold text-rose-100 transition active:scale-[0.99]"
              >
                End conversation
              </button>
            </div>
          </section>
        )}
      </div>

      <LanguageSheet
        open={sheetOpen}
        selected={theirs}
        paired={mine}
        caption="I want to practice · Quiero practicar"
        onSelect={selectLanguage}
        onClose={() => setSheetOpen(false)}
      />
    </main>
  );
}
