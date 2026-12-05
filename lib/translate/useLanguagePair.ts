"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import type { LanguageCode } from "@/lib/languages/catalog";
import {
  DEFAULT_PAIR,
  nextPair,
  readStoredPair,
  writeStoredPair,
  type PairLangCode
} from "./pair";
import {
  DEFAULT_RECENT,
  readStoredRecent,
  rememberLanguage,
  visiblePills,
  writeStoredRecent
} from "./pinned";

// The pair, the row, and the sheet as ONE piece of state — because three
// screens now hold it and they were never going to hold it identically.
//
// /translate had all of this inline. /live and /tabletop were hard-coded
// EN⇄ES. Copying the restore-from-localStorage effect and the recency
// bookkeeping into each of them is how you end up with a phone whose pair
// depends on which screen you opened first. The pair is ONE answer to "what
// languages is this phone working between right now?" (lib/translate/pair.ts
// says so), so it gets one reader and one writer.
//
// ── What the two sides mean ────────────────────────────────────────────────
// [mine, theirs]. `mine` is the phone owner; `theirs` is whoever is on the
// other side of the conversation. That is stable across the screens; what
// MOVES is which side the translation comes out in, because the screens do
// different jobs:
//
//   /translate — you speak, it comes out in THEIRS (you are talking to them)
//   /live      — they speak, it comes out in MINE (they are talking near you)
//   /tabletop  — both, turn by turn; each end hears the other's
//
// So a phone left on [en, it] after ordering dinner in Italian is already
// right for /live at that same table: no taps, and the summaries arrive in
// English. Getting this backwards would have made the persisted pair worse
// than useless on /live — the one screen where you are the listener.
//
// The pill highlighted solid is always THEIRS, on every screen: "the other
// language in play". Each screen captions its own row so nobody has to guess
// which direction that implies.

export interface LanguagePairSelection {
  pair: readonly [PairLangCode, PairLangCode];
  /** pair[0] — the phone owner's language. */
  mine: PairLangCode;
  /** pair[1] — the other side, and the solid pill. */
  theirs: PairLangCode;
  /** The working set to draw, catalog-ordered (lib/translate/pinned.ts). */
  pills: readonly PairLangCode[];
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
  /**
   * The tap rule: pick a language, or tap your own side to flip. With
   * `lockMine` the flip is off and your own side is inert (see below).
   */
  selectLanguage: (code: LanguageCode) => void;
  /** True while your own side is inert, so the row can draw it that way. */
  mineLocked: boolean;
  /**
   * Set the pair outright — for History → Reload, where a past turn decides
   * both languages at once and no sequence of taps is being made. Everything
   * else about a change is the same as a tap: remembered on the row, stored
   * on the phone, `onPairChange` called. The same pair is a no-op.
   */
  replacePair: (next: readonly [PairLangCode, PairLangCode]) => void;
}

export interface LanguagePairOptions {
  /**
   * Turn OFF the tap-your-own-side flip, and say so to the row that draws it.
   *
   * /call sets this for the duration of a call. There the pair is half of a
   * handshake with another phone, so a flip is not a local preference: it
   * re-points the live interpreter, announces the new language over the data
   * channel, and persists to localStorage — three consequences for one tap on
   * a pill whose own label ("You hear this") reads like a destination. Tom
   * hit exactly that on 9/3. The lobby keeps the flip; a call does not.
   *
   * Reactive on purpose: it moves when the phase does, and `selectLanguage`
   * is rebuilt with it.
   */
  lockMine?: boolean;
  /**
   * Called whenever the pair actually changes — a pick, a flip, or the
   * restore at mount. NOT called for a tap that changed nothing (tapping the
   * language already selected), so a screen can safely tear down a turn in
   * here without wiping something someone is still reading.
   */
  onPairChange?: (pair: readonly [PairLangCode, PairLangCode]) => void;
}

// The pair a phone with NOTHING stored starts in. The root layout fills this
// from the request's Accept-Language header (lib/translate/deviceLanguage.ts)
// so a first-time visitor's pair follows their phone, decided on the server
// and rendered once. Without a provider — tests, anything mounted outside the
// layout — it is DEFAULT_PAIR, exactly as before.
const DevicePairContext = createContext<readonly [PairLangCode, PairLangCode]>(DEFAULT_PAIR);

export function DevicePairProvider({
  pair,
  children
}: {
  pair: readonly [PairLangCode, PairLangCode];
  children?: ReactNode;
}): JSX.Element {
  return createElement(DevicePairContext.Provider, { value: pair }, children);
}

export function useLanguagePair(options: LanguagePairOptions = {}): LanguagePairSelection {
  const { onPairChange, lockMine = false } = options;
  const devicePair = useContext(DevicePairContext);
  const [pair, setPair] = useState<readonly [PairLangCode, PairLangCode]>(devicePair);
  const [recent, setRecent] = useState<readonly PairLangCode[]>(DEFAULT_RECENT);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Keep the callback in a ref so the restore effect below stays a mount-only
  // effect: screens pass an inline arrow, and depending on it would re-run the
  // restore (and re-clear the screen) on every render.
  const changeRef = useRef(onPairChange);
  useEffect(() => {
    changeRef.current = onPairChange;
  }, [onPairChange]);

  // Restore the last languages used on this phone — Tom's is EN⇄IT while
  // Liz's is ES⇄IT, and neither should have to re-pick every time the app is
  // opened, on any screen.
  useEffect(() => {
    // The row is restored even when the pair isn't: a phone that has reached
    // for Italian and French should still show them, whatever pair it is
    // sitting in.
    setRecent(readStoredRecent());
    const stored = readStoredPair();
    // Nothing stored and the phone's language moved the starting pair: tell
    // the screen, the same as a restore would, so state it keeps alongside
    // the pair (/'s `source`) starts on this pair rather than the old default.
    // A stored pair skips this entirely — it wins, below.
    if (!stored && (devicePair[0] !== DEFAULT_PAIR[0] || devicePair[1] !== DEFAULT_PAIR[1])) {
      changeRef.current?.(devicePair);
    }
    if (!stored) return;
    setPair(stored);
    changeRef.current?.(stored);
    // Mount-only, like the restore it sits in: the device pair is fixed for
    // the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectLanguage = useCallback(
    (code: LanguageCode) => {
      // Remembered whatever the pair does with it. Tapping the language you
      // are already pointed at changes nothing about the conversation, but it
      // is still a USE — and the thing being used should be the last thing to
      // fall off the row.
      setRecent((current) => {
        const updated = rememberLanguage(current, code);
        writeStoredRecent(updated);
        return updated;
      });
      const updated = nextPair(pair, code, { flipOnOwnSide: !lockMine });
      setSheetOpen(false);
      // nextPair returns the SAME reference for a no-op tap — that identity
      // check is the whole reason it does, so honour it here and leave the
      // screen exactly as it was.
      if (updated === pair) return;
      setPair(updated);
      writeStoredPair(updated);
      changeRef.current?.(updated);
    },
    [pair, lockMine]
  );

  const replacePair = useCallback(
    (next: readonly [PairLangCode, PairLangCode]) => {
      if (next[0] === next[1]) return;
      if (next[0] === pair[0] && next[1] === pair[1]) return;
      setRecent((current) => {
        const updated = rememberLanguage(rememberLanguage(current, next[0]), next[1]);
        writeStoredRecent(updated);
        return updated;
      });
      setSheetOpen(false);
      setPair(next);
      writeStoredPair(next);
      changeRef.current?.(next);
    },
    [pair]
  );

  return {
    pair,
    mine: pair[0],
    theirs: pair[1],
    pills: visiblePills(pair, recent),
    sheetOpen,
    setSheetOpen,
    selectLanguage,
    mineLocked: lockMine,
    replacePair
  };
}
