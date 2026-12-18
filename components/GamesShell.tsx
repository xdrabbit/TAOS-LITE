"use client";

import { useState } from "react";
import { ExitHome } from "@/components/ExitHome";
import { SeeItSayItGame } from "@/components/games/SeeItSayItGame";
import { WordShotGame } from "@/components/games/WordShotGame";
import { copyFor } from "@/lib/chrome/copy";
import { useLanguagePair } from "@/lib/translate/useLanguagePair";

// /games — founders only (lib/release.ts gamesVisibleTo), 2026-12-18.
//
// Two word games Tom played as artifact pages and called a go: Word Shot (tap
// the right translation against the clock) and See It, Say It (say it out loud
// through the keyboard's mic). The word games are the "reason to return" half
// of the pair decision (2026-09-03): call is why you install, the game is why
// you come back. Both run entirely on the phone — no route, no spend — so the
// founders gate on the page is the whole gate.
//
// The words are the built-in starter deck in lib/games/words.ts. Loading them
// from your own conversations is the next step (ENHANCEMENTS.md).

type Game = "word-shot" | "see-say";

export function GamesShell(): JSX.Element {
  const { mine } = useLanguagePair();
  const c = copyFor(mine);
  const [game, setGame] = useState<Game | null>(null);

  return (
    <main className="min-h-screen bg-[#140C09] bg-[repeating-linear-gradient(0deg,rgba(255,106,26,0.05)_0px,rgba(255,106,26,0.05)_1px,transparent_1px,transparent_40px),repeating-linear-gradient(90deg,rgba(255,106,26,0.05)_0px,rgba(255,106,26,0.05)_1px,transparent_1px,transparent_40px)] px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] text-[#FFF7F2]">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <header className="flex items-center gap-3">
          <ExitHome lang={mine} />
          <h1 className="text-lg font-semibold tracking-tight text-[#FF8A3D]">{c.gamesTitle}</h1>
          {game ? (
            <button
              type="button"
              data-games-back=""
              onClick={() => setGame(null)}
              className="ml-auto min-h-[44px] rounded-full border border-[#4A2E22] bg-[#1F130E] px-4 text-sm font-semibold text-[#FFF7F2]"
            >
              {c.gamesBack}
            </button>
          ) : null}
        </header>

        {game === "word-shot" ? (
          <WordShotGame c={c} />
        ) : game === "see-say" ? (
          <SeeItSayItGame c={c} />
        ) : (
          <section data-games-picker="" className="flex flex-col gap-4">
            <p className="text-sm text-[#C9B8AE]">{c.gamesIntro}</p>
            {(
              [
                ["word-shot", "Word Shot", c.gamesWordShotBlurb],
                ["see-say", "See It, Say It", c.gamesSeeSayBlurb]
              ] as const
            ).map(([id, name, blurb]) => (
              <button
                key={id}
                type="button"
                data-games-pick={id}
                onClick={() => setGame(id)}
                className="flex min-h-[96px] items-center gap-4 rounded-3xl border border-[#4A2E22] bg-[#1F130E] p-5 text-left transition active:scale-[0.99]"
              >
                <svg width="40" height="40" viewBox="0 0 44 44" aria-hidden="true" fill="none" className="flex-none">
                  <path
                    d="M22 4c2 6 9 9 9 17a9 9 0 0 1-18 0c0-4.5 2.5-7 3.5-9 1 3 3 4.5 4.5 4.5C20 12 22 8.5 22 4z"
                    fill="#FF6A1A"
                  />
                  <rect x="6" y="34" width="32" height="7" rx="3.5" stroke="#FFF7F2" strokeWidth="2" />
                </svg>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-xl font-bold">{name}</span>
                  <span className="text-sm text-[#C9B8AE]">{blurb}</span>
                </span>
                <span className="rounded-xl bg-[#FF6A1A] px-3 py-2 text-sm font-bold text-[#140C09]">{c.gamesPlay}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
