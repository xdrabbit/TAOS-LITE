"use client";

import { useEffect, useState } from "react";
import { approvedSongUrl, discussionDay, pastDiscussion } from "@/lib/gravity/discussion";
import type { GravityDirection } from "@/lib/gravity/lesson";

const configuredSongs = [
  process.env.NEXT_PUBLIC_GRAVITY_SONG_1,
  process.env.NEXT_PUBLIC_GRAVITY_SONG_2,
].map(approvedSongUrl);

export function MusicalDiscussion({ direction, onPractice }: {
  direction: GravityDirection;
  onPractice: () => void;
}): JSX.Element {
  const target = direction === "en-es" ? "es" : "en";
  const learner = target === "es" ? "en" : "es";
  const say = (en: string, es: string) => learner === "en" ? en : es;
  const [day, setDay] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [recall, setRecall] = useState(false);
  const activeDay = selectedDay ?? day;
  useEffect(() => {
    const refresh = () => setDay(discussionDay(new Date()));
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <section aria-labelledby="discussion-title" className="rounded-3xl border border-amber-200/25 bg-amber-300/10 p-5">
      <p className="text-xs uppercase tracking-widest text-amber-200/70">
        {say("Discussion 01 · Week 1 · Preview", "Discusión 01 · Semana 1 · Prueba")}
      </p>
      <h2 id="discussion-title" className="mt-2 text-xl font-semibold text-white">
        {pastDiscussion.title[learner]}
      </h2>
      <p className="mt-4 text-xs uppercase text-amber-100/70">
        {say("Phrase of the day", "Frase del día")}
      </p>
      <p lang={target} className="mt-1 text-xl text-white">{pastDiscussion.days[activeDay][target]}</p>
      <p lang={learner} className="text-sm text-amber-100/80">{pastDiscussion.days[activeDay][learner]}</p>
      <div className="my-4 grid grid-cols-7 gap-1" aria-label={say("Practice day", "Día de práctica")}>
        {pastDiscussion.days.map((_, index) => (
          <button type="button" key={index} aria-pressed={index === activeDay}
            aria-label={say("Day ", "Día ") + (index + 1)}
            className={"min-h-[44px] rounded-lg border border-amber-200/30 text-sm " +
              (index === activeDay ? "bg-amber-300 text-stone-950" : "text-amber-100")}
            onClick={() => setSelectedDay(index)}>
            {index + 1}
          </button>
        ))}
      </div>
      <h3 className="text-lg font-semibold text-white">{say("Weekly memorization", "Memorización semanal")}</h3>
      <p lang={learner} className="mt-2 text-sm leading-relaxed text-amber-100/80">{pastDiscussion.passage[learner]}</p>
      {!recall && <p lang={target} className="mt-3 text-lg leading-relaxed text-white">{pastDiscussion.passage[target]}</p>}
      <button type="button" className="mt-3 min-h-[44px] rounded-xl border border-amber-200/30 px-4 text-amber-100"
        aria-pressed={recall} onClick={() => setRecall(!recall)}>
        {recall ? say("Reveal passage", "Mostrar pasaje") : say("Hide and recite", "Ocultar y recitar")}
      </button>
      <h3 className="mt-5 text-lg font-semibold text-white">{pastDiscussion.songTitle[target]}</h3>
      <p className="text-sm text-amber-100/70">{pastDiscussion.songTitle[learner]} · Acoustic alternative</p>
      <div className="mt-3 flex flex-col gap-2">
        {configuredSongs.map((url, index) => url && (
          <a key={index} href={url} target="_blank" rel="noopener noreferrer"
            className="flex min-h-[44px] items-center rounded-xl border border-amber-200/30 px-4 text-amber-100">
            {say("Listen on Suno · Version ", "Escuchar en Suno · Versión ")}{index + 1}
          </a>
        ))}
        {!configuredSongs.some(Boolean) && <p className="text-sm text-amber-100/70">
          {say("Song links are not configured in this preview.", "Los enlaces musicales no están configurados en esta prueba.")}
        </p>}
      </div>
      <button type="button" className="mt-4 min-h-[44px] rounded-xl bg-amber-300 px-4 font-semibold text-stone-950" onClick={onPractice}>
        {say("Practice with Sentence Builder", "Practicar con el constructor de frases")}
      </button>
      <p className="mt-3 text-xs text-amber-100/60">{say("Curated demo week repeats. No email or playback-based mastery yet.", "Semana de prueba repetida. Aún sin correos ni dominio por escuchar.")}</p>
    </section>
  );
}
