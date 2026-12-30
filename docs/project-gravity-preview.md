# Project Gravity — Implementation 001

Founder review of issue #172. Nothing here enables production, changes billing,
adds a provider call or changes translator navigation. Spanish copy awaits Lu's review.

## Preview

Use the repository's supported Node 22 environment. Set these **locally only**:

```sh
NEXT_PUBLIC_ENABLE_TUTOR=1 NEXT_PUBLIC_ENABLE_STUDY=1 NEXT_PUBLIC_ENABLE_GRAVITY=1 npm run dev
```

Sign in as an existing founder authorized by the server's `TAOS_FOUNDER_EMAILS`.
Open `/tutor`, then **Learning hub**, or `/tutor?gravity=1`. The existing
`POST /api/founder` validates the access token; errors and non-founders retain
the original Tutor. With Gravity unset/0, Tutor renders its original modes
without a new access request. Public course APIs and Study authorization stay as-is.

At a 390px mobile viewport, in each direction:

1. Today → Explore session: read the bilingual original practice verse. The
   audio placeholder must make no request. No recording is licensed/attached.
2. Arcade: tap words in a wrong order and Check. Undo or Clear, retry correctly.
   Keyboard: Tab between native buttons, Space/Enter to activate. Touch: all
   interactive targets are at least 44px high.
3. Reload mid-sentence, after a correction, and after a correct answer before
   Next. Resume should retain the selected words and stage.
4. Complete want, need and have-to. Recall has no answer/tiles on screen;
   enter the sentence from its meaning. Transfer asks for the previously
   unseen “I need to practice every day / Necesito practicar cada día”.
5. Correct answers unlock Next once. Playback/reading earns nothing. Results
   are construction practice only, never pronunciation scores or XP.
6. Change direction: the other direction has independent progress. Reset
   requires confirmation and clears only the current account/direction/version.
   Sign out and switch account: progress must not carry over.
7. Return to existing Tutor (Crawl/Walk/Run, Partner, Drills) or Study. Choose
   the desired language pair there; Gravity deliberately does not rewrite the
   translator's shared language preferences or create an unowned Study link.
8. Repeat with Gravity off, a non-founder, and an unavailable founder check:
   existing screens stay available, with no new preview entry.

## Implementation decisions

- `lib/gravity/lesson.ts` is a small typed adapter using the existing
  `TutorModuleId` (`needs-wants`) and `LessonPhrase` shapes. Stable lesson,
  direction, intent and content-version IDs identify the curated seed. Syntax
  and optional subject alternatives belong to the EN/ES realizations, not the
  language-independent curriculum. Reverse practice learns English, not a
  Spanish sentence relabelled as English.
- Reuse the existing authenticated Tutor entry and server founder check.
  No parallel tutor, new API, generation request, entitlement, meter or schema.
- Existing module progress marks Crawl/Walk/Run and Azure best scores; Study
  progress references owned generated lesson/sentence fingerprints. Neither
  represents a curated game's five rounds or selected tiles. Therefore this
  permitted preview fallback uses `taos.gravity.v1:<account>:<lesson>:<direction>:content-<version>`
  in localStorage. It never writes module completion or pronunciation scores.
  Storage failures are nonfatal and visibly disclose that reload cannot resume.
- Correctness is deterministic for curated text and explicitly defined
  alternatives. Punctuation/case/spacing are tolerated, not changed meaning,
  missing accents or arbitrary paraphrases. Each target has its own tile pool;
  recall and transfer use typed answers with no target visible in that panel.
- The original practice verse has no provider content. The optional audio
  adapter is reserved for an authorized asset; no asset is included.
- No analytics, conversation reads/uploads, leaderboard, streak or XP. No
  personal-song generation or pricing claim. No changes to existing billing,
  auth ownership checks, public/free course access or translator components.

## Known limits and review

- EN↔ES only, one curated lesson. No approved audio; no pronunciation assessment
  or semantic/paraphrase model. No live OpenAI/Azure/ElevenLabs validation.
- Device-local preview progress, not cross-device or server-certified mastery.
  Reset intentionally starts a fresh practice run; no rewards can be farmed.
- Existing Tutor/Study links are general navigation, not automatic insertion
  into the metered voice tutor. Voice still uses its existing Start/consent,
  ownership checks, language controls and spend guards.
- Sessions can be revisited for study. Recall means the answer is absent from
  the active challenge, not a closed-book examination lockout.
- Review with Tom and Lu on a physical phone, including screen reader behavior
  and the learning value of recall/transfer, before widening the flag.

## Validation — 2026-12-15

Fresh base: `origin/main` at `e16a1158239401ca66c475ccd7e2c8ede99e5f9a`.
macOS arm64, Node **22.24.0** (CI's Node 22 major), lockfile unchanged.
Checks ran against an identical source copy in `/tmp/taos-gravity-validation`:
installing dependencies on the USB volume was too slow. Used the repository's
existing macOS workaround `npm ci --ignore-scripts --force`, followed by
`npm rebuild ffmpeg-static` to install the real bundled binary for audio tests.

- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm test -- tests/gravity.test.ts tests/gravity-ui.test.ts`: 14 passed.
- `npm test`: **174 files passed, 1 failed; 3,204 tests passed, 9 skipped,
  2 failed**. Both failures are existing `tests/stt-normalize.test.ts` duration
  assertions: bundled macOS ffmpeg 6.0 reports 2.94s for 3s and 1.92s for 2s,
  outside the existing ±0.05s tolerance. Both reproduce on untouched
  `origin/main` in `/tmp/taos-gravity-baseline` with the same Node/dependencies.
  No translator source or pinned test expectation was changed to hide them.
- `npm run build`: pass, default flags, 87 static pages generated.
- `git diff --check`: pass.

Initial attempts while dependency installation was incomplete could not resolve
Next/jsdom/TypeScript files. An intermediate test-only screenshot fixture also
triggered the route-coverage fence; it was removed before final validation.
Standalone typecheck was rerun after build because running both concurrently
races Next's generated `.next/types` files. These are not counted as passing runs.

### Screenshots and live review pending

Screenshot capture could not run: the browser host was unavailable and native
Computer Use returned “Computer Use was not approved to use Google Chrome”.
No screenshot, real-phone, screen-reader, signed-in browser or live-provider
validation is claimed. The reproducible preview steps above and the mocked
rendered UI/gating tests are the review evidence available in this draft.
A temporary synthetic component fixture used only in the local validation copy
was removed; no preview/auth bypass route is included in the branch or build.
