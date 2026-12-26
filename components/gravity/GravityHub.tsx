"use client";

import { useEffect, useState } from "react";
import {
  wordTiles,
  type GravityDirection,
} from "@/lib/gravity/lesson";
import {
  advanceGravity,
  answerFor,
  freshGravity,
  gravityStorageKey,
  readGravity,
  saveGravity,
  submitGravity,
  type GravityProgress,
} from "@/lib/gravity/progress";
import { sessionLesson, type GravitySession } from "@/lib/gravity/discussion";
import { MusicalDiscussion } from "./MusicalDiscussion";
import { getTutorModule } from "@/lib/tutor/modules";
import { studyEnabled } from "@/lib/release";

const button =
  "min-h-[44px] rounded-xl border border-amber-200/30 bg-amber-400/10 px-4 py-2 text-sm text-amber-50 transition hover:bg-amber-300/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:opacity-40";
const primary =
  "min-h-[44px] rounded-xl border border-amber-200/30 bg-amber-300 px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:opacity-40";
type Tab = "Today" | "Sessions" | "Arcade";

export function GravityHub({
  userId,
  onClose,
}: {
  userId: string;
  onClose: () => void;
}): JSX.Element {
  const [direction, setDirection] = useState<GravityDirection>("en-es");
  const [session, setSession] = useState<GravitySession>("starter");
  return (
    <main className="min-h-screen px-4 pb-12 pt-6">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-amber-200/65">
              Project Gravity · Preview
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-amber-100">
              A little practice. A new possibility.
            </h1>
          </div>
        </header>
        <button type="button" className={button} onClick={onClose}>
          ← Tutor · Crawl / Walk / Run
        </button>
        <label className="flex flex-col gap-2 text-sm text-amber-100">
          Practice direction · Dirección
          <select
            className={button}
            value={direction}
            onChange={(e) => setDirection(e.target.value as GravityDirection)}
          >
            <option value="en-es">English → Español</option>
            <option value="es-en">Español → English</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm text-amber-100">
          Session · Sesión
          <select className={button} value={session} onChange={(e) => setSession(e.target.value as GravitySession)}>
            <option value="starter">Want / need · Querer / necesitar</option>
            <option value="past">Discussion 01 · Week 1 · Lo que pasó</option>
          </select>
        </label>
        <LessonExperience
          key={`${userId}:${direction}:${session}`}
          session={session}
          userId={userId}
          direction={direction}
        />
        <nav
          aria-label="Existing learning tools"
          className="flex flex-wrap gap-3 border-t border-white/10 pt-4"
        >
          <button type="button" className={button} onClick={onClose}>
            Existing Tutor · Tutor actual
          </button>
          <a className={button} href="/games">
            Word Shot / See It, Say It · Juegos
          </a>
          {studyEnabled() ? (
            <a className={button} href="/study">
              Study · Estudio
            </a>
          ) : null}
        </nav>
        <p className="text-xs leading-relaxed text-amber-100/60">
          Construction practice only · Solo construcción de frases. No
          pronunciation score, XP, streaks or leaderboard. Saved for this
          account and direction on this device; not synced.
        </p>
      </div>
    </main>
  );
}

function LessonExperience({
  userId,
  direction,
  session,
}: {
  userId: string;
  direction: GravityDirection;
  session: GravitySession;
}): JSX.Element {
  const lesson = sessionLesson(direction, session);
  const key = gravityStorageKey(userId, lesson);
  const [tab, setTab] = useState<Tab>("Today");
  const [progress, setProgress] = useState<GravityProgress>(freshGravity);
  const [ready, setReady] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [resetting, setResetting] = useState(false);
  const es = lesson.target === "es";
  const say = (en: string, spanish: string): string => (es ? en : spanish);
  useEffect(() => {
    setProgress(readGravity(key, sessionLesson(direction, session)));
    setReady(true);
  }, [key, direction, session]);
  function update(next: GravityProgress): void {
    setProgress(next);
    setPersistent(saveGravity(key, next));
  }
  const challenge = lesson.challenges[progress.round];
  const complete = !challenge;
  const locked = progress.result === "correct";
  const answer = complete ? "" : answerFor(progress, lesson);
  const tiles = challenge ? wordTiles(challenge) : [];
  const intent = getTutorModule(lesson.moduleId)!;
  function edit(change: Partial<GravityProgress>): void {
    update({ ...progress, ...change, result: null });
  }
  if (!ready) return <p role="status">Loading practice…</p>;
  return (
    <>
      <nav aria-label="Learning hub" className="grid grid-cols-3 gap-2">
        {(["Today", "Sessions", "Arcade"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            className={tab === name ? primary : button}
            onClick={() => setTab(name)}
          >
            {name}
            <span className="block text-xs">
              {{ Today: "Hoy", Sessions: "Sesiones", Arcade: "Juegos" }[name]}
            </span>
          </button>
        ))}
      </nav>
      {tab === "Today" && session === "past" ? (
        <MusicalDiscussion direction={direction} onPractice={() => setTab("Arcade")} />
      ) : tab === "Today" ? (
        <section className="rounded-3xl border border-amber-200/20 bg-gradient-to-br from-amber-300/15 to-stone-900 p-6">
          <p className="text-xs uppercase tracking-widest text-amber-200/70">
            01 / {es ? intent.title : intent.titleEs}
          </p>
          <h2 className="mt-3 text-2xl font-semibold text-white">
            {say("From knowing it to saying it.", "De reconocer a construir.")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-amber-100/80">
            {say(
              "One pattern. Three ways to make it yours. Read the practice verse, build sentences, then recall and transfer without tiles.",
              "Un patrón. Tres maneras de hacerlo tuyo. Lee los versos, construye frases y luego recuerda y aplica sin fichas.",
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              className={primary}
              type="button"
              onClick={() => setTab("Sessions")}
            >
              {say("Explore session", "Explorar sesión")}
            </button>
            <button
              className={button}
              type="button"
              onClick={() => setTab("Arcade")}
            >
              {complete
                ? say("See results", "Ver resultados")
                : progress.round || progress.selected.length
                  ? say("Resume practice", "Continuar práctica")
                  : "Sentence Builder"}
            </button>
          </div>
          <p className="mt-4 text-xs text-amber-100/60">
            {Math.min(progress.round, 5)} / 5{" "}
            {say("challenges completed", "retos completados")}
          </p>
        </section>
      ) : tab === "Sessions" && session === "past" ? (
        <>
          <MusicalDiscussion direction={direction} onPractice={() => setTab("Arcade")} />
          <section className="rounded-3xl border border-white/15 p-5">
            <h2 className="text-lg font-semibold text-white">{say("Practice lyrics · selected lines", "Letra de práctica · selección")}</h2>
            <ol className="mt-3 space-y-4">
              {lesson.lyrics.map((line) => (
                <li key={line.en}>
                  <p lang={lesson.target} className="text-lg text-white">{line[lesson.target]}</p>
                  <p lang={lesson.learner} className="text-sm text-amber-100/70">{line[lesson.learner]}</p>
                </li>
              ))}
            </ol>
          </section>
        </>
      ) : tab === "Sessions" ? (
        <section className="rounded-3xl border border-white/15 bg-white/[0.04] p-5">
          <p className="text-xs uppercase tracking-widest text-amber-200/70">
            Sessions · Sesiones / 01
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">
            {lesson.challenges[0].phrase.target}
          </h2>
          <p className="mt-1 text-sm text-amber-100/70">
            {lesson.challenges[0].phrase.meaning}
          </p>
          <p className="mt-4 text-xs text-amber-100/60">
            {say(
              "Original practice verse · read in both languages",
              "Versos originales de práctica · lee en ambos idiomas",
            )}
          </p>
          <ol className="my-4 space-y-4">
            {lesson.lyrics.map((line) => (
              <li key={line.en}>
                <p lang="es" className="text-lg text-white">
                  {line.es}
                </p>
                <p lang="en" className="text-sm text-amber-100/70">
                  {line.en}
                </p>
              </li>
            ))}
          </ol>
          {lesson.audio ? (
            <audio
              controls
              preload="none"
              src={lesson.audio.src}
              aria-label="Authorized lesson audio"
            />
          ) : (
            <p className="rounded-xl border border-dashed border-white/20 p-3 text-sm text-amber-100/70">
              {say(
                "Audio coming later — no approved recording is attached. Reading is ready now.",
                "Audio pendiente: no hay una grabación autorizada. Ya puedes leer.",
              )}
            </p>
          )}
          <button
            type="button"
            className={primary + " mt-4"}
            onClick={() => setTab("Arcade")}
          >
            {say("Play Sentence Builder", "Jugar a construir frases")}
          </button>
        </section>
      ) : (
        <section
          className="rounded-3xl border border-white/15 bg-white/[0.04] p-5"
          aria-labelledby="game-title"
        >
          <p className="text-xs uppercase tracking-widest text-amber-200/70">
            Arcade · Juegos
          </p>
          <h2 id="game-title" className="mt-2 text-xl font-semibold text-white">
            Sentence Builder
          </h2>
          {complete ? (
            <div className="mt-4">
              <h3 className="text-lg text-emerald-200">
                {say(
                  "You built, recalled and transferred it.",
                  "Construiste, recordaste y aplicaste el patrón.",
                )}
              </h3>
              <p className="mt-3 text-sm text-amber-100/80">
                {say(
                  "Five construction challenges complete. This is practice feedback, not pronunciation mastery. Try speaking next in the existing Tutor.",
                  "Cinco retos de construcción completos. Es práctica, no dominio de pronunciación. Sigue hablando en el Tutor actual.",
                )}
              </p>
            </div>
          ) : (
            <>
              <p className="mt-3 text-sm text-amber-100/65">
                {progress.round + 1} / 5 ·{" "}
                {progress.round < 3
                  ? say("Build the sentence", "Construye la frase")
                  : progress.round === 3
                    ? say("Recall · no word tiles", "Recuerda · sin fichas")
                    : say(
                        "Transfer · a new sentence",
                        "Aplica · una frase nueva",
                      )}
              </p>
              <p className="mt-4 text-lg text-white" lang={lesson.learner}>
                {challenge.phrase.meaning}
              </p>
              {progress.round < 3 ? (
                <>
                  <p className="mt-2 text-sm text-amber-200/80">
                    {challenge.pattern}
                  </p>
                  <div
                    aria-label="Your sentence"
                    aria-live="polite"
                    lang={lesson.target}
                    className="my-4 min-h-[70px] rounded-2xl border border-dashed border-amber-200/35 p-3 text-lg text-white"
                  >
                    {answer || say("Tap words to build…", "Toca las palabras…")}
                  </div>
                  <div aria-label="Word tiles" className="flex flex-wrap gap-2">
                    {tiles.map((word, i) => (
                      <button
                        key={i}
                        type="button"
                        className={button}
                        lang={lesson.target}
                        disabled={locked || progress.selected.includes(i)}
                        onClick={() =>
                          edit({ selected: [...progress.selected, i] })
                        }
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      className={button}
                      disabled={locked || !progress.selected.length}
                      onClick={() =>
                        edit({ selected: progress.selected.slice(0, -1) })
                      }
                    >
                      {say("Undo", "Deshacer")}
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={locked || !progress.selected.length}
                      onClick={() => edit({ selected: [] })}
                    >
                      {say("Clear sentence", "Borrar frase")}
                    </button>
                  </div>
                </>
              ) : (
                <label className="mt-4 flex flex-col gap-2 text-sm text-amber-100">
                  {say("Write it from memory", "Escríbelo de memoria")}
                  <input
                    lang={lesson.target}
                    autoComplete="off"
                    spellCheck={false}
                    className={button + " w-full"}
                    value={progress.draft}
                    maxLength={300}
                    disabled={locked}
                    onChange={(e) => edit({ draft: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter")
                        update(submitGravity(progress, lesson));
                    }}
                  />
                </label>
              )}
              <div
                role="status"
                className="mt-4 min-h-[48px] text-sm text-amber-100"
              >
                {progress.result === "correct"
                  ? say(
                      "Correct construction. Ready for the next challenge.",
                      "Construcción correcta. Sigue con el próximo reto.",
                    )
                  : progress.result === "incorrect"
                    ? progress.round < 3
                      ? `${say("Try this order, then rebuild:", "Prueba este orden y reconstruye:")} ${challenge.phrase.target}`
                      : say(
                          "Not quite. Keep the meaning and check the verb and word order, then retry.",
                          "Casi. Mantén el significado y revisa el verbo y el orden; inténtalo de nuevo.",
                        )
                    : say(
                        "Case and punctuation are flexible. Meaning and word order count.",
                        "Mayúsculas y puntuación son flexibles. El significado y el orden cuentan.",
                      )}
              </div>
              {locked ? (
                <button
                  type="button"
                  className={primary}
                  onClick={() => update(advanceGravity(progress, lesson))}
                >
                  {say("Next challenge", "Siguiente reto")}
                </button>
              ) : (
                <button
                  type="button"
                  className={primary}
                  disabled={!answer.trim()}
                  onClick={() => update(submitGravity(progress, lesson))}
                >
                  {say("Check sentence", "Comprobar frase")}
                </button>
              )}
            </>
          )}
        </section>
      )}
      {!persistent ? (
        <p role="alert" className="text-sm text-amber-200">
          {say(
            "Storage is unavailable. You can keep practicing, but progress will not survive reload.",
            "No se puede guardar. Puedes practicar, pero el progreso se perderá al recargar.",
          )}
        </p>
      ) : null}
      {resetting ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-amber-100">
            {say(
              "Reset this direction only?",
              "¿Reiniciar solo esta dirección?",
            )}
          </p>
          <button
            type="button"
            className={button}
            onClick={() => {
              update(freshGravity());
              setResetting(false);
            }}
          >
            {say("Confirm reset", "Confirmar reinicio")}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => setResetting(false)}
          >
            {say("Cancel", "Cancelar")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={button}
          onClick={() => setResetting(true)}
        >
          {say("Reset preview progress", "Reiniciar progreso de prueba")}
        </button>
      )}
    </>
  );
}
