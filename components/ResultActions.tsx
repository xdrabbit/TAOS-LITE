"use client";

import { useEffect, useState } from "react";
import { TextOnlyNote } from "./TextOnly";

// The home result card's actions: ONE big Play, and everything else behind
// "More · Más".
//
// Tom, 2026-12-05, iPhone Pro: the card's header carried Flip · Redo · Share ·
// Play as four small pills beside its label, in a row that did not wrap. It
// measured 342 px in English and 406 px in Spanish, starting 144 px into the
// screen, so the whole page laid out 486 / 545 px wide on a 393 px phone and slid
// sideways — and with unsteady hands a 30 px pill on a page that pans is a
// button you press four times (tests/live-fire/home-width-browser-check.mjs
// has the numbers; tests/nav-tap-targets.test.ts has the same story for the
// header, 8/31).
//
// So the row is two controls that cannot outgrow the card — Play takes
// whatever width is left, More is a fixed square — and the three occasional
// actions are full-width rows in a sheet, where a label can be as long as its
// language needs.
//
// What each action DOES is untouched: this component only decides where the
// button is. A handler that is not passed is an action that is not offered
// (Flip under auto-detect, Redo for anyone the server did not keep a clip
// for, Share and Play for a text-only language), exactly as before.

export interface ResultActionsLabels {
  play: string;
  playAria: string;
  more: string;
  moreAria: string;
  flip: string;
  flipAria: string;
  flipTitle: string;
  redo: string;
  redoBusy: string;
  share: string;
  close: string;
}

export interface ResultActionsProps {
  labels: ResultActionsLabels;
  /** Absent for a text-only language: the note stands where Play would be. */
  onPlay?: () => void;
  speaking?: boolean;
  onFlip?: () => void;
  flipDisabled?: boolean;
  onRedo?: () => void;
  redoBusy?: boolean;
  onShare?: () => void;
  shareDisabled?: boolean;
}

// 56 px: a row a thumb cannot miss, with 8 px between rows so a slip lands on
// the gap rather than on the neighbour.
const ROW =
  "flex min-h-[56px] w-full items-center gap-4 rounded-2xl border px-5 text-left text-lg font-medium transition active:scale-[0.99] disabled:opacity-50";

export function ResultActions({
  labels,
  onPlay,
  speaking = false,
  onFlip,
  flipDisabled = false,
  onRedo,
  redoBusy = false,
  onShare,
  shareDisabled = false
}: ResultActionsProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const hasMore = Boolean(onFlip || onRedo || onShare);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Close first, then act — in the same tap. Share hands a file to
  // navigator.share and Flip blesses the audio element, and both need the
  // user's gesture, so the handler is called here and never deferred.
  function choose(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <div data-result-actions="" className="flex min-w-0 items-stretch gap-2">
      {onPlay ? (
        <button
          type="button"
          data-play-button=""
          onClick={onPlay}
          aria-label={labels.playAria}
          className={`flex min-h-[56px] min-w-0 flex-1 items-center justify-center gap-3 rounded-2xl border border-emerald-300/40 px-4 text-xl font-semibold text-emerald-50 transition active:scale-[0.99] ${
            speaking ? "bg-emerald-400/40" : "bg-emerald-400/20"
          }`}
        >
          <span aria-hidden="true" className="text-2xl">
            {speaking ? "🔊" : "🔈"}
          </span>
          <span className="min-w-0 truncate">{labels.play}</span>
        </button>
      ) : (
        // No Play button rather than a dead one: a control that does nothing
        // when tapped is worse than no control.
        <TextOnlyNote className="min-h-[56px] min-w-0 flex-1 justify-center border border-white/10 bg-white/5 px-4 text-emerald-100/60" />
      )}
      {hasMore ? (
        <button
          type="button"
          data-more-button=""
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={labels.moreAria}
          className="flex min-h-[56px] w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-emerald-50 transition active:scale-[0.99]"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            ⋯
          </span>
          <span className="mt-0.5 text-[11px] normal-case tracking-normal">{labels.more}</span>
        </button>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          {/* Tap outside: the whole backdrop is one button. */}
          <button
            type="button"
            data-more-backdrop=""
            tabIndex={-1}
            aria-label={labels.close}
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/60"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={labels.moreAria}
            data-more-menu=""
            className="relative mx-auto flex w-full max-w-md flex-col gap-2 rounded-t-3xl border border-white/10 bg-[rgb(20,16,14)] p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-base normal-case tracking-normal"
          >
            {onFlip ? (
              <button
                type="button"
                data-more-row="flip"
                onClick={() => choose(onFlip)}
                disabled={flipDisabled}
                title={labels.flipTitle}
                aria-label={labels.flipAria}
                className={`${ROW} border-amber-300/30 bg-amber-400/10 text-amber-100`}
              >
                <span aria-hidden="true" className="w-7 text-center text-2xl">
                  ⇄
                </span>
                <span className="min-w-0">{labels.flip}</span>
              </button>
            ) : null}
            {onRedo ? (
              <button
                type="button"
                data-more-row="redo"
                data-redo-button=""
                onClick={() => choose(onRedo)}
                disabled={redoBusy}
                aria-label={labels.redo}
                className={`${ROW} border-sky-300/30 bg-sky-400/10 text-sky-100`}
              >
                <span aria-hidden="true" className="w-7 text-center text-2xl">
                  ↻
                </span>
                <span className="min-w-0">{redoBusy ? labels.redoBusy : labels.redo}</span>
              </button>
            ) : null}
            {onShare ? (
              <button
                type="button"
                data-more-row="share"
                onClick={() => choose(onShare)}
                disabled={shareDisabled}
                aria-label={labels.share}
                className={`${ROW} border-white/10 bg-white/5 text-emerald-50`}
              >
                <span aria-hidden="true" className="w-7 text-center text-2xl">
                  ↗
                </span>
                <span className="min-w-0">{labels.share}</span>
              </button>
            ) : null}
            <button
              type="button"
              data-more-row="close"
              onClick={() => setOpen(false)}
              className={`${ROW} mt-2 justify-center border-white/10 bg-transparent text-amber-100/80`}
            >
              {labels.close}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
