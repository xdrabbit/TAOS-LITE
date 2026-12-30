# Enhancements · TAOS-LITE

The living backlog. **Tom or Liz**: think of something you want? Open this file
on GitHub (phone works great: repo → ENHANCEMENTS.md → ✏️ → commit to main)
and add a line under **Ideas**. That's it — no ceremony, no perfect wording.

**Agents**: read this file at the start of any build session (CLAUDE.md makes
this automatic). When the user asks "what's next" or finishes a task with time
to spare, propose from **Up next**. When you ship an item, move it to
**Shipped** with the date and PR number. When the user voices a future want
mid-session, add it here. Never delete or reword Tom/Liz's entries — append.

Entry format (loose): `- What it is — why / any detail. (added YYYY-MM-DD)`

---

## Up next (roughly prioritized)

- **The 12 Days of TAOS — built on `feat/holiday-ghosts`, not merged.** Tom,
  2026-12-22: every signed-in account gets the paid features free from
  2026-12-24 00:00 to the end of 2027-01-05 (Taos time), on and off by itself
  from the dates (`lib/holiday.ts`, kill switch `NEXT_PUBLIC_TAOS_HOLIDAY=off`);
  a daily spotlight banner on the home screen (`content/holiday/spotlights.ts`);
  Taokie open to everyone in the window; four bilingual "Three Ghosts of TAOS"
  emails to every account (`content/holiday/emails.ts`, gate
  `TAOS_HOLIDAY_EMAIL`, off by default; cron on the four send days). Every
  Spanish string pendiente de revisión por Liz. Known gap: tutor minutes used
  Jan 1–5 still count against January's free 15 (the ledger is per month, not
  per row). Runbook: `docs/holiday-2026.md`. (added 2026-12-22)
- **Runaway filler loops in long home turns — fix open, not merged.** Tom,
  2026-12-20 06:56 MT: long home turns (auto mode, `gpt-4o-mini-transcribe`)
  where speech was followed by minutes of quiet or room noise came back ending
  "Ah. Ah. Ah. …" / "Oh. Oh. Oh. …" dozens of times, and the translator
  translated every one. It is the gap PR #146 named ("real speech followed by
  a long silence with an invented tail"). The fix is before translation, in
  the one transcriber, so every surface has it: (1) **loop collapse**
  (`lib/translate/loopCollapse.ts`) — the same 1–4 words repeated 6 or more
  times in a row is cut to two, or to nothing when it is only an interjection
  sound (ah/oh/uh/mm/ajá…); five or fewer is never touched ("no, no, no",
  "sí, sí"), and a unit with a digit is never collapsed; `TAOS_STT_LOOP_COLLAPSE=0`
  turns it off. (2) **per-chunk guard** — every chunk of a chunked turn that
  has words but under 0.4 words/s gets the silence guard's second opinion and
  contributes "" when the second model hears nothing; chunks with speech are
  untouched. (3) whisper's trailing no-speech segments are cut. Logs, numbers
  only: `[taos-stt] loop_collapsed n=… runs=…`, `[taos-stt] chunk_dropped
  idx=…`, `[taos-stt] tail_trimmed segments=…`. Open: Tom's phone test; the
  loop itself was NOT reproduced on synthetic audio (0 of ~90 runs — clean
  generated noise is not a real room), so the first `loop_collapsed` line in
  production is the confirmation. Not done: trimming trailing silence on the
  phone (a MediaRecorder clip cannot be cut without re-encoding it), and a
  tail of DIFFERENT invented words after real speech inside one clip (the
  gpt-4o transcribers return no timestamps). Rig:
  `tests/live-fire/filler-loops.measure.ts`. (added 2026-12-20)
- **Dictate (`/dictate`) — what PR #145 left open.** Built founders-only;
  not yet used on a phone. Open: Tom/Liz walk it on an iPhone (the mic, Copy
  inside the tap, the share sheet, the Paste button's clipboard prompt); every
  Spanish string is pendiente de revisión por Liz; Liz confirms usted for
  Formal/Professional when translating; whether the Decoder
  should translate a message that is already in the reader's language. The
  ten-minute chunked recording (added to #145 on 2026-11-27) has not been
  walked on a phone: a founder can test a seam with `/dictate?chunk=30`
  instead of talking for 4.5 minutes. The route also serves the upcoming iOS
  app `taos-dictate` by Supabase bearer token — contract in the brief. Before
  `NEXT_PUBLIC_ENABLE_DICTATE` is ever set: metering and whether dictations
  are kept (today: neither). Then rung 2, the iOS Shortcut / Action Button
  entry, which needs a long-lived per-user token designed first. Brief:
  `docs/dictate/CLAUDE.md`. (added 2026-11-27)
- **Daily study reminder email — what PR #139 left open.** Every Spanish
  string is pendiente de revisión por Liz. A pair that is not English/Spanish
  still gets the English/Spanish phrase (the course is only those two). No
  real email had been sent to anyone at merge — the first real one, to a
  founder who turned the toggle on, is the test (delivery, the button, the
  one-click unsubscribe, the Resend webhook). `TAOS_DAILY_EMAIL` is unset
  (founders); widening it to `all` is Tom's call. (added 2026-11-18)
- **/live Auto + saved conversations — what PR #137 left open.** Every
  Spanish string is pendiente de revisión por Liz (shipped as written on Tom's
  standing exception, 2026-11-17; reword if she objects) — that now includes
  "Ver anteriores" and the partial-conversation notice on `/live/saved`. Voice
  in Auto: Tom and Liz tested it on the preview (no self-carding, talk-over
  acceptable); the review fixes to the readout path after that test have only
  met vitest and headless Chrome. The echo fence for Chinese,
  Japanese and Thai (character pairs) has only met written sentences, never a
  real readout coming back through a real mic. Auto with voice ON costs
  /api/tts per line on top of the measured $0.036/min. Saved conversations
  hold the OTHER person's words too, which is the consent question already
  written down under Ideas. Nobody has saved a real conversation yet (the
  tables were empty at merge), so the first real save, read and export on a
  phone is still to come. `TAOS_LIVE_SAVE` is unset (founders). (added
  2026-11-17)

- **/tabletop flush — what PR #135 left open.** Spanish for the three new
  lines is pendiente de revisión por Liz (shipped as written on Tom's say-so,
  2026-11-16; reword if she objects). The `[taos-tabletop]` line is
  founders-only, so a customer's table — the account this was found on — still
  writes no numbers. The Gemini brain keeps its flat 8 s drain.
  `TAOS_TABLETOP_VAD=quiet` exists for a soft voice VAD never hears; nobody
  has tried it at a table yet. (added 2026-11-16)

- **/live and /call may drop long unbroken speech the same way** — same cap
  mechanism (`lib/realtime/truncation.ts`), /live at 150 tokens and /call at
  100, neither measured for a single segment longer than the cap. /live is the
  surface built for monologues. Measure with the tabletop probe's `seg-` and
  `steady-` cases pointed at those builders before changing anything; see "The
  cap is also a ceiling on ONE segment" in `docs/realtime-cost-model.md`.

- **Home ten-minute turn — what PR #134 left open.** The kept copy of a
  chunked turn needs ffmpeg in the `/api/translate` function. Production builds
  with `TAOS_STT_NORMALIZE=0`, which leaves ffmpeg out of that route's own
  trace; it is there today only because Vercel packs `/api/translate` into the
  same function as `/api/video/process` (one 32 MB function on the 2026-11-16
  deployment, every other function under 1.2 MB). That grouping is not a
  promise: if it changes, long turns stop being kept for /review and show no
  Redo, and the tell is `[taos-review] keep_skipped surface=home
  code=no_ffmpeg`. Also open: Spanish `[audio perdido m:ss]` is pendiente de
  revisión por Liz; a ten-minute translation spoken as joined pieces has had
  one day of phone use. (added 2026-11-16)

- **stripe-node upgrade must revisit `lib/stripeCheckout.ts`** — left open by
  PR #131. stripe-node is 16.12 and pins API version `2024-06-20`; the current
  API renames `payment_method_types` to `allowed_payment_method_types`. The
  fallback keeps checkout working if this is forgotten, but with Link back on
  the page — `[taos-checkout] degraded=1` is the tell. (added 2026-11-14)

- **Transcriber quits early on Spanish in auto mode — auto-retry, Redo,
  quiet normalize; built 2026-11-05, draft PR #122 open, founders see the
  buttons.** Production 2026-11-05 ~19:24 MT, home, auto, in a car: a 69 s
  clip came back from `gpt-4o-mini-transcribe` as five English words in
  2.6 s — Tom's few English words, then Liz's minute of Spanish read as
  silence (the October probe's weakness; the clip is kept in the review
  bucket, Tom's turn 11/5 07:24 PM, 1:09, and
  `tests/live-fire/short-transcript-retry.measure.ts` replays it). Three
  things, in order:
  1. **Auto-retry on short transcripts** (`/api/translate`,
     `lib/translate/shortTranscript.ts`): under 0.4 words/s on a clip of 8 s
     or more, the same audio goes ONCE through `TAOS_TRANSCRIBE_FALLBACK_MODEL`
     (default `whisper-1`; it retires 2027-02-26, `gpt-transcribe` is the
     named successor) hinted toward the pair's other language — in the API's
     `language` field, and with NO prompt for the whisper family, because
     whisper-1 reads an English instruction prompt as text to continue
     (measured: 48 English words for a minute of Spanish). The retry replaces
     the first transcript only when it says at least 2× as much (a wrong hint
     makes whisper-1 invent the hinted language at ~1.7×). The phone now
     sends `rec_ms`; the timing line carries `rec_ms wps retry_stt
     retry_reason retry_model retry_hint stt1_words stt2_words stt_picked
     retry_ms norm_gain_db norm_ms`. On the 11/5 clip: 7 words → 100+
     Spanish words from either whisper-1 (language=es, no prompt) or
     gpt-4o-transcribe; the auto-retry would have caught it.
  2. **Redo · Rehacer** (`POST /api/review/redo`): on `/review` and on home's
     result card (only a turn the server kept, `reviewId` in the response),
     the kept clip through the fallback transcriber + the same translation,
     stored on the row as `redo` beside the first result, both shown and
     marked. Founders only, `guardSpend` first. Every tap is one more
     real-clip transcriber comparison.
  3. **Quiet normalize** (`lib/translate/normalize.ts`): ffmpeg-static
     (already shipped for /video) peak-normalizes the clip to −1 dBFS before
     transcription, +30 dB cap, boost only; `TAOS_STT_NORMALIZE` 1/0/unset =
     everyone/nobody/founders. The binary rides along in the /api/translate
     and /api/review/redo bundles (~80 MB each) unless the flag is 0 at build.
  → Decisions for Tom: the fallback model (whisper-1 vs gpt-4o-transcribe —
  both recover the 11/5 clip; whisper-1 is the other model family but
  hallucinates harder under a wrong hint and retires in Feb 2027), whether
  the ffmpeg bundle cost is worth it before normalize is measured, and
  whether `rec_ms` should also feed the review row for Taokie-style timing.
  → Phone test pending: a car turn with Liz, then Redo on /review.

- **Interpreter: Grok and ElevenLabs "folding waveform" — the socket legs'
  speaker; built 2026-11-09, draft PR open, NOT merged.** Tom and Liz
  (2026-11-09, after an afternoon of A/B at the table): on Grok and ElevenLabs
  "the audio degrades into a folding waveform that repeats at a rapid rate" —
  the only two engines on our own WebSocket PCM player; both stay hidden in
  production (`TAOS_INTERPRETER_EXPERIMENTAL_ENGINES`) until this is settled.
  What was found, in order of how sure it is:
  1. *Certain, reproduced on the real screen, fixed.* The player dropped the
     last byte of an odd-length frame, after which the rest of the reply was
     read one byte out of step — near-full-scale noise, five times louder than
     the voice. Now framed before the gate (`createPcmFramer`). Whether Grok
     SENDS odd frames is not known (no xAI key on the build machine; its reply
     totals are irregular); `pcm_odd_frames` on the next Grok
     `[taos-interpreter-diag]` line says.
  2. *Certain, reproduced, fixed.* With audio arriving at real-time pace the
     queue sat a few ms deep and every later-than-before frame cut a few ms of
     silence into the sound — holes at the frame rate. Now appended end to end
     while there is margin, and one counted starvation buys a cushion
     (`createPcmSchedule`; lead 20 → 50 ms).
  3. *Inferred — only a phone can say.* The AudioContext was made once per
     page, in the first tap, and reused across every engine switch of the A/B;
     iOS re-rates the hardware under it and a mismatched context renders
     repeating fragments. ElevenLabs' broken sessions were otherwise healthy
     (every reply complete, nothing cut or dropped, ~10 big aligned frames per
     reply — nothing there CAN repeat fast), which is what points at the
     context. A socket session now plays on a context made after its mic is
     live (`renewTabletopAudioContext`). → The next phone test proves or
     kills it from the log alone: `ctx_rate` ≠ `ctx_rate_was` (with a large
     `ctx_age_s`) and clean audio = proven; equal rates and still broken =
     not it — then `/tabletop?pcmout=direct` (skip the `<audio>` element) and
     `/tabletop?pcmctx=keep` (the old context, as a control) are the two
     switches that split what is left.
  Also for Tom: Grok heard its own speaker 25 times in the 8-minute session
  (`speech_in_playback` 13 + 12) and each one cut the reply — the same thing
  half-duplex fixed for ElevenLabs. Grok is still full-duplex by his earlier
  decision; flipping it is one line (`engineIsHalfDuplex`) and his call.
  `tests/live-fire/interpreter-pcm-playback-browser-check.mjs` plays a known
  tone through the real screen and measures what comes out (spends nothing).

- **Tabletop "Interpreter mode" — continuous, hands-free, briefed; built
  2026-11-09, draft PR open, founders only.** Tom (2026-11-09): at dinner he
  and Liz used ChatGPT voice to talk back and forth and want that in TAOS — an
  AI sitting between them that interprets continuously, "no record button, no
  timer, no awkward wait", and that knows their context. "Use the absolute
  latest cutting-edge technology, see how good we can make it." So `/tabletop`
  gets an **◉ Interpreter** chip (flag `TAOS_INTERPRETER_ENABLED` + founders):
  one tap starts a session, both people just talk, the model decides when a
  thought is finished and speaks it in the other language, and speaking over
  it cuts it off. Captions of both sides, oldest first, each end of the table
  in its reader's language; a big Stop in the middle strip. Four engines on a
  founder-visible picker (per device, no redeploy): `gpt-realtime-2.1`
  (default — the flagship, and the first step off `gpt-realtime`, which
  retires 2027-01-20), `gpt-live-1` (found while verifying; OpenAI's newest
  conversational voice model), `gpt-realtime-translate` (flat per minute, takes
  NO briefing) and `gemini-3.8-live`. One provider session per DIRECTION, so
  each direction has its own stock voice. **The briefing**: a role written in
  the repo about languages only, plus a founder-editable context block (names,
  nicknames, family, everyday words) stored in the database
  (`taos_lite_interpreter_context`, service role only, never seeded from the
  repo) and edited from a plain box on the screen. Cost guards: `guardSpend`,
  a 30-minute cap (`TAOS_INTERPRETER_MAX_MIN`), a ~60 s idle stop, the PR #42
  context cap, and one `[taos-interpreter]` line of numbers per session.
  → Table test pending: Tom and Liz A/B the engines by ear.
  → Migration `20261109_interpreter_context.sql` NOT applied — Tom applies it;
  until then the mode runs on the role alone and the edit box says so.
  → Gemini leg is unverified end to end (no key on the build machine).
  → Spanish strings are an agent's, pendiente de revisión por Liz.
  → Second table test, 2026-11-09 ~11:00 MT, on the two socket engines added
  that morning. **Grok** answered once ("O si simplemente está tardando
  mucho.") and then nothing for the rest of a 41 s session; **ElevenLabs
  Realtime** was right but slow, and its meter read double the "$0.08 a
  minute" people had in mind. What that turned into:
  - *Diagnostics.* A founder **Diagnostics** chip on the Interpreter strip
    (on unless a device turns it off; `?diag=0|1`). Each session records a
    per-leg event timeline — event types, times, counts and byte sizes, never
    a word or a sample (`lib/interpreter/timeline.ts`) — and Stop writes one
    `[taos-interpreter-diag]` line of numbers per leg to the log beside the
    cost line; **⬇ Save timeline** hands over the whole thing as a JSON file.
  - *Grok.* Not reproduced: the build machine has no xAI key. Best hypothesis
    is that `reasoning.effort` was never off — xAI's default is `high` and its
    own pages disagree on whether a client secret can carry it — so each
    answer took seconds and Tom's next sentence cancelled it. The effort is
    now sent in all three places xAI documents; the diag line's `reasoning=`
    says which one took. → Next Grok table test decides it.
  - *ElevenLabs latency* is its cascade: 0.7–2.0 s from the last word to the
    first sound, measured, and no session setting moves it (`server_vad` is
    refused; `high` eagerness is no faster; the model is already Mini).
  - *ElevenLabs cost* was never wrong on the meter: it is $0.08 a minute PER
    LEG, so a two-leg table is $0.16 — confirmed against ElevenLabs' own
    conversation records ($0.0800/min each, plus about 2 % of model tokens
    the meter cannot see).
  - *Found on the way, and worse than either report:* on a two-leg ElevenLabs
    table the Spanish→English direction never played at all (0 of 4 lines) —
    the quiet leg skips the other person's turns and then repeats them. Now
    17 of 20 with the other legs cleared on each turn; still not reliable.
    One session both ways (`TAOS_INTERPRETER_LEGS=1`, one voice, half the
    price) did better in two runs. → Tom's call whether the clone-per-speaker
    arm is worth keeping in this shape.
  - *Third table test, same day ~12:50 MT (Tom and Liz, a real phone, commit
    ef73ba5).* Grok behaved. **ElevenLabs** translated well and its replies
    died after two or three sentences; the two exported timelines said why —
    the phone was hearing its own loudspeaker (`speech_started` on both legs
    within ~60 ms, no commit after it), every one of those was treated as a
    barge-in, and three finished translations were thrown away unplayed
    (`held-dropped`). ElevenLabs now runs **half-duplex**
    (`lib/interpreter/halfDuplex.ts`): while any leg's voice is playing, plus
    a 300 ms tail, every leg's microphone is sent silence; `speech_started`
    no longer stops the speaker — only the provider cancelling a reply for a
    new turn does; a reply the gate has let through plays to its end. The
    echo guard between the two legs is unchanged. The timeline now tags each
    `speech_started` committed / peer / phantom (and `spk` when it came during
    our own playback) and records the muted stretches and what the mic was
    actually granted. Checked on the real screen against a scripted provider
    (`tests/live-fire/interpreter-half-duplex-browser-check.mjs`, spends
    nothing; the same script fails on ef73ba5). Cost of the trade, Tom's
    choice: someone who talks WHILE the interpretation is playing is not
    heard. Grok is left full-duplex. → Phone re-test decides it.

- **Founder translation review — keep audio (opt-in, 14 days) + /review with
  flagging; built 2026-11-04, draft PR open, founders only.** Tom: translations
  between him and Liz have "pretty horrible mistakes" and the text alone cannot
  say whether the transcript or the translation went wrong. So: each founder
  flips their OWN "Keep my audio for review" (`profiles.review_keep_audio`,
  default off; nobody flips it for anyone else), and from then on their home
  (`/api/translate`) and Taokie turns copy the clip into a private
  `review-audio` bucket beside the transcript, the translation, the models and
  the timings (`taos_lite_review_turns`, service role only). `/review` shows
  them newest first — three columns on a laptop, stacked on a phone — with
  ▶ audio, a day + speaker filter, and a one-tap flag: wrong words
  (transcript) / wrong meaning (translation) / wrong tone / other, plus a
  one-line note. "Download flagged clips" writes a tar in the exact clip-set
  format `tests/live-fire/transcribe-accuracy.run.mjs --clips` reads
  (`lib/review/clipSet.ts` is the one definition), so flagged real turns become
  the transcriber probe's test set. Retention `TAOS_REVIEW_RETENTION_DAYS`
  (14), stamped per row, swept by the existing daily walkie cron
  (`/api/walkie/sweep`), by `/api/review/sweep`, and when a founder opens the
  page. Live and Tabletop store nothing today and are out of scope; they could
  join later only by adding a server hop that sees the audio.
  → Phone test pending: Liz opts in on her phone, Tom reviews on the laptop.
  → 2026-11-04: `/review` reads in the phone owner's language like every
  other screen (gate cards, count line and the language names included;
  Spanish wording is Tom's, pending Liz). Draft PR, phone test pending.

- **/review second opinion — a model checks each kept turn; built
  2026-11-04, draft PR open, founders only.** Tom (2026-11-04 20:27 MT): have a
  model check each kept turn — transcription quality and A→B translation
  quality — so he and Liz can verify the SUSPECTS by ear instead of reading
  every row. Per turn, on demand: a DIFFERENT transcriber re-reads the stored
  clip (`TAOS_REVIEW_STT_MODEL`, default `whisper-1` — it retires 2027-02-26,
  hence a knob) and is word-diffed against the transcript (agreement ratio +
  differing spans, highlighted in the transcript column); a strong text model
  (`TAOS_REVIEW_GRADER_MODEL`, default the study lessons' `gpt-5.5`, no
  temperature) grades the translation in strict JSON — meaning 1–5, tone 1–5,
  issues (dropped / invented / wrong-word / wrong-register / other, one line
  why) and a suggested translation — shown under the translation column. One
  "Second opinion" button per row, one "Check all unreviewed on this day"
  button at the top (one day at a time, `TAOS_REVIEW_BATCH_MAX` = 50 per
  click), and a "Suspects first" sort (lowest grade / lowest agreement at the
  top, unreviewed last). A grader's issue NEVER sets a flag: it highlights,
  the founder flags. Stored on the turn (`opinion`, `opinion_score`,
  `opinion_at`; `supabase/migrations/20261105_review_second_opinion.sql`),
  gone with the row at 14 days. Never runs on a turn's own path; an opt-in
  nightly pass rides the walkie cron behind `TAOS_REVIEW_NIGHTLY=1` (off).
  The transcript and translation go to the model provider, as translating
  already does; logs carry counts and codes only. Routes:
  `/api/review/opinion`, `/api/review/opinion/batch`, both behind
  `guardReview` (guardSpend first).
  → Phone test pending: Tom opens /review on the laptop, taps Second opinion
  on a turn with a known mistake, then Check all on one day.

- **Taokie — push-to-talk translation walkie; P0 spike built 2026-11-01,
  draft PR open, founders only.** Two people in a channel. Hold the big
  button, talk, let go: the turn goes through the EXISTING home pipeline
  (transcribe → translate → TTS in the sender's voice) and plays on the
  partner's phone in the partner's language, with text. The bet is that it
  feels faster than a WhatsApp voice note; the `[taos-walkie-timing]` line
  proves it or kills it.
  → Tom's decisions (2026-11-01, not up for relitigation in the spike):
  reuse /call's signaling for presence and "message ready" (done — it is a
  Supabase Realtime channel, no realtime model anywhere in Taokie); no push in
  P0 (none exists in the PWA, so foreground-only); audio retained 30 days
  (`TAOS_WALKIE_RETENTION_DAYS`, swept daily by Vercel Cron); a "show message
  text in notifications" setting stored with the user, default on, inert
  until push exists; "Taokie" in English, Spanish strings placeholders
  marked `pendiente de revisión por Liz`.
  → Gate: `TAOS_WALKIE_ENABLED` (server-only) + founders. Preview env only,
  this branch only, until the two-phone test (Tom + Liz, Wi-Fi ↔ cellular)
  passes — that is the bar for leaving draft.
  → Screen: /taokie. Routes: /api/walkie/{turn,messages,ack,settings,sweep}.
  Table: `taos_lite_walkie_messages` + private bucket `walkie-audio`
  (supabase/migrations/20261101_walkie_messages.sql).
  → First two-phone test (Tom, 2026-11-01, iPhone 17 + Galaxy S23): "the fun
  factor of this is fun." Decisions from it, built on the same PR: TAP TO
  TALK / TAP TO SEND on both platforms (the Android "missed release" was a
  race between the finger and the mic opening; no long press remains on the
  screen); the busy lock is a heartbeat that expires (4 s beat / 10 s stale /
  cap + 5 s); a Resync button; every failed stage shows a banner and lands on
  the timing line as `fail_stage=`. 13 of 22 turns that night reached the
  server and never the other phone — a broadcast only reaches a subscribed
  socket — so an on-air phone now stays awake, polls for missed turns every
  5 s, and catches up on every return to the foreground. Second two-phone
  test pending.
  → Merged to production 2026-11-02 (#114). First production session that
  evening (Tom + Liz, iPhone + Android, 16:49–17:03 MT): 18 turns, every one
  transcribed, translated and spoken; 16 of 18 played on the other phone.
  Two bugs, fixed on the follow-up PR: (1) the invite link did not carry the
  code through Google sign-in (the link was `?room=`, Supabase bounces back
  to a PATH), so it is now `/taokie/<code>` and an invite goes on air by
  itself; (2) Supabase shuts a client's channel down at the sixth presence
  update in 30 s, and the 4 s hold heartbeat was a presence re-track — six
  shutdowns that night, each followed by a false "Not delivered" (8 of 10
  banners were false; the partner had the turn). The beat is now a broadcast,
  presence is budgeted, and "Not delivered" asks the server first.

- **Practica con Liz — ACTIVE; spike dispatched 2026-10-18** — a
  scene-based conversational tutor with one live face. The learner picks the
  language they want to practise and enters a real-life scene — airport,
  rental car, gas station, Zion entrance, diner, pharmacy counter. Liz is the
  only face and the guide: she explains and corrects in the learner's own
  language, then hands the conversation to voice-only AI characters. It is a
  video call FROM the place, with Liz in a small window over a real background
  she can shoot herself, not a composited scene.
  → A **trip** is about five scenes in order. The first one is free; later
  trips are paid **trip packs**. This tutor is the on-ramp to the translator,
  not a replacement for it.
  → The first trip is **Llegada a Utah** for a Spanish speaker learning
  English: SLC airport → rental car → gas station → Zion → diner. Founders
  only, behind a flag, with sessions held to about five minutes.
  → The voice is an ElevenLabs conversational agent using Liz's clone
  (`tpOaz7u8rY4nup9rRUmh`); whether that agent can hand NPCs distinct voices
  still needs proving. The face provider stays pluggable. Candidates from the
  akapulu.com pricing index read in 2026-09: Anam, with ElevenLabs passthrough,
  about 30 free minutes/month and roughly $0.16→$0.11/min; Simli, BYO voice,
  about 50 free minutes/month. Tavus at $0.37/min is too expensive.
  → The working economic frame is **about 60 paid face-minutes/month and about
  five lifetime-free**, because the face alone costs roughly $0.11–0.19/min.
  Meter it from day one, and let scenes reach a natural ending so a session
  stays near five minutes rather than cutting somebody off.
  → **Consent blocks the door.** Liz's explicit permission for both her face
  and cloned voice was asked for and is still pending. The spike also needs a
  few minutes of her on camera and her review of the first trip's scenes.
  Nothing public without her approval; remove it if she asks.
  → Scope stays one trip, five scenes and one target language first. It runs
  beside — not instead of — the 2026-09-28 business plan.
  (added 2026-10-18)

- **Share translated audio from the home result card — IN PROGRESS;
  dispatched 2026-10-18** — the Share control hands the already-fetched
  target-language MP3 to the phone's native share sheet through Web Share
  file sharing, producing a playable audio attachment in Messages or
  WhatsApp. If "Reproducir voz" was off, it fetches once at share time; it
  must never make a second TTS call. Browsers without file sharing, including
  desktop Chrome, get a download fallback. Home result card only.
  → The honest limit is an audio-file bubble, not the native voice-memo
  waveform: third-party apps cannot produce that. Playing TAOS audio while
  Messages records cannot work around it on iOS either — one app owns the mic
  and phones expose no loopback.
  → Open product call: free users should get it **(recommended yes)** because
  the audio has already been paid for and the attachment is the word-of-mouth
  feature. Before it ships, verify the whole handoff on a real iPhone,
  including TAOS installed to the Home Screen.
  (added 2026-10-18)
  → Branding (Tom, 2026-10-24) — PR #104, OPEN, awaiting Tom's phone test:
  the shared file is named `TAOS · <native name> · taoslite.com.mp3` and is
  ID3-tagged (title, TAOS·LITE, taoslite.com, /try URL, app icon), with the
  line plus "— taoslite.com" as share text. Free-tier shares end in a spoken
  "Traducido con TAOS" / "Translated with TAOS" behind TAOS_SHARE_SIGNOFF
  (off by default). Each tap is counted as a `[taos-share]` log line.

- **Chrome language should be its own setting, not the translation pair** —
  The next step after PR #68, and named as out of scope there on purpose. Every
  screen picks its chrome language off the shared pair today: home follows the
  active speaker, `/call` follows `mine` (what the phone's owner hears). That
  is right often enough to ship, and wrong in one visible way — the default
  pair is `["es", "en"]`, so a fresh install opens `/call` in Spanish until you
  tap your own pill. The fix is a UI-language setting of its own, defaulted
  from the device locale and overridable, read by `copyFor()` instead of the
  pair. `lib/chrome/copy.ts` is already shaped for it: one call site to change,
  and no screen holds an opinion about its own language any more.
  (added 2026-09-16)
- **The paywall reads in the phone owner's language** — Tom's decision,
  2026-10-04. After #83, Liz sees "Mejorar el plan" on home, taps it, and
  lands on an English-only paywall with English plan names and prices: the
  door is Spanish and the room isn't. It is the one screen where a language
  failure costs money directly, so it gets its own PR and Tom looks at it on a
  phone before it ships. (added 2026-10-04; PR open, deliberately unmerged)
- **Samoan is not in the language catalog** — The ask that started the copy
  table work was a woman who wants her grandfather to use TAOS in Samoan, and
  `sm` is not in `lib/languages/catalog.ts` at all, so it cannot be picked on
  any screen. PR #68 made the chrome side of it free — the day `sm` is in the
  catalog it works with English buttons and no edit to the copy table — but
  the catalog entry itself is still missing, which means the request is not
  actually answered yet. Needs the tier check the Languages section below
  describes (does ElevenLabs speak it?) before it is added.
  (added 2026-09-16)
- **/live never gets a breath: continuous or group speech is never flushed** —
  Driver report, 2026-09-06: when one person talks without pausing, or a group
  talks over each other, `/live` goes quiet. Server VAD never sees a silence
  long enough to end a turn, so nothing is committed, the engine never
  translates the running section, and earlier speech is lost outright rather
  than arriving late. The config is server VAD only (`lib/live/session.ts:87`):
  `type: "server_vad"`, `threshold: 0.6`, `prefix_padding_ms: 300`,
  `silence_duration_ms: 600`, `create_response: false`,
  `interrupt_response: false`. There is no timer-based
  `input_audio_buffer.commit` anywhere in the `/live` path — the client only
  ever *responds* (`maybeRespond()` → `response.create`,
  `lib/live/ambient.ts:202-210`), and it responds to turns the server already
  committed (`input_audio_buffer.committed`, `lib/live/ambient.ts:314`). Audio
  that never hits a 600ms gap therefore sits uncommitted with nothing in the
  client able to force it out. `semantic_vad` is not used or referenced
  anywhere in the repo today. Proposed fix, in order of preference: (1) try
  OpenAI `semantic_vad` for `/live` if the realtime API version in use
  supports it — it ends turns on content rather than silence, which is exactly
  the failure here; (2) a boundary-aware forced flush — once ~15s of
  uncommitted audio has accumulated, commit at the next short dip (~250ms)
  rather than mid-word, with a hard cap at ~25s; (3) as a last resort, lower
  `silence_duration_ms` for `/live` only (600 was itself raised from 450
  because fragments made summaries disjointed, so this trades one known
  problem for another). What we'd lose: a few words, or some context, at the
  flush point — **the Driver accepts word loss at flush over losing whole
  sections.** Note the cost fence: `/live` is capped by
  `LIVE_CONTEXT_TOKEN_LIMIT` (`lib/live/session.ts:34`) and
  `tests/realtime-cost-caps.test.ts` pins `create_response: false` for `/live`,
  so any of these lands with that test in the same PR. (added 2026-09-06)

- **Resolve founder-ness on the server, not from the client bundle** — every
  founders gate in the app (`/fast`, `/call`, `/video`) ends at
  `isFounder(email)` in `lib/release.ts`, and that function reads
  `NEXT_PUBLIC_FOUNDER_EMAILS` plus two hardcoded addresses. `NEXT_PUBLIC_`
  means **the founder list is compiled into the JavaScript every visitor
  downloads** — `grep` the deployed bundle and it is right there. Nothing is
  *breached* by that: the routes re-ask the question against a server-validated
  token, so knowing the list does not let anybody use it, and the addresses are
  on the About page anyway. It is still the kind of thing that reads badly in a
  security review and gets worse the moment a non-founder address is added to
  the list. Pre-existing, not introduced by the /fast work (PR #51 flagged it
  rather than fixing it, because changing how founder-ness resolves touches the
  nav, three page gates and four routes at once). Wants: a server-only
  `FOUNDER_EMAILS`, a small `/api/me` capability answer for the nav to render
  from, and the `NEXT_PUBLIC_` copy kept only for what the browser genuinely
  cannot ask. (added 2026-08-31)

- **Create the Azure Translator resource, then walk /fast on a phone** — two
  halves of one sitting. `/fast` shipped founders-only on 8/30 (PR #46) and is
  running on its FALLBACK engine, because Azure Translator is a different
  Azure resource kind from the Speech one the tutor uses and nobody has made
  it yet. Portal steps, tier (F0 free, 2M chars/month), region and the
  `vercel env add` commands are in `docs/fast-engine.md`; the screen switches
  engines by itself and the badge at the bottom changes from "literal AI" to
  "Azure Translator", which is how to confirm it took. One rig command in that
  doc then fills in its only unmeasured row.
  The other half is the judgement call the founders gate exists for: `/fast`
  says "cuesta un brazo y una pierna" where `/translate` would say "cuesta un
  ojo de la cara", **on purpose**. Does that read as a second tool, or as a
  bug? Nobody has typed into it on a phone yet — it was verified against the
  real route and in headless Chrome, which is the same gap the Crawl scoring
  had. Answer that before `NEXT_PUBLIC_ENABLE_FAST=1`. (added 2026-08-30)
  The mic half of this walk is **closed by removal, not by testing**: /fast has
  no mic of its own as of 8/31 (PR #49) and the keyboard's is the mic now. What
  is left of it is thirty seconds: tap the box, use the keyboard's dictation
  button, and confirm the words land in the box and get translated like typed
  ones. If they do, there is nothing else here to walk. (updated 2026-08-31)

- **Put Call back under Together ▾ when /call goes public** — it is a
  top-level pill as of 8/31 (PR #53) because Tom and Liz use it daily and it
  was two touches deep. That reasoning is founder-shaped: it spends a phone
  width on a screen most customers will not open daily, and Together ▾ is
  where a public Call belongs, beside Chat and Table. Do it in the same change
  that sets `NEXT_PUBLIC_ENABLE_CALL=1` — the pill and the menu entry are both
  guarded by `callVisible`, so it is a move, not a rewrite. (added 2026-08-31)
  **Superseded 2026-08-31 by the nav IA restructure (PR #55).** Together ▾ no
  longer exists — two items behind a disclosure did not earn one, and it only
  existed to fix a width in the first place. Call is a pill AND a launcher
  tile, both behind `callVisible`, and the question this entry asked ("is a
  fifth pill worth a phone width for a screen most customers will not open
  daily?") is now answered by dropping the PILL and keeping the TILE, which is
  still one extra touch rather than a screen with no entry at all. Same
  one-line change, same guard, one fewer place to put it. (2026-08-31)

- Chat delete, one real tap — the hygiene pass (PR #37) shipped
  "either partner can burn the chat" and proved the semantics against the
  live schema in a rolled-back transaction, but nobody has yet tapped Delete
  on a real thread on a real phone. Make a throwaway chat from the Start
  button, send one voice note into it, delete it, and confirm the row is gone
  from the list AND the audio is gone from the bucket (`GET
  /api/chat/voice/orphans` should still say 0). **Do not test on the Tom &
  Liz thread** — it is 35 messages and 20 voice notes, and there is no undo.
  (added 2026-08-26)
- Run the orphan sweep after any account deletion — Postgres cannot delete
  from a storage bucket (Supabase blocks it outright), so deleting an account
  in the Supabase dashboard removes its chat threads and rows but leaves the
  voice audio behind. `POST /api/chat/voice/orphans` is the cleanup, and it
  is founders-only. This is a manual step until there is a "delete my
  account" flow to hang it on. (added 2026-08-26)

- Walk one Crawl module with a real mouth — every pronunciation number behind
  the new "close enough" bar (PR #38) came from text-to-speech, which has no
  hesitation and scores high on fluency, so a person's takes will land LOWER
  than the 76-92 the synthetic ones did. Liz saying five phrases on a preview
  answers whether 60 is the right bar or whether it wants to be 50. Same
  session also covers the other gap: nobody has tapped Crawl on a phone since
  the assess route started returning a score at all. (added 2026-08-27)

- First-release scope cut — Tom (8/16): "we need to look seriously about what
  we can take off for a first release. Liz and I are ready to hook up the bank
  to Stripe." Decide which screens are in v1, hide the rest, and do the Stripe
  go-live checklist (live keys, webhook, price, paywall copy). Call cost
  guards (below) should land before real customers can rack up realtime
  minutes. (added 2026-08-16)
  → Screen cut SHIPPED 2026-08-18 (see Shipped): customers see Translate,
  Live, Chat, Photo; Call/Tabletop/Video are founders-only. STILL TO
  DO before charging: Stripe live keys + live price ids + production webhook
  (Tom's dashboard work), one real end-to-end purchase, and ideally the call
  cost guards. → The call cost guards landed 2026-08-27 (PR #39); Stripe went
  live 8/22 and the money path was certified 8/23, so this entry is closed
  except for the note that /call stays founders-only and is not what anyone is
  being charged for.
  → Tabletop un-cut 2026-08-19 (see Shipped): Tom walked RC1 on the Droid and
  could not reach Table at all. It is customer-facing now; Call and Video stay
  founders-only.
  → Tutor pulled from RC1 2026-08-18 (second cut): it is unfinished and is
  planned as a PREMIUM feature, so it is gated behind
  NEXT_PUBLIC_ENABLE_TUTOR (lib/release.ts), off by default. With the flag
  off it is hidden from everyone, founders included — nav link gone, /tutor
  redirects to /, and the /api/tutor routes 404 so a disabled feature cannot
  bill OpenAI realtime or Azure. Nothing was deleted; set the var to 1 and
  redeploy to bring it back.
  → **No longer the state (corrected 2026-10-04):** the flag is ON in
  Production, so /tutor is live for every signed-in account. No tutor route
  is founder-gated; founders only skip the minutes meter and the lesson cap.
  `GET /api/tutor/lessons` is **public on purpose** — Tom's decision
  2026-10-04 (the free app is the funnel, revenue is businesses, public course
  content is on-strategy). Do not re-gate it.
  → Curriculum plan for bringing it back: `docs/tutor-curriculum-plan.md`
  (14 language-agnostic intent modules, crawl/walk/run loop, engineering
  order — cost guards land before customers). (added 2026-08-19)
  → PHASE 1 built 2026-08-25, PR #35, open for Tom — steps 1-3 of the plan
  plus Conversation Partner and the catalog wiring step 4 asked for. The
  fourteen modules are data (`lib/tutor/modules.ts`), lessons generate per
  (module × target × learner) with the contrast hook and are cached so repeat
  visits are free, and crawl/walk/run runs against real Azure and real
  realtime. **The flag stays off** — phase 2 is the plan-minute metering, and
  the hook points for it are already emitted (`lib/tutor/meter.ts`: a start
  line at mint, an end line at hang-up, one session id tying them). Run log
  and transcripts: `docs/tutor-phase1-verification.md`. What phase 2 owes:
  debit the minutes in those two functions, move `checkTutorAllowance` behind
  them, decide whether `tutor_sessions` is written server-side, and put
  progress somewhere better than localStorage.
  → PHASE 1 MERGED to main 2026-08-26 (PR #35). **The flag is still OFF in
  Production** — verified after deploy that /tutor 307s to / and all four
  /api/tutor routes 404 on taoslite.com, so customers see zero change. The
  Azure pronunciation leg that phase 1 could not run locally (its key is
  SENSITIVE in Vercel) was closed by Tom on the branch preview, so crawl
  scoring is confirmed end-to-end against real Azure. **Phase 2 is the
  metering** and is the only thing standing between this and the flag going
  on: debit minutes in `startTutorSession`/`endTutorSession`
  (`lib/tutor/meter.ts`), move `checkTutorAllowance` behind them, decide
  whether `tutor_sessions` is written server-side, and move progress off
  localStorage.
  → Known state, deliberate: `NEXT_PUBLIC_ENABLE_TUTOR=1` is set in Vercel on
  the **Preview** environment with no git-branch scope, so EVERY branch
  preview shows tutor, not just the tutor branch. That is what founders want
  while phase 2 is built (preview = the place to exercise it), and it is safe
  because the var is absent from Production. Delete it from Preview, or re-add
  it with `--git-branch`, when tutor should stop appearing on unrelated
  preview builds. (noted 2026-08-26)
  → PHASE 2 BUILT 2026-08-28 (see Shipped) — the metering. Minutes are
  server-authoritative and reserved at mint, plan-then-pack, founders bypass,
  and pack purchases credit a PERSISTENT balance through a replay-safe
  webhook. `tutor_mastery` is dropped rather than reused. **Tutor is now one
  environment variable from public**: the flip checklist is in the PR body and
  in Shipped below, and flipping it stays Tom's ceremony, not a merge.
- /live "On-device" mode: find out why it never works, or delete it — Tom
  (8/18): it has never once worked for him. Gated off for RC1 behind
  NEXT_PUBLIC_ENABLE_ONDEVICE_STT (lib/release.ts), so /live now has one
  engine and no toggle; Ambient AI was already the default and does the same
  job over WebRTC. Nothing was removed — the recognizer, its watchdog,
  lib/languages/recognition.ts and /api/live-translate are all still there,
  and `NEXT_PUBLIC_ENABLE_ONDEVICE_STT=1` brings the toggle back for testing.
  Post-RC, in this order:
  1. **Availability detection.** The screen decides support by looking for
     `window.SpeechRecognition ?? window.webkitSpeechRecognition`. Safari
     defines `webkitSpeechRecognition` and then fails at `start()` or returns
     nothing, so the constructor's presence is not an answer — find out what
     is (a permissions query? a timed first-result probe?).
  2. **PWA standalone.** Test from the home-screen icon, not just the
     browser: installed standalone is where Tom actually uses the app, and
     several WebKit bugs make recognition behave differently there.
  3. **Silent-failure UX.** Today a dead recognizer looks exactly like a
     working app that hears nothing — tap START, no error, no feed. Whatever
     the verdict on (1) and (2), the mode must say out loud when it isn't
     hearing anything, and offer the Ambient AI switch itself.
  If the answer is "iOS will never do this reliably", that is a fine answer —
  take the mode out properly rather than leaving a flag off forever.
  (added 2026-08-18)
- ⚠️ The pricing page still sells tutor minutes — BLOCKS charging anyone.
  Landing.tsx and Paywall.tsx advertise "15 / 45 / 200 tutor minutes /
  month" on every plan, lib/stripe.ts sells add-on minute packs, and
  layout.tsx's site title and description say "AI language tutor". With
  tutor gated off, all of that sells something the app will not do. Pick one
  before the first real charge: rewrite the plans around translation limits,
  or turn tutor back on for paying tiers only. This was the exact reason
  tutor was kept in v1 on 8/18 (tests/release.test.ts said so), so pulling
  it reopened the question rather than settling it. (added 2026-08-18)
  → Answered a third way for v1.0.0 (see Shipped): the line items stay and
  get labelled from the same flag that hides the screen. The plans are still
  priced around tutor, so this unblocks charging **for translation** — the
  question of whether the prices themselves are right once tutor returns is
  still Tom's to make. (2026-08-19)
  → Fully answered 2026-08-28 by tutor phase 2: the minutes the page sells are
  real now, metered against the exact numbers printed on it (a test reads
  Paywall.tsx and fails if 45/200 and the enforced allowance ever disagree).
  The one line that was actively FALSE — "Packs add minutes for the rest of
  this month" — is fixed: packs credit a persistent balance that rolls over
  and never expires, while plan minutes reset monthly, and both halves of that
  are now said on the page before the charge. (2026-08-28)
- Chat push notifications (tier 2) — phones buzz when a message lands while
  the app is closed. Planned since chat tier 1 shipped. (added 2026-08-03)
- Call cost guards — SHIPPED 2026-08-27 (PR #39, see Shipped). /call is
  founders-only again, catalog-wired, and its per-minute cost is measured
  rather than guessed: ~$0.123/min → **~$0.058/min** for a two-phone call,
  with the numbers and the method in docs/realtime-cost-model.md.
  (added 2026-08-03, from the July 14/22 OpenAI bill spikes)
  → Still open, and deliberately: /call has never been walked on two real
  phones on two real networks. Everything below the transport was verified
  without them (two browser tabs for the peer-to-peer leg and the language
  handshake, a live realtime session for the interpreting), but the things
  that need a trip are the things a trip is for — carrier NAT, whether TURN
  turns out to be needed, and whether the ~1s the cloned voice costs is worth
  paying. The "⚡ Fastest" toggle on the lobby screen exists so Tom can answer
  that last one on a real call without a deploy.
  → **Walked 2026-08-31, and it did not connect.** Tom and Liz, two real
  phones: the call initiated and never came up. TURN was needed — see
  "the /call relay" in Shipped. The two questions still open are the ones
  that need the phones back: the three-row network matrix (same wifi /
  mixed / both cellular), and the cloned-voice latency.

- Cantonese field verdict — have the Cantonese-speaking guest judge the v3
  voice and the zh⇄yue auto-detection; swap ELEVENLABS_YUE_MODEL or tune the
  detect prompt based on her review. (added 2026-08-03)
- Reflections — the couples superglue, and the step after tutor on the arc
  (Translate → Connect → Learn → **Understand**). Couples who don't share a
  language run their whole relationship through TAOS; Reflections reflects
  that history back to them, reframed with warmth — never a verdict on who
  was right. Tom and Liz have already prototyped it by hand on their own
  transcripts. Sequenced AFTER tutor phase 2 meters and after group chat
  ships for the trip. Design constitution, consent model and safety rails:
  `docs/reflections-plan.md` — read it before any code, the guardrails are
  the product. (added 2026-08-25)

## Ideas

- **Interpreter mode in the founders' own cloned voices** — the realtime models
  speak in stock voices. Getting Tom's and Liz's clones means the model writes
  TEXT and ElevenLabs streams the speech (`output_modalities: ["text"]` +
  the streaming TTS endpoint, sentence by sentence): roughly +0.4–0.8 s before
  the first word of every turn, no natural barge-in mid-word, and ElevenLabs
  characters on top of the model. Or an OpenAI custom voice made from a consent
  recording, which the realtime models can speak in directly with no added
  latency — a different clone from the ElevenLabs one, so only ears can say
  whether it is "her". Tom's call. (added 2026-11-09)

- **Taokie invite should open in the installed app, not Safari (iOS).** On
  2026-11-02 Liz's first turns came from the Home Screen app (`standalone=1`,
  her own voice unlocked) and, after tapping Tom's invite, from Safari
  (`standalone=0`, stock voice, language pair reset to the device default) —
  iOS opens a tapped link in Safari, and the two have separate storage. Until
  the PWA owns its links (Universal Links need an Apple-signed app; a web
  manifest cannot), the invite screen could at least say "open this in the
  TAOS app" when it detects a Safari visit from an installed-app household,
  and the personal-voice unlock + language pair could follow the ACCOUNT
  rather than the browser.

- **TAOS as a WhatsApp translation contact — PARKED.** The TAOS WhatsApp
  number described in `claude/whatsapp-bridge.md` becomes a forward-based
  translator: send it a voice note or text and get translated text plus a
  voice note back. The user starts every exchange, so there is no 24-hour
  window or template problem; the Business API still cannot join a group.
  Every exchange costs a Meta conversation fee plus STT and TTS, so it needs
  a per-user cap. It fits crews already living in WhatsApp and gives Liz a
  strong 30-second demo, but the home-card share above supersedes it for
  personal use.
  → Do not rebuild what the phones now ship free. WhatsApp added on-device
  text translation in 2025-09 for EN↔ES on iOS and Android, plus voice-note
  transcripts. iOS 26 Live Translation covers typed Messages and live Phone
  and FaceTime on iPhone 15 Pro and newer with Apple Intelligence.
  (added 2026-10-18)

- **Counter / tablet mode — PARKED pending Liz's five-business list.** Field
  observation, 2026-10-16, in a Utah insurance-office lobby: three Spanish
  speakers could not get served, and handing them TAOS by QR failed because
  they could not scan it or did not know how. The buyer is the business. Put
  a tablet on the counter that the clerk turns toward the customer; nobody
  downloads anything. Start with independent pharmacies and other small,
  owner-on-site businesses, not chains.
  → Before a pitch, prove the existing screens flow works as a single-device,
  two-way counter mode rather than the two-phone flow it was built for, and
  have a precise answer to **"do you keep transcripts?"** before putting it
  in front of a pharmacy.
  (added 2026-10-18)

- **Choose the TTS engine per target language — PARKED.** Fish Audio's clone
  sounds fine in Chinese and bad in Spanish, verified in
  `taos_lite_tts_log` on 2026-10-07; see `claude/tts-log.md`. The small build,
  when it is worth doing, is Fish for `zh` and ElevenLabs for everything
  else. Not now. (added 2026-10-18)

- **TAOS "even liter" offline mode — Gemma 4 E2B on-device** — Tom (9/6):
  asked whether TAOS-LITE could run standalone on his iPhone 15 Pro Max with
  Gemma 4 E2B doing the work. Feasible in principle: E2B (5.1B total, ~2B
  effective footprint, Apache-2.0) takes audio in, so one model could replace
  STT + translate; official LiteRT-LM and 4-bit QAT builds exist, and there
  is a WebGPU browser demo (webml-community/Gemma-4-WebGPU). The catch is
  the PWA boundary: in-Safari inference needs iOS-26 WebGPU plus a ~2 GB
  model download inside WebKit's per-tab memory ceiling (borderline), while
  the comfortable path is a native shell (Capacitor + LiteRT-LM or MLX),
  which is a product shift. TTS would fall back to `speechSynthesis` —
  neutral voices only, no clones. Quality well below the cloud path outside
  the big languages, but the payoff is offline + zero marginal cost.

  → Tom (9/6), the actual want: **bare-minimum offline translation for Liz**,
  working somewhere with unreliable cell coverage — no signal means TAOS-LITE
  is dead for her. Open to leaning on Apple's built-in AI. Step 0 is not a
  build at all: Apple's stock Translate app does fully offline two-way spoken
  conversation once both languages are downloaded (Settings → Translate →
  Downloaded Languages, plus On-Device Mode) — covers ~20 major languages
  incl. Spanish. If TAOS itself must work offline, Apple's Translation
  framework is native-only (no Safari/PWA access), so that route means a
  native shell; Gemma 4 E2B (above) is the deeper DIY fallback.
  Tom (9/6): Liz's pair is **ES↔EN only** — inside Apple's offline list, so
  the stock app covers her now. "It's pretty good, but it's not us" — if
  field use wants "us," the smallest build is the native shell wrapping
  Apple's Translation framework (TAOS UX, Apple brains), not Gemma.
  Tom (9/6), after getting it working himself: "even Apple's app... it just
  feels like you're driving a baseline Honda." The fallback works; the
  experience is the gap.

- **/fast's live mic — PARKED 2026-08-31, and worth reviving on Android.**
  Tom's call, and the one-line version is: *worked on Android, killed by the
  iOS WebKit audio stack after three fix rounds; candidate for an Android-only
  revival; see the events log and PRs #49/#50 for the forensic file.* The
  platform keyboard's mic replaced it — every phone already has one, it lands
  its words in the same box, and it is the control people already know.

  Nothing was deleted. `NEXT_PUBLIC_ENABLE_FAST_MIC=1` brings back the dock
  (`components/fast/FastMicDock.tsx`), the streaming hook
  (`lib/fast/useLiveDictation.ts`, four watchdogs), the hand-built audio graph
  (`lib/fast/micCapture.ts`), the batch fallback (`lib/fast/useDictation.ts`),
  the audio-seconds ledger (`lib/fast/speechMeter.ts`) and the three routes,
  which 404 everyone while the flag is unset. `lib/release.ts` has the list;
  `tests/fast-mic-parked.test.ts` pins that it is a park and not a deletion,
  and every test the mic shipped with still runs.

  **What killed it.** The Speech SDK opens the microphone itself, in the order
  `new AudioContext({sampleRate: 16000})` → `resume()` → `getUserMedia`, from
  inside `startContinuousRecognitionAsync` — which the hook only reached after
  an `await` for a token. WebKit only starts an AudioContext built inside a
  user gesture, and it does **not throw** for this: it resolves, leaves the
  context stopped, and the recogniser starts, the socket opens and the button
  lights up over a graph that never runs. Azure, hearing digital silence on a
  continuous session, sends back no partial, no final and no cancellation, so
  nothing rejects and no fallback fires. Round 2 moved the whole capture into
  the press handler and added four watchdogs; round 3 found the case where the
  *track* is the dead thing rather than the context, and the fallback was
  inheriting it. Tom's iPhone was still dead after all of it.

  **Why it is worth keeping.** It was not broken everywhere — it streamed
  correctly in real Chrome from a real click (960 frames, 2.58s of genuine
  16 kHz mono PCM, valid WAV; `tests/live-fire/fast-mic-capture-browser-check.mjs`),
  and Android is the platform where a custom mic buys something the keyboard
  cannot: **auto-detect between the two pills**. iOS keyboard dictation
  transcribes in the KEYBOARD's language, so on an iPhone the other side of a
  pair means switching keyboards first. That is the accepted cost of this
  decision, and it is the thing an Android-only revival would win back.

  **Two things to settle before it ever ships past founders** — both were
  "Up next" items until the mic came off, and neither is worth carrying in a
  live backlog for a screen nobody can reach:

  1. **Relay the websocket, or accept the residual.** The mic talks straight
     from the phone to Azure, which is what puts partial transcripts on screen
     while somebody is still speaking, and is also why the server can never
     count that audio directly. It is bounded (a token per press, a
     reservation per utterance, a rolling hourly budget, a reaper) but Azure's
     `issueToken` TTL is **ten minutes and not configurable**, with no narrower
     scope to request — so a lifted JWT is ten minutes of recognition the
     server hears nothing about. `TAOS_FAST_SPEECH_LIVE_TOKENS` (default 6)
     caps unexpired tokens per account; **set it to 2 before going public** —
     the 6 was slack for a field test with a lot of reloading. Relaying through
     a function and metering the bytes is the only thing that closes it, and it
     costs the latency the feature exists to buy, so it wants measuring first.
  2. **The founder speech bypass turns itself back on.**
     `fastSpeechUnlimited()` in `lib/release.ts` ties the bypass to the GATE
     rather than to the person, deliberately: a meter that exempts the only
     people who can reach the screen has never been tested. It flips on the day
     `NEXT_PUBLIC_ENABLE_FAST=1`. Nothing to remember, only something to
     re-read if the hourly budget feels tight —
     `TAOS_FAST_SPEECH_SECONDS_PER_HOUR` is the dial (default 600s, about
     twenty spoken quickies an hour).

  (added 2026-08-31)

- The context cap belongs on the other three realtime screens too — found
  while costing /call (PR #39, docs/realtime-cost-model.md). Every Realtime
  response re-reads the whole session, as audio, at $32/Mtok; measured on a
  live session, an uncapped one billed **209% of the audio actually spoken and
  was still climbing turn over turn**, against 66% and flat with
  `truncation: { type: "retention_ratio", token_limits: { post_instructions:
  100 } }`. /call has that cap now; `/api/live/realtime`,
  `/api/tabletop/realtime` and `/api/tutor/realtime` do not, and none of them
  was written knowing this was happening.
  /live is the one to look at first: it speaks AUDIO (the expensive
  modality) and an ambient session is meant to run for a long time, which is
  exactly the shape that pays for its first minute over and over. The right
  cap is not necessarily 100 for all three — /tutor is a CONVERSATION and
  genuinely wants history, so it needs its own number rather than this one
  copied. Worth measuring each the same way before changing any of them.
  (added 2026-08-27)
  → SHIPPED for /live and /tabletop 2026-08-28 (see Shipped). "Worth measuring
  each the same way" turned out to be the whole job: the guess that 100 would
  do everywhere was wrong in both directions. /live needs **150** (at 100 it
  repeated a summary verbatim, having lost the audio it was meant to be
  summarising — it coalesces, so it holds more than one segment at a time);
  /tabletop is fine at **100** and breaks at 75 (it invented a sentence). The
  exposure was far worse than /call's 209%: **/live billed 460% of the audio
  spoken and /tabletop 400%**, both still climbing. /tutor is deliberately
  untouched, exactly as this entry said it should be.


- Data-map follow-ups (from the read-only audit, `docs/data-map.md`,
  2026-08-26) — Reflections groundwork turned up four things worth deciding
  before any couple-data plumbing lands. (1) Two backup tables,
  `taos_lite_translations_bak_20260706` (2,081 rows, **zero** overlap with the
  live table) and `_bak_20260825` (1,718 rows), hold full `original_text` /
  `translation_text` with no FK to `auth.users` — so they survive account
  deletion, are unreachable by "clear history", and are unreadable by the
  people whose words they are. That is the sharpest edge against Reflections'
  "delete means delete — raw *and* derived". (2) `taos_lite_chat_messages`
  cascades on `sender_id`, so deleting one partner's account leaves the other
  half of the dialogue in place — and nobody can delete a chat message at all
  (no DELETE policy, no route). Revocation semantics need settling. (3) Voice
  audio in `chat-voice` (27 objects) has no delete path and orphans on account
  deletion. (4) `tutor_mastery` is dead (0 rows, no code refs) with a stale
  `course_id in ('tom-spanish-1','liz-english-1')` CHECK — it looks like the
  right home for phase 2's "progress off localStorage" and would reject every
  real module id. **Dropped 2026-08-28** in
  `supabase/migrations/20260828_tutor_metering.sql` with the reasoning in the
  migration: progress is NOT landing in phase 2, so the honest move was to
  remove the trap rather than rebuild a table nothing is ready to use. When
  server-side progress does land it wants a table keyed the way
  `lib/tutor/progress.ts` is keyed — module × target × learner — which is not
  what this was. Also noted: `taos_lite_predict_models` still carries
  `direction in ('en-es','es-en')`, and ten of the fourteen tables exist only
  in the database, not in `supabase/migrations/`. (added 2026-08-26)
- /chat: Tom's member language reads `bs` (Bosnian) in BOTH threads, including
  the real Tom & Liz one — so Liz's Spanish is being translated into Bosnian
  for him, and 35 messages have `source_lang = 'bs'` recorded. Almost certainly
  a stray tap from the 100-language catalog testing. One tap on /chat fixes it
  going forward; the historical rows would stay wrong. Left alone deliberately
  by the read-only audit. (added 2026-08-26)
- /chat should translate on what you WROTE, not on what you read — the send
  and voice routes take the sender's own member language as the source
  (`sourceLang = me.lang`) and feed it to the prompt as "the sender usually
  writes X". In practice the model translates whatever actually arrives — a
  Polish message in an en→es thread still comes out Spanish (verified 8/19) —
  so the hint is harmless. The GATE is not: `targetLang === sourceLang` skips
  translation altogether, so if both members read the same language, a message
  typed in a third one is delivered raw. Real detection (the JSON
  `source_lang` + `translation` shape /api/translate already uses — see the
  field-name warning in lib/translate/prompts.ts) would fix both, make the
  stored `source_lang` true, and let the composer line name the language it
  detected instead of "anything you write". Note the one thing the current
  behavior gets right by accident: `source_lang` = the sender's own language
  is what makes the cloned voice follow the SPEAKER, so a detector must not be
  wired straight into the voice choice. (added 2026-08-19)
- Real app icon — the home-screen icon shipped with trip mode is a generated
  placeholder (an amber speech bubble; scripts/gen-icons.mjs redraws every
  size). Swap in real art before the app store push or any wide launch.
  (added 2026-08-17)
- Bosnian voice check on the trip — Bosnian text synthesizes fine, but
  ElevenLabs has no Bosnian in its multilingual models; it renders the text
  with Croatian/Serbian pronunciation, which should pass but has never been
  heard by anyone who speaks it. First local who reacts to the voice is the
  verdict — same kind of field check as the Cantonese one above. (added
  2026-08-17)
- Expand histories to the other features — Tom (8/16): "can we think about
  expanding histories to the other features. I know that's big and will likely
  require some database work." Today only /translate saves history. Sketch:
  one shared `feature_history` table (user, feature, payload jsonb, created_at)
  in Supabase with RLS per user; /live, /call, /chat (already stored), /video,
  /vision each append their turns/results; HistoryDrawer grows a feature
  filter. Decide retention (photos/audio are big — store text only). (added
  2026-08-16)
- Tutor hyperlink study words for more instruction. 
  - Preserve the lesson flow: only vocabulary or deliberately teachable words
    should look interactive, rather than turning every sentence into a field of
    blue links.
  - Tapping a study word should open an in-app word-study sheet or route, not
    send the learner to a random external grammar page.
  - The explanation should be generated from structured lesson metadata where
    possible and may use an LLM for clear learner-specific teaching.
  - Example for Spanish `quiero`: show the dictionary form `querer`, the meaning
    in this sentence, speaker/person (`yo`), present-tense form, a compact set of
    useful contrasts (`quieres`, `quiere`, `queremos`), negative/question forms,
    pronunciation playback, and two or three examples drawn from current and
    earlier lessons.
  - Example for English `want`: show base form, present forms (`I/you/we/they
    want`, `he/she wants`), negative and question patterns (`don't want`, `Do
    you want...?`), pronunciation, and examples explained in Spanish for Liz.
  - The detail surface should offer a small substitution or recall exercise so
    deeper study remains active learning rather than a dictionary detour.
  - Track taps as a learner signal. Repeatedly opened words may be confusing or
    important and can later influence review or teacher explanation.
  - Course content should explicitly mark `studyWords` or vocabulary tokens;
    do not infer links from raw string matching alone because punctuation,
    conjugation, repeated words, and multiword expressions will make that
    fragile.
  - First implementation can be deterministic and local to the ten-day Tutor;
    external web links are fallback/reference material, not the primary UX.
  (expanded 2026-08-03 from Tom's Tutor study-word idea)
- Tutor notebook for notes and saved vocabulary — let each learner capture what
  matters while using the course instead of keeping a separate paper list.
  - Add “Save word” from a study-word card and “Add note” from a lesson or drill.
  - Keep Tom and Liz notebooks separate, with the course, day, lesson, source
    sentence, target word or phrase, and date attached automatically.
  - Allow a personal note or memory hook, plus lightweight tags such as verbs,
    food, home, confusing, practice, or favorite.
  - Provide notebook views for all notes, saved vocabulary, and items due for
    practice; support search and simple filtering by day, topic, or tag.
  - Let the Tutor use saved items for optional actions: explain more, generate
    examples, quiz me, pronounce it, add it to review, or make a short practice
    session. LLM help is useful here, but saved data and core notebook behavior
    should remain deterministic and available without generation.
  - Start with local persistence so it is immediately usable, then sync signed-in
    notebooks across devices through the existing account data layer.
  - Saved words should be able to feed the mastery/review queue, but notebook
    capture must never interrupt or reset the current lesson position.
  (added 2026-08-06 from Tom's Tutor notebook idea)
- Lessons from your own history — "What better way to learn the language than
  from what you've already said?" Search your history, block-copy a sentence
  or two, and it becomes a lesson. In Tom's words: "it tells me the words,
  translates the words, the meanings of the words, it tells me why it's in its
  particular sentence structure, and what it means in context, and then it
  helps me practice how to say it fluently." The core problem it solves: from
  the English side you know the words but put them in English order.
  - Words: word-by-word gloss, including what the form carries (the subject
    inside a conjugated verb, clitics like te/lo).
  - Why this order: contrast with English order; show the wrong English-order
    version next to the right one; name the rule (clitics before a conjugated
    verb, dropped subject, adjective after noun, gustar-style inversion).
  - Meaning in context: from the surrounding conversation (the viewer's
    context panel already assembles it): tone, tú/usted, idiom.
  - Practice: build up from the end of the sentence, say it with Crawl's Azure
    pronunciation score, a substitution drill so it becomes a pattern, then
    recall from the English alone. Save to the notebook/review queue above.
  - Home: /tutor, as a "from your own words" source that each user draws from
    their own saved history. The local viewer can be Tom's picker meanwhile.
  - Privacy: generating a lesson sends the picked sentences (never the
    history) to the LLM provider; some history is Tom's deliberately pruned
    sensitive material.
  - Cheapest first step: prototype the words / order / context breakdown on
    real picks and judge the explanation quality before building practice.
  - PROTOTYPED 2026-09-26 in tools/translations-viewer (Lesson button / select
    text → lesson). Findings: gpt-4.1 explained well but marked correct,
    flexible orders as mistakes ("Tengo unos raviolis ahí" struck through) and
    invented a correction it hadn't made; gpt-5.5 got the same sentences right
    and flagged real traps ("hago le", dropping the doubled le). The cost is
    speed: about 15s a sentence (42s for a three-sentence message). The
    word-for-word line is assembled in code from per-word glosses; asked for
    the whole line, gpt-4.1 drifted back into English order.
  - Lessons are SAVED (local_exports/lessons/, keyed on source ids plus the
    selection) with a library: note, regenerate, delete, open in context.
  - Stress run on 13 written-for-the-test sentences (never real history):
    slang, speech-to-text slips, bad translations, gustar, subjunctive,
    clitic pairs and Italian all held up. Fixed after the run: it rewrote
    colloquial speech into textbook Spanish, taught "arrecho" with no
    regional warning, put commentary in the trap line, padded one-word
    sentences, and reported "added a period". Rerun it with
    tools/translations-viewer/scripts/lesson-stress.mjs after any model or
    prompt change.
  - PRACTICE built (viewer): hear each sentence and chunk in Liz's cloned
    voice (normal/slow, cached), record, and get an Azure score per word,
    saved on the lesson. Verified with real providers: Liz's audio of "Le
    hago una pasta rapidita" scored 98.8 against that sentence and 13.2
    against a different one. Still to do: the substitution drill,
    recall-from-English, and a review queue built from saved attempts.
  - LANGUAGES selectable (2026-09-27): "Learning" and "Explained in". Liz
    can learn English from the same history, explained in Spanish, with
    mistakes typical of a Spanish speaker ("I'll make to her a pasta quick").
    Headings are localised for English and Spanish only; other explanation
    languages get English headings.
  (added 2026-09-26 from Tom's idea)
- Group chat — e.g. 1 Spanish + 3 English speakers, everyone reads the whole
  conversation in their own language. Schema (threads/members/messages) is
  already generic; needs accounts for guests, a thread picker, sender names
  on bubbles. Two-language groups fit the current design; 3+ languages needs
  per-language translations. (added 2026-08-03, designed 7/22)
  Planned in docs/group-chat-plan.md — trip-critical, targeted before Spencer's
  Bosnia/Italy trip; "Per-seat languages at /tabletop" below shares the design.
  (planned 2026-08-19)
- Multi-language phase 3 — SHIPPED 2026-08-27 (PR #39, see Shipped). /call
  was the last screen still hardcoded EN⇄ES; it reads the shared pair now, and
  the handshake this entry called "the actual work" is a `language` message on
  the call's own signaling channel. Each phone announces what its owner
  speaks, the other echoes back once, and both interpreters point themselves.
  Walked EN⇄IT across two browser contexts, including a mid-call switch to
  Portuguese that the far end followed without either side rejoining.
  (added 2026-08-03, narrowed 2026-08-18)

- Per-seat languages at /tabletop — the table is one PAIR today, which is
  exactly right for two people and wrong for four. A party where one end of
  the table is Italian, one is Bosnian and two are English needs a language
  per SEAT and a translation per listener, which is the same shape as the
  "Group chat" idea above and probably wants solving once for both. Deferred
  out of the 8/18 catalog work deliberately: the pair maps cleanly onto two
  ends of a phone and anything richer is a new screen, not a wider one.
  (added 2026-08-18)
- Chrome for more than six languages — the app's own buttons and status copy
  are translated into six (STRINGS in TranslatorShell, L in TabletopShell).
  All hundred get a faithful translation in their own language; what they get
  in English is the furniture around it — "TAP TO TALK", "Translating…".
  Worth adding one for a language people keep using. (added 2026-08-18)
- Delete lib/realtime/tabletop.ts — dead since /tabletop moved to explicit
  push-to-talk turns; nothing imports it. It hardcodes en/es language
  inference and a speaker1_en/speaker2_es routing model, so it is the most
  likely place for the two-language ceiling to grow back if someone reaches
  for it. Left alone on 8/18 rather than deleted uninvited. (added 2026-08-18)
- Guest voice clones — quick-clone a recurring guest so their translations
  play in their real voice instead of the stock one. (added 2026-08-03)
- Use lib/net's fetchWithRetry in /chat and /live fetches — /translate,
  /tabletop already have it; extend if "Load failed" is ever seen there.
  (added 2026-08-03)
- Decide the fate of the stale `dev` branch — merged-history only or does it
  hold anything worth keeping? (added 2026-08-03)
- /call automatic resync — quietly rebuild whichever piece drifts every
  10–15 minutes during a natural pause and swap it in: the input bridge via
  `sender.replaceTrack`, or a new realtime session opened before the old one
  closes. Waiting on the `[taos-call-lag]` telemetry (E6) to say WHICH piece
  drifts; building both blind is how two bugs ship. The manual Resync button
  is the stopgap. (added 2026-09-14)
- /call cost accounting drops the old session on every rejoin (E7) — endCall
  reads only the current interpreter's spend, so `[taos-call-cost]`
  under-reports every call over 60 minutes, and every Resync press makes it
  worse. (added 2026-09-14)
- Safeguard the translations viewer and its data better — "there's you and me
  that access this machine but soon we should safeguard a little better." Today
  tools/translations-viewer runs on blackbird with no login of its own
  (loopback + Tailscale only, `--tailnet`), `.env.local` holds the real
  service-role key, and the viewer reads the history folder that is the ONLY
  copy of Tom's pruned sensitive translations. Candidates: a per-person
  sign-in, a read-only DB key instead of service-role, encrypting the history
  archive at rest, and keeping merged exports out of `local_exports/`.
  (added 2026-09-26)

- **Conversations need participants — who was there, not just whose phone it
  was** — a row in `taos_lite_translations` carries one `user_id`, and that is
  the *device*, not the speaker and not the counterpart. Both voices go into
  one handset on the home screen, so the account on a row says only whose phone
  was on the table: **1,275 rows on Liz's account are somebody else speaking
  English into it, and 1,335 on Tom's are somebody speaking Spanish into his.**
  Who the second person was is nowhere, so "give Liz her conversations" cannot
  be answered — it returns every conversation her phone witnessed with anyone,
  and still misses the ones with Tom that happened on his phone. Only `/chat`
  knows pairs today (49 translated messages between them).
  - **Decided: sticky by default, one button to forget.** Remembering is the
    default because Tom and Liz are the common case; a single "don't remember
    this" press covers the waiter and the walk-up. It should be pressable
    *after* the conversation, not only before — foresight is what makes toggles
    fail, and the worst case then is a few minutes of existing rather than a
    permanent mislabel.
  - **The general model is many-to-many, not a "Liz bit".** Teachers and
    students, a household, anyone with a roster. Separate the *label* from the
    *identity*: a label is what your phone calls someone ("Maria", "Period 3")
    and costs them nothing; an identity is an account, needed only when they
    must *receive* something, or when two devices must agree they mean the same
    human. Identity is established once, out of band — never at translation
    time, which is what keeps the login out of walking up to a stranger.
  - Shape: `person(id, owner_id, display_name, linked_user_id?)`,
    `conversation(id, device_user_id, started_at, remember)`,
    `participant(conversation_id, person_id)`, and a `conversation_id` on each
    translation row. The label is the durable thing and the account binds to it
    later, so months of "Maria" become hers the day she accepts an invite.
  - **`/chat` already has this shape** — `taos_lite_chat_threads` +
    `taos_lite_chat_members` (many-to-many already) + `taos_lite_chat_invites`
    (out-of-band linking). The home screen simply never got it. The one
    extension needed: a participant must be allowed to be a roster entry with
    no account, not only a `user_id`.
  - **The permission rule falls out: you can see a conversation you were in.**
    That answers the original question exactly — Liz gets what she participated
    in, not everything her phone recorded, and not Tom's conversations with
    other people.
  - **Payoff: speaker names for free.** With two known participants and two
    known languages, direction *is* the speaker (on Tom's phone `en→es` is Tom,
    `es→en` is Liz). One bit turns orphan rows into a named transcript — the
    difference between a data dump and source material for Love in Translation.
    Three or more participants breaks this and needs real speaker ID.
  - **Friction at scale:** sticky stays on whoever was picked; most-recent
    first; groups ("Period 3") so a teacher picks once per class, not once per
    student. Groups also make a forgotten switch expensive — a whole afternoon
    lands on thirty people — so a visible indicator matters more with groups
    than without.
  - Turns already clump: a 10-minute gap splits Tom and Liz's combined history
    into **1,089 sessions averaging 6.7 turns**, so sessions are recoverable for
    the existing archive even though counterparts are not. Retroactive
    labelling is finite if it is ever wanted — Tom's call was that it is not a
    priority.
  - **Open:** does "don't remember this" *delete* or merely *exclude*? Delete
    is the only version where the button's promise matches what happens, and it
    removes the leak class rather than shrinking it — but it has no undo.
  (added 2026-09-30 from Tom's many-to-many conversation)

- **Disclosure needs joint consent — a conversation is jointly owned** —
  participation lets you *read* a conversation; it does not let you hand it to
  a third party, because that exposes the other person too. Raised by wanting
  to use an AI as a marriage counselor over Tom and Liz's history, some of
  which is very intimate. Neither party can disclose alone. Model it as
  *grants* rather than permissions: `grant(id, purpose, scope, created_by,
  revoked_at)` and `grant_approval(grant_id, person_id, decision, decided_at)`,
  where purposes look like `ai_counselor`, `podcast_episode`, `export_to_liz`.
  A disclosure proceeds only when **every participant of every conversation in
  the set has approved that grant**, computed at send time over the actual set
  rather than assumed from a past yes. The counselor case is a *standing* grant
  — the AI wants the history continuously — which makes it the most
  consequential kind and the one most worth making easy to revoke.
  - **This depends on the participant model above.** You cannot ask "did
    everyone agree" until you know who was there. Today the question is not
    expressible.
  - **Revocation does not un-send.** Once it is at a provider it is out, and a
    revoke button afterwards is theatre. Consent has to be real before the
    first send, and the UI must not imply otherwise — this is the one place
    where a tidy "both agreed ✓" creates false comfort.
  - **The content names third parties.** These conversations discuss family and
    friends by name, including their health and their marriages. Tom and Liz
    consenting does not cover those people, and no mechanism can. Worth
    deciding knowingly rather than discovering later.
  - **A blanket retroactive grant would leak strangers**, because the existing
    rows have unknown participants and the walk-ups are mixed in unlabelled.
    Giving an AI the back-history honestly means labelling sessions first.
  - **Design for a quiet no.** One partner will want this more than the other.
    If a decline is reported — "Liz denied your request" — the mechanism
    becomes pressure, and consent under pressure is not consent. A grant should
    simply not activate, without naming who withheld it.
  - Practical: use an API path with zero data retention (AI Gateway ZDR, or the
    Claude API) rather than consumer ChatGPT, where the transcript sits in a
    history that cannot be audited.
  - **Open:** when someone links their account they gain access to months of
    transcripts they were present for but never expected to read. Defensible —
    they were there — but it should be a deliberate moment, not a side effect.
  (added 2026-09-30 from Tom's AI-counselor conversation)

- **`/study` — lessons from your own conversations, as a screen in the app** —
  **→ SHIPPED 2026-10-02 as PR #74 (dark; see Shipped). Kept here for the open
  "Say it" billing decision below.** —
  the viewer's lesson prototype (tools/translations-viewer) is the most
  valuable thing built this year and it lives in the worst possible place: a
  loopback server on blackbird, reachable only over Tailscale, only while the
  laptop is awake and a dev server is running. An evening spent trying to get
  it onto Liz's phone failed on iOS VPN prompts, MagicDNS and a missing
  `:3019` — none of which are the feature's fault, and all of which stop
  existing the moment it is a route in the app she already has installed.
  - **Named Study · Estudio**, and it is deliberately NOT the tutor. **Tutor**
    teaches you someone else's curriculum (Crawl/Walk/Run, a path through
    material you did not choose). **Study** has no curriculum, because the
    material is your own life. Tom had the word for this as a missionary
    learning Chinese: 补习班 *bǔxíbān* — not 学习 "study" plainly, but
    **supplementary** study, 补 meaning to supplement or make up. The work you
    do in addition to the class. That is precisely the split.
  - **Its own flag, not `tutorEnabled()`.** `/tutor` is held back because it is
    unfinished; a finished Study screen must not be blocked behind it. A
    separate gate also lets Study ship to Liz while tutor stays dark.
  - **Most of it already ships.** Azure pronunciation scoring is
    `app/api/tutor/assess` (already behind `guardSpend`); ElevenLabs TTS
    including Liz's cloned voice is `app/api/tts`; per-user isolation is RLS on
    `taos_lite_translations`. What is missing: a lesson-generation route
    wrapping the hardened prompt in `tools/translations-viewer/lib/lesson.mjs`
    (384 lines, money route, needs `guardSpend`), a `taos_lite_lessons` table
    with RLS (no lessons table exists today — the tutor's lessons are course
    content), and the screen. The expensive, fiddly legs are done. Note the
    assess route is currently gated by `tutorEnabled()`; Study needs that path
    reachable without turning the tutor on.
  - **Needs no participant model.** Each person studies their own rows and RLS
    already scopes them, so nobody sees anyone else's data. The who-was-there
    work belongs to *sharing an archive*, not to teaching one person from their
    own history — the two looked coupled and are not.
  - **Does want `session_id`**, though: a lesson built from a whole exchange
    beats one built from an orphan line, and which turns belonged to one
    conversation is the one thing that cannot be reconstructed later.
  - **Probably absorbs the Tutor notebook idea** above (saved words, notes, a
    review queue, added 2026-08-06). That entry assumed the notebook hung off
    the course; vocabulary saved from your OWN conversations belongs here, and
    this is a better home than a course Liz may never take.
  - **Rejected alternative: exposing the viewer publicly.** Putting
    `tools/translations-viewer` behind a Cloudflare Tunnel + Access on
    `ritualstack.io` (the machinery already runs there for mc/dash) would work
    and would take an evening. It was turned down on purpose: it puts 16,000
    intimate records on the public internet guarded by one Access policy, and
    still depends on a laptop staying awake. It hardens a prototype instead of
    shipping the product. The viewer stays local, single-user and Tom's — which
    is also the honest answer to the "safeguard the viewer" entry above: not a
    login, just nobody else uses it.
  - **v1 shipped without "Say it" scoring, on purpose (PR #74, 2026-10-01).**
    The screen does pick-a-line → breakdown → hear it in the speaker's cloned
    voice → library. Pronunciation scoring is the one leg left out: the app's
    Azure scoring is `/api/tutor/assess`, which is metered through TUTOR
    MINUTES (`beginTutorSession` / `settleTutorSession`) and gated by
    `tutorEnabled()`. Wiring Study into it is a decision about billing — do
    Study attempts spend tutor minutes, does the assess route get a second
    gate (`tutorEnabled() || studyEnabled()`), does `tests/tutor-flag.test.ts`
    still hold — not a wiring job, and it was not smuggled into the port.
    Decide that, then it is one route change and the viewer's `practice.mjs`
    (record → 16 kHz WAV → assess) ported into the card's ● Say it button.
  - Stacked on #73 (`session_id`). DEPLOY ORDER: apply
    `20261001_translation_sessions.sql`, then `20261001_study_lessons.sql`,
    before either reaches production; then `NEXT_PUBLIC_ENABLE_STUDY=1`.
  - **"Say it" DECIDED and built (PR #75, 2026-10-02).** Study borrows
    `/api/tutor/assess` rather than growing an unmetered copy: same Azure
    spend, so the same meter and the same allowance rule. The route's gate is
    now `tutorEnabled() || studyEnabled()`; Study attempts spend tutor minutes
    like any other (founders unlimited). Attempts persist through the existing
    `saveTutorAttempt` into `tutor_attempts` with `course: "study"` — no
    schema change (checked: no CHECK on `course`, owner-only RLS). Ported from
    the prototype: peak-level silence check before Azure, interrupted-mic
    handling, and the hint that NAMES what cost the score. Verified on the
    preview: assess answers 401 with only the study flag on. The one thing no
    test can run is a real recording — that is a tap on a phone.
  (added 2026-10-01 from the evening spent failing to get the viewer onto
  Liz's phone)

- **Tutor: manually add personal focus words — ON HOLD, may be deprecated.**
  Let Tom, Liz, and all Tutor users type in words they want to focus on in
  their language studies, including words that do not appear in the current
  course or lesson.
  - Keep a personal focus-word list for each learner and target language,
    with the ability to add, edit, and remove words.
  - Let learners select their words for focused Tutor practice and review,
    including meanings, pronunciation, examples, and recall exercises.
  - Connect manual entries to the planned Tutor notebook and saved-vocabulary
    features, with entry available directly in the Tutor rather than requiring
    a lesson word to be tapped or saved first.
  → On hold 2026-12-26: a newer idea supersedes this one. Do not build it.
  Keep it here until that idea is written up, then retire it or fold what
  still applies into the new entry. First recorded only on the uncommitted
  `docs/tutor-focus-words` worktree, never on main.
  (added 2026-09-06 from Tom's request for himself, Liz, and other users)

## Languages: the two tiers, and adding one

TAOS speaks **100 languages** as of 2026-08-17 — the whole list lives in
`lib/languages/catalog.ts` and nowhere else. Everything derives from it: the
server allow-list (`lib/realtime/languages.ts`), the /translate pills, the
search sheet, the /video and /vision dropdowns, and the photo target.

**Tier 1 (34) — the full experience.** Heard, translated, and spoken back.
These are the languages ElevenLabs' model can actually say out loud: the 32 its
default model reports, plus Bosnian (which has no entry of its own and rides
Croatian pronunciation) and Cantonese (which routes to `eleven_v3`).

**Tier 2 (66) — text only.** Whisper hears them and the translation is just as
good; nothing in the pipeline can say them out loud. The app shows the
translated text, skips synthesis entirely, and says so up front — a muted
speaker on the pill, "Text only" in the sheet, and "Text only · Solo texto"
where the Play button would be (all three drawn by `components/TextOnly.tsx`,
which is the only place that mark exists). No error, no waiting on audio that
was never coming. Every screen asks the same way: `requestSpeech` in
`lib/tts/speech.ts` is the one road to /api/tts, and it answers `null` — never
an error — when there is no voice to be had. Photos are unaffected: /vision never spoke, so a text-only language
reads a menu exactly as well as any other.

**To add a language**: add one row to `CATALOG` in `lib/languages/catalog.ts`.
That is the whole job — no second list, no flag table, no shell edit.

- `code` must be the code the transcriber knows it by (Whisper's), because
  that is the id every route reasons about.
- `label` is the ENGLISH name and is load-bearing: the translation prompts
  interpolate it ("The speaker talks in Bosnian"), so it has to read as a
  language name to a model.
- `tts` must be CHECKED, never guessed:
  `curl -H "xi-api-key: $ELEVENLABS_API_KEY" https://api.elevenlabs.io/v1/models`
  and look for the code in the model TAOS actually uses (`ELEVENLABS_MODEL`,
  default `eleven_turbo_v2_5`). Getting this wrong is the one failure the
  tiers exist to prevent: confident audio in the wrong language's phonology,
  which a listener has no way to recognize as broken.

The app's own CHROME (buttons, status copy) is translated into six languages,
which is a separate and much smaller list — `lib/chrome/copy.ts` (it was
`STRINGS` in `TranslatorShell` and a cut-down twin called `L` in
`TabletopShell` until PR #68 made it one table). A language without an entry
there gets English buttons and a faithful translation in its own language,
which is the trade that lets the catalog grow without a translator. Adding a
seventh is a kindness to a language people keep using; it is not a
prerequisite for using it — and since #68 the fallback is per KEY, so a
language can have six words written for it without the other hundred going
blank.

## /call test pairs: granting and revoking access

- **Where:** the `CALL_ALLOWLIST_EMAILS` env var in Vercel (project `taos-lite`, Production), read server-only by `isCallAllowlisted()` in `lib/release.ts`.
- **Format:** addresses separated by commas, e.g. `ana@example.com, ben@example.com`. Case and spaces don't matter. An entry that isn't a single address (`*`, `all`, `@example.com`) is ignored, and an unset or empty list lets nobody in.
- **To add:** `vercel env rm CALL_ALLOWLIST_EMAILS production`, then `vercel env add CALL_ALLOWLIST_EMAILS production` with the full new list (or edit it in the dashboard), then redeploy. The person signs in with that exact Google address and opens `taoslite.com/call`. There is no nav pill for them.
- **To remove:** delete the address from the same list and redeploy. Nothing else holds it.
- **The public flag stays off:** do NOT set `NEXT_PUBLIC_ENABLE_CALL`, which opens /call to everyone. Don't add test pairs to `NEXT_PUBLIC_FOUNDER_EMAILS` either: that list also grants /fast, /video, unmetered tutor, and the orphan sweep, and it ships in the public bundle.

## Shipped

- Yearly plans — Basic $59.90/year and Premium $199.90/year, "2 months free",
  permanent and beside the monthly plans (Tom, 2026-12-22). Monthly / Yearly
  toggle on the paywall for people about to buy; a yearly subscriber is the
  same tier as a monthly one. Hidden until both `STRIPE_PRICE_BASIC_YEARLY` and
  `STRIPE_PRICE_PREMIUM_YEARLY` are set — Tom creates the prices in Stripe
  (steps in `docs/stripe-live-fire.md` "Yearly plans"). Spanish toggle copy
  pendiente de revisión por Liz. (PR #180)

- Never lose a home turn — every second of a home-screen turn is saved on the
  phone (IndexedDB) as it is heard and kept until its translation comes back
  or the person taps Delete. A failed 4:30 chunk, or two missed heartbeats to
  `/api/ping` (every 10 s while recording), shows "Sin señal — tu audio está
  guardado en el teléfono. Sigue hablando." at once; a failed chunk is tried
  again from its audio before it becomes `[audio perdido]`. A final send that
  still fails keeps the audio, shows Reintentar, and resends by itself when the
  signal returns (online / page visible / every 30 s, at most 5 times). A turn
  left unsent — app closed, phone died — is offered as Enviar / Borrar the
  next time home opens. Origin: Liz, 2026-12-08, lost ten minutes of a serious
  conversation to "Problema de conexión"; Tom, 2026-12-09: "we try the easy
  things, and if the easy things don't work, we save on the phone and we let
  the user know." Straight to production by Tom's call (rare failure, hard to
  stage). Spanish strings pendiente de revisión por Liz. iPhone web pages
  cannot vibrate, so the warning is a pulsing banner, no buzz.
  (shipped 2026-12-09, PR #170)
- Dictate — Wispr-style styled dictation, plus a paste-in Decoder
  (`/dictate`, founders only). Tap, talk, tap: clean text back in one of four
  styles (Formal, Professional, Conversational, Casual), in the language
  spoken or another; tapping a different style re-writes the same words with
  no second transcription. Decoder tab: paste a fast, unpunctuated message and
  get it punctuated in its own language plus a faithful translation into the
  reader's, with a short note where the original is genuinely unclear (Tom,
  2026-11-27, for Liz's texts). Copy and Share. Nothing stored, nothing
  metered. Gate `dictateVisibleTo()`; flag `NEXT_PUBLIC_ENABLE_DICTATE` unset.
  Brief: `docs/dictate/CLAUDE.md`. (built 2026-11-27, PR #145)
  Same day, Tom: dictations run to ten minutes, recorded in chunks like a
  long home turn (hard stop at 10:00, nothing lost, one rewrite of the whole
  transcript), and the route takes a Supabase bearer token so the iOS app
  `taos-dictate` can call it — a missing or bad token is now 401 ahead of the
  founders gate's 404.
- The transcriber no longer invents text from silence — two seconds of
  silence came back as "I need a doctor." and was translated as if spoken;
  `gpt-4o-transcribe` wrote words for 79 of 80 silent clips. A guard in
  `lib/translate/silenceGuard.ts` (level, no-words, prompt-echo,
  no-speech-probability, and low confidence checked by a second opinion)
  turns those into the existing "nothing heard" on every route that
  transcribes. Knob `TAOS_STT_SILENCE_GUARD=0` restores the old request.
  — 2026-11-27, PR #146
- Daily study reminder email, opt-in — Tom (2026-11-18): "we want them to
  invite us into their lives every day." A "Remind me every day" toggle on
  `/study` and `/tutor` (default OFF, hour of day in the person's own time
  zone, default 8:00), one short email with a phrase of the day from the
  built-in course and one button, in their own language. Audience knob
  `TAOS_DAILY_EMAIL` = off | founders | all (unset = founders). Hourly Vercel
  Cron on `/api/email/daily` (Bearer `CRON_SECRET`; anything else gets a 404,
  like the walkie sweep); Resend behind `lib/email/provider.ts`. **Rule: no
  user conversation text in email, ever** — the phrase comes from
  `content/tutor-course` only (`lib/email/phrases.ts`), and the only personal
  thing in it is a count of days. One-click unsubscribe (signed link +
  `List-Unsubscribe` headers), auto-pause after 21 days away with one last
  email, bounces never mailed again. Tom did the outside work himself: Resend,
  the sending-domain DNS, and the five env vars (`RESEND_API_KEY`,
  `TAOS_EMAIL_FROM`, `TAOS_EMAIL_FOOTER_ADDRESS`, `TAOS_EMAIL_LINK_SECRET`,
  `RESEND_WEBHOOK_SECRET`); migration `20261118_daily_email_prefs` applied
  2026-11-18 — 2026-11-18, PR #139
- /live: two-way Auto-detect, and saved conversations — an "Auto-detect" chip
  on /live (off by default, per device, `taos.live.auto`): one phone between
  two people, each heard segment written in the OTHER language of the pair,
  read from the tabletop's `[xx]` tag; a miss keeps its words, names no
  language and is counted. Word for word only; the session writes text
  ($0.036/min of room speech), so voice is off by default and, turned on,
  reads each line through /api/tts with the mic held shut while it plays plus
  a transcript echo guard. "Save this conversation" (text only, off by
  default, founders unless `TAOS_LIVE_SAVE=subscribers|all`) with `/live/saved`
  to read, export as .txt and delete; migration `live_saved_conversations`
  applied 2026-11-17. Copilot's eight review findings fixed before merge: a
  readout dies with its session; the echo entry is recorded when playback
  really starts; the Voice button's Auto branch is ambient-only; Auto tapped
  while connecting is reconciled; the link to `/live/saved` stays for anyone
  with saved text; echo matching handles scripts without spaces; the saved
  list is paged ("Show older"); and a conversation is read in pages of 1,000 —
  this project's PostgREST returns at most 1,000 rows per request and no error
  whatever `.limit()` asks, measured on production — so a long one reads and
  exports whole, and anything short of whole says so. Tom and Liz ran the
  preview for a 90-minute two-way conversation — 2026-11-17, PR #137
- Home turn: ten minutes, recorded in chunks — ten minutes for paid
  subscribers and founders (`TAOS_HOME_MAX_TURN_MS`), five for free / trial
  (`TAOS_HOME_MAX_TURN_FREE_MS`), with a hard stop. At 4.5 minutes the recorder
  is swapped on the same mic stream (`lib/translate/chunkedRecorder.ts`); each
  closed chunk is transcribed while the speaker keeps talking and the last one
  triggers ONE translation over the stitched text (`lib/translate/longTurn.ts`).
  A chunk that fails becomes `[audio lost m:ss]` where it was lost and the rest
  goes through. /review keeps one joined file per turn. One finished turn is
  still one translation against the quota. Also fixes the runaway cap (a
  2026-11-10 turn ran 2,236 s on a `setTimeout` that never fired): the cap is
  now asked every second, every frame and on visibility/focus, against two
  clocks. `[taos-translate-timing]` gains `chunks= chunk_fail= stitch_ms=`.
  Phone-tested by Tom and Liz on the preview — 2026-11-16, PR #134
- /live: Summary / Word for word — two chips under the language line, open to
  everyone, remembered per device (`taos.live.style`), switchable while live
  without a restart. Summary is /live exactly as it was (the default). Word
  for word renders every sentence, one response per heard segment, oldest
  first; past 90 s behind it skips a segment and says so in the feed rather
  than inventing. `[taos-live-mint]` gains `style=`. Spanish labels pendiente
  de revisión por Liz, shipped as written on Tom's say-so. Phone-tested by Tom
  and Liz on the preview — 2026-11-16, PR #133
- /tabletop: long unbroken phrases no longer vanish — the "holds its breath,
  then no translation" report was the 100-token context cap pruning a segment
  longer than ~6.5 s, so the response was created with `audio_tokens: 0` and
  the model wrote nothing or invented. `lib/tabletop/turnFlush.ts` now commits
  by hand every 5.5 s while a voice is open (`TAOS_TABLETOP_MAX_SEGMENT_MS`),
  flushes what VAD never closed at turn end, waits while events keep arriving
  (6 s of nothing or 45 s in all, "Still finishing…" on the button), keeps and
  marks what arrived from a timed-out turn, and leaves out any response that
  read no audio. `TAOS_TABLETOP_VAD` (default `party`, unchanged) adds a
  `quiet` setting. Phone-tested by Tom and Liz on the preview — 2026-11-16,
  PR #135
- Checkout: Link wallet off the page, fulfillment observable — new checkouts
  had stalled on `checkout.link.com` "Processing…" since 2026-08-18 (four
  people, every session expired unpaid; renewals never affected). Both session
  routes (`/api/stripe/checkout`, `/api/stripe/pack`) now go through
  `lib/stripeCheckout.ts`: explicit `payment_method_types` (default `card`;
  `TAOS_CHECKOUT_PAYMENT_METHODS` is a comma list read per request, and
  listing `link` restores the old behaviour whole) plus
  `wallet_options.link.display = "never"`. If Stripe rejects either parameter
  the session is retried without it and `[taos-checkout]` says `degraded=1`.
  Cost: Klarna, Cash App and Amazon Pay leave checkout too.
  `[taos-stripe-webhook]` logs one fields-only line per event and per
  fulfillment write (`rows=0` = a 200 that changed no profile), and
  `[taos-stripe-reconcile]` on the daily sweep's cron path logs paid sessions
  from the last 48 h with no entitlement — log only, no auto-granting.
  Verified: Tom walked the branch preview (plain card form, no Link block, no
  Link email-code intercept), and a production session created after the
  merge logged `methods=card link=never degraded=0` — 2026-11-14, PR #131
- Tabletop Interpreter mode — `/tabletop` gets an **◉ Interpreter** chip:
  continuous, hands-free, briefed interpreting between the two people at the
  table, founders only, behind the server-only `TAOS_INTERPRETER_ENABLED`
  (unset = no chip and every `/api/tabletop/interpreter` route 404s). After
  Tom and Liz's table A/B on 2026-11-09, Realtime 2.1 (the default) and
  GPT-Live are the keepers; Translate and Gemini stay selectable. Grok and
  ElevenLabs are HIDDEN unless the deployment names them in
  `TAOS_INTERPRETER_EXPERIMENTAL_ENGINES` (comma list; unset in Production) —
  both degrade into a repeating "folding" sound on our WebSocket playback
  path, and the mint route will not mint a hidden engine. 30-minute session
  cap (`TAOS_INTERPRETER_MAX_MIN`), 60 s idle stop, one `[taos-interpreter]`
  cost line per session. Migration `20261109_interpreter_context.sql` is
  Tom's to apply (the mode runs without it, on the role alone) — 2026-11-09,
  PR #124
- Retired fast model replaced — `/fast`'s OpenAI fallback default moves from
  `gpt-4.1-nano` (shut down 2026-10-23) to `gpt-5.6-luna`;
  `OPENAI_FAST_MODEL` is still the override, and Production has it set to
  `gpt-5.6-luna`. The shared `chatCompletion` now sends no `temperature` to
  GPT-5/6 and o-series models (`acceptsTemperature` in
  `lib/translateProvider.ts`), which is what the fast path was failing on.
  Whisper's successors are prepared but not flipped: every `whisper-1`
  default is unchanged, `gpt-transcribe` gets plural `languages[]` hints,
  `/review`'s alternate-transcriber list is now
  `TAOS_REVIEW_STT_FALLBACK_MODELS`, and `docs/model-inventory.md` records
  the shutdown dates and the two blockers (`gpt-live-transcribe` is
  Realtime-only; `/video` needs `verbose_json` timestamps) — 2026-11-09,
  PR #127
- Transcriber quits early — short-transcript auto-retry on `/api/translate`
  (under 0.4 words/s on a clip of 8 s or more → one pass through
  `TAOS_TRANSCRIBE_FALLBACK_MODEL`, kept only at 2× the words), Redo ·
  Rehacer on `/review` and home's result card (`POST /api/review/redo`,
  founders, stored beside the first result), and quiet normalize
  (`lib/translate/normalize.ts`). Production went out with
  `TAOS_STT_NORMALIZE=0`, so normalize is off for everyone and the timing
  line reads `norm_gain_db=?`. With the flag 0 at build, ffmpeg is out of the
  `/api/review/redo` function; `/api/translate` still sits in the same Vercel
  function as `/api/video/process` (as it did before this PR), so that one
  carries ffmpeg either way — 2026-11-09, PR #122
- /review in Spanish for Liz — the review page's chrome (gate, filters,
  counts, language names, flag buttons) follows the phone owner's language
  via `lib/chrome/copy.ts`, keyed on `mine` — 2026-11-06, PR #120
- Second opinion on /review — a second transcriber re-reads each kept clip
  (word-diffed) and a text model grades the translation (meaning, tone,
  issues) per turn or per day; "Suspects first" sorts by the lowest score;
  it highlights, a founder flags; nightly pass stays off
  (`TAOS_REVIEW_NIGHTLY` unset) — 2026-11-06, PR #121
- Founder translation review — each founder opts their OWN audio in
  (`profiles.review_keep_audio`, default off); home and Taokie turns keep the
  clip 14 days (`TAOS_REVIEW_RETENTION_DAYS`) in the private `review-audio`
  bucket; `/review` lists newest first with ▶ audio, day + speaker filter,
  one-tap flag, and "Download flagged clips" in the transcriber probe's
  clip-set format; swept by the walkie cron — 2026-11-04, PR #118
- Pinned Stop/Clear on /live — sticky bottom bar that stays above the
  scroll (in-flow, last child); /tabletop needed no bar because nothing
  there scrolls — 2026-11-04, PR #117
- Taokie invite link + sync fixes — invite is `/taokie/<code>` (a path
  survives the sign-in bounce) and auto-joins; hold heartbeat is a broadcast,
  not a presence re-track (Supabase kills the channel on the 6th presence
  update per 30 s); "Not delivered" asks the server first — 2026-11-04,
  PR #115
- Taokie — push-to-talk translation walkie (/taokie, founders only, behind
  server-only `TAOS_WALKIE_ENABLED`; routes 404 and the page says "Not
  enabled" with the flag unset) — 2026-11-02, PR #114
- Phase timing — one `[taos-translate-timing]` line per home turn and
  `[taos-fast-timing]` per /fast burst (diagnostic) — 2026-10-28, PR #110
- Conversation context window — last 3 turns handed to /api/translate as
  fenced context, disambiguation only — 2026-10-28, PR #111
- Auto transcriber override — `OPENAI_AUTO_TRANSCRIBE_MODEL` for auto mode
  only, inert until set, plus the accuracy probe — 2026-10-28, PR #109
- Mixed-language turns as segments — an auto turn returns per-language
  segments, each spoken in its speaker's voice — 2026-10-28, PR #108
- Tabletop auto-detect — one phone, two languages, nobody taps (founders,
  behind `TAOS_TABLETOP_AUTO_ENABLED`) — 2026-10-28, PR #107
- **Every TTS request is logged: engine, voice id, whose voice, which device** —
  Tom, 2026-10-07: Fish Audio sounded like a different VOICE on his phone than
  on his computer, and ElevenLabs the same on both; he wanted a log that says
  "which voice id was used, when, from what device." `/api/tts` logged nothing
  on success. Now every request writes a `[taos-tts]` line to the Vercel log
  and a row to `public.taos_lite_tts_log`: the provider that actually spoke
  (`engine`) beside the one asked for (`requested_engine`), the exact
  `voice_id`, `voice_role` (tom/liz/stock), `unlocked` as the server saw it,
  device family / browser parsed from the User-Agent, a 12-hex `ua_hash`, a
  client `standalone` hint (Home Screen app vs Safari tab) and the `surface`.
  No text, no email, no raw UA. Service-role only (RLS on, no policies). The
  write is fire-and-forget behind `waitUntil` with a 3s timeout; a failed
  insert is a warning, never a failed request. `tests/tts-request-log.test.ts`.
  (shipped 2026-10-07, PR #87)

- **The default voice is ElevenLabs again; Fish Audio stays for testing** —
  Tom's decision, 2026-10-07, on phone playback quality: Fish Audio sounded
  acceptable on a computer the night #85 made it the home screen's subscriber
  default, and bad on the phone. A subscriber's home screen now starts on
  ElevenLabs (`SUBSCRIBER_DEFAULT_ENGINE` in `lib/tts/engine.ts`); Fish is
  still a pill on the voice-engine picker (moved second, behind ElevenLabs)
  and is only reached by tapping it. Nothing else ever asked for Fish — every
  other screen either names ElevenLabs/OpenAI or names nothing, which
  `/api/tts` already reads as ElevenLabs. The engine choice is not stored, so
  no phone carries a saved Fish preference past a reload.
  `tests/tts-default-engine.test.ts` pins the default and that the cloned
  voices go to ElevenLabs when no engine (or ElevenLabs) is named.
  (shipped 2026-10-07, PR #86)

- **Home follows the phone's owner, in one language** — Tom's decision,
  2026-10-04: home's chrome reads `copyFor(mine)` (`pair[0]`, the phone's
  owner) instead of the active speaker's language, the way `/call` and the #77
  nav already did. Speaker-following was right for one phone passed across a
  table and wrong for two people each holding their own: Tom's buttons went
  Spanish the moment Liz spoke into his phone. `source` still decides who is
  speaking and which way a turn is translated; it just no longer picks the
  language of the buttons. Two follow-ups from Tom's look at production went
  in the same PR: the result card shows no "Translation · …" header until
  there is a result under it, and every label on home except the auto-detect
  record button's `Hablar · Speak` (doubled on purpose — it greets both
  people) renders in one language — picker, checkboxes, Flip/Play, the trial
  banner and its "Mejorar el plan" button, the language sheet and the install
  banner. Closes the Up next item "Home screen chrome should follow the
  phone's owner" (added 2026-10-04). (shipped 2026-10-04, PR #83, 8d07aa7 —
  merged on Tom's approval after he was given the preview URL; verified by
  the full suite, the one-language fence tests and the headless browser
  script; NOT tested on a phone.)

- **Paid lesson generation is capped per user per month** — `POST
  /api/tutor/lesson` and `POST /api/study/lesson` now reserve one generation
  in `public.lesson_generations` before calling the model, and refuse with a
  429 the screen shows once a user has had 30 tutor or 60 study generations
  in the UTC calendar month. Study's `force: true` counts; cache hits don't;
  founders are exempt (recorded unmetered, the tutor-meter rule). The numbers
  came from production: Study's busiest users made ~5 generations each in its
  first two days, and the tutor cache holds 13 lessons from every user since
  launch. Closes the Up next item "Cap Study lesson generation per user per
  month" (added 2026-10-02). `GET /api/tutor/lessons` deliberately stays
  public and uncapped — Tom's decision, 2026-10-04. (shipped 2026-10-04,
  PR #80; migration `20261004_lesson_generation_cap.sql` applied)

- **A first-time visitor's pair follows their phone** — the root layout reads
  `Accept-Language` on the server and seeds the starting pair from it, instead
  of every stranger opening Spanish-first. Only the chrome languages map (en,
  es, bs, it, zh, yue); anything else gets the old default. A saved pair still
  wins at mount. (shipped 2026-10-04, PR #78, e461ea1)
- **`/call` speaks one language per phone** — every word of `/call`'s chrome
  moved into `lib/chrome/copy.ts` (the home screen's and Table's tables lifted
  into it too), resolved from `mine`, so Liz's phone reads Spanish and Tom's
  reads English; no more `English · Español` on one control. Rebased onto #67,
  the Resync button and the "hearing nothing" notice were reconciled to say
  Resync / Resincronizar — approved by Tom 2026-10-02. Two-phone test cleared
  by Tom and Liz 2026-10-02. (shipped 2026-10-02, PR #68)
- **`/study` — lessons from your own conversations, in the app** — the viewer's
  lesson prototype moved to a route behind Liz's own account: pick a line (history
  grouped into conversations by `session_id`), get the breakdown, hear it in the
  speaker's cloned voice, keep a library. Its own flag `NEXT_PUBLIC_ENABLE_STUDY`,
  never `tutorEnabled()`. Shipped DARK: the flag is on Preview only; production
  redirects `/study` home and the route 404s. "Say it" scoring deliberately left
  out — a billing decision, see the Ideas entry. (shipped 2026-10-02, PR #74,
  c76c369; migration `20261001_study_lessons.sql` applied)
- **`session_id` on every saved translation** — the client mints a uuid per
  conversation and a new one after ten minutes of silence, measured from the
  last turn; old rows stay null on purpose. The one fact that is cheap at the
  moment of speaking and unrecoverable later. (shipped 2026-10-02, PR #73,
  db9a07b; migration `20261001_translation_sessions.sql` applied)
- **The default register is tú, not usted, 2026-09-11** — PR #65. Liz
  field-tested #64 on production: talking with Tom, TAOS had him address her as
  *usted* — "es como que si estuviéramos en el principio... me siento
  incómoda." She was right. Register belongs to the relationship between the
  two speakers, not to a global app default, and the people using TAOS talk to
  each other every day.
  → `DEFAULT_REGISTER` in `lib/translate/prompts.ts` is `"tu"`. Every surface
  on the default follows (home, `/try`, auto-detect, `/call`, `/tabletop`,
  `/translate`); `/chat` already passed `"tu"` and now agrees. `usted` and
  `registerLineFor("usted")` stay callable for a future kiosk/business context.
  → The tú line now reads as a standing rule for the whole conversation, not a
  one-time choice — #64's known limit was register drifting between turns. It
  names only the form to keep, never usted (naming the failure primes it).
  → `/call` restates the form of address just inside its closing REMINDER: one
  long session hears its instructions once, and the rule sat eight
  instructions from the end. `/tabletop` is frozen and only gets the constant.
  → Per-pair register (a picker) is a separate item, not this one.
  → Two-phone field test on the preview is pending before merge.

- **Say it the way a native speaker would, 2026-09-10** — PR #64. The Driver
  read every translation prompt in the app side by side and found each surface
  describing the same job in different words — "concept paraphrase" on the home
  screen, "faithful and complete" on `/call`, "capture the gist the way a close
  friend would relay it" on `/try`, the screen a stranger meets first — and
  **none** of them saying the two things a Spanish speaker notices in the first
  sentence: whether "let me see" comes out as *a ver* or as the calque
  *déjame ver*, and whether they are being addressed as **tú** or **usted**.
  → One exported `MEANING_FIRST_RULE` in `lib/translate/prompts.ts`, appended
  verbatim to the home screen and `/try` (both tones), auto-detect (both tones),
  `/call`, `/tabletop`, `/chat` send + voice, and `/translate`. It says the job
  outright: closest to the original meaning, no more and no less — **not word
  for word, not a summary** — every fact, name, number and condition plus the
  feeling behind it, the natural equivalent over the literal rendering, and the
  speaker's register preserved.
  → **Formality is now stated, and it defaults to `usted`.** The app is handed
  across a counter to a stranger; being too formal with a friend is a smile,
  being too familiar with a stranger is a mistake. `/chat` is the one override
  to `tú` — that thread is explicitly between partners. No UI for it yet.
  → **Two surfaces are excluded on purpose.** `/live` stays a summarizer (a
  rolling gist of a room is its job; its forced-flush problem is E2 and is
  untouched here) and `/fast` stays literal (a sign or an address wants the
  word, and a "natural equivalent" would be exactly wrong). `/vision`, `/video`
  and tutor are out too — no speaker, no register.
  → `/try` now sends `tone=detailed`, the same as the home screen. The casual
  branch stays: the classic tabletop still sends it.
  → README stopped advertising a Casual/Detailed toggle the home screen has not
  had since 8/9.
  → `tests/meaning-first-rule.test.ts` pins where the rule appears, where it
  deliberately does not, the "a ver" example verbatim, and that the realtime
  `OUTPUT LANGUAGE … REMINDER` bookends still survive the ~90 longer words.

- **The wake lock outlived the translation, 2026-09-06** — PR #61. Tom's
  iPhone went from ~2 days of battery to ~half a day just from leaving TAOS
  open in a tab. The lock was added on 8/2 for a real bug (the phone slept
  mid-utterance) and it overshot: `TranslatorShell` and `TabletopShell` each
  called `createWakeLockHold(() => true)` **in a mount effect**, so the answer
  to "should the screen stay awake?" was `true` for the life of the page —
  MacBooks included. `/live` and `/call` were already gated on a running
  session, but nothing capped a session that never cleanly ended.
  → `lib/wakeLock.ts` is now `hold(reason)` / `release(reason)`, keyed by
  reason, with one idle rule: **nothing acquires at mount**; the acquiring
  moments are the push-to-talk mic opening, a `/call` connecting, a `/live`
  session starting, the `/fast` mic going live, and a tutor speech attempt
  recording. The last release keeps the lock for a **60s grace** so the pause
  between two turns does not blink the screen off, and a new hold inside the
  grace cancels it. A reason nobody has refreshed in **60s** is dropped
  regardless — ongoing sessions prove they are alive through `keepWake()`,
  which re-holds every 20s, so a shell that crashed mid-call cannot leak the
  lock past a minute. Hidden releases explicitly; visible re-acquires only if
  a reason is still active, and time spent hidden does not count against the
  idle cap. The 8/2 fix is intact underneath: the sentinel's `release` event
  still re-acquires without a `visibilitychange`, and a rejected (or
  synchronously throwing) `request()` never escapes. Every hold and release
  writes to `/call`'s on-screen trail, so a field report can show it. 15 tests
  in `tests/wake-lock.test.ts` pin the whole rule set. Field-tested by Tom on
  an iPhone, 2026-09-11: the phone auto-locked after a spoken turn, and a call
  held the screen awake for its duration.

- **The captions were there. They were 591px down a 659px phone, 2026-08-31**
  — PR #TBD. Tom and Liz, two phones, same house, minutes after #56 landed:
  the relay preflight **passed on both phones** (Cloudflare keys confirmed
  minting and allocating on real networks — the first end-to-end proof they
  are good), the call connected, audio worked, video worked, and there were
  **no captions**. Two hypotheses were live: the interpreter never started, or
  it started and the text never reached the screen.
  → **The production logs answered it before any code was read.**
  ```
  [taos-call-cost] room=AMOR mode=clone pair=en->es seconds=125 responses=7
    speech_s=20.5 text_out_tok=96 tts_chars=244 usd=0.0251
  ```
  `tts_chars` is incremented in exactly one place — `speakTranslation` in
  `lib/call/interpreter.ts` — reached only from `onTranslationDone`, and only
  past the `if (muted) return` guard. 244 of them proves the interpreter ran,
  that translations completed, that the screen's own handler fired, and that
  the voice was ON, so it spoke. **The captions existed in React state.** The
  API was never the problem: a live-fire session built from the shipped
  session object returned `response.output_text.delta` ×14 and a clean
  `response.output_text.done`, and the whole client pipeline — a real
  forwarded WebRTC track into a real `gpt-realtime` session — produced
  captions end to end in a browser on the first try.
  1. **The root cause is geometry, and it was measured.** The call screen was
     a **1055px column poured into a 659px phone**. The video tile was
     `aspect-[3/4]` — a 477px portrait block — so the caption panel began at
     **591px** and the button that toggles captions sat at **811px**. On an
     iPhone SE the caption panel was *entirely* below the fold. Nobody scrolls
     a video call; they are looking at a face. The call phase is now
     `h-[calc(100svh-2rem)]` with the video on `flex-[2_1_0%] min-h-[7rem]`,
     so the tile takes what is *left over* instead of dictating it, and the
     secondary rows (the explainer, the language pills, the diagnostic trail)
     scroll inside their own box where they can never push a control off the
     screen again. `svh`, not `vh`: iOS measures `vh` against the browser
     *without* its toolbars — a viewport that only exists while you are
     already scrolling. The height sits on `<main>`, not on the column inside
     it: `box-sizing: border-box` is global, so `100svh` there has the
     safe-area padding INSIDE it. Subtracting a guessed `2rem` on the column
     instead comes up 81px short on an installed PWA — the notch plus the home
     indicator — which is the same bug again in a smaller size, and the rig
     has an arm that proves it. Measured after the fix: nothing overflows at
     375×553, 390×659 or 430×745, in Safari or installed, and the captions,
     both toggles and Hang up are above the fold on every one.
  2. **The interpreter can no longer fail silently.** This is the part that
     made a five-minute bug cost a day: the screen said *nothing* about the
     interpreter. It could mint, connect, translate, spend money and hang up —
     or never connect at all — and look identical. There is a status now, on
     the video, bilingual, in the same vocabulary as the relay preflight
     (`lib/call/interpreterStatus.ts`): *iniciando… / activo / no hace falta /
     ✗ falló* **with the reason on it**. Three holes closed underneath it:
     - **A connection that hangs rather than fails.**
       `onconnectionstatechange` fires `connected` and `failed` and nothing in
       between; a peer connection that never negotiates a pair, or a data
       channel that never opens, produced no event at all. 15s watchdog now,
       the same one the call itself got in #52.
     - **An error erased by its own cleanup.** `stop()` runs on the way out of
       every failure and finished by announcing `idle` — so the screen was
       told the interpreter had failed and then, three lines later, told it
       was merely not running. Failures are terminal now, and the first
       reason wins.
     - **Connected, and being fed silence.** The interpreter listens to the
       partner's track *forwarded out of the call's own peer connection*, and
       a forwarded track carrying nothing is invisible from every angle:
       connected, open, no error, nothing happens for the rest of the call.
       `onHearing` flips on the first VAD speech event, so *"activo"* and
       *"✓ activo"* are different states and only the second promises
       captions.
  3. **Two buttons that both said 💬.** "💬 Captions only" (the interpreter's
     VOICE) sat beside "💬 Captions" (the text panel), governing different
     things, and either one read as the way to get captions — while one of
     them turned them off. They are "🗣️ Voice on / 🔇 Voice off" and
     "💬 Captions on / 💬 Captions off" now, sharing no word and no icon.
     Captions default ON for every new call, and switching them off leaves an
     unmistakable dashed marker that says so and turns them back on when
     tapped — because an empty panel is exactly what a broken interpreter
     draws.
  4. **The log can answer this one next time.** `[taos-call-cost]` carries
     `captions=N` — what the SCREEN put up, beside what the interpreter
     produced. `captions` far below `responses` is now a fact in the log
     rather than something somebody has to reproduce on two phones.
  5. **/call's session object is a builder at last.**
     `lib/call/realtimeSession.ts`, like `lib/live/session.ts` and
     `lib/tabletop/session.ts` since the 8/28 cost pass. /call was the one
     realtime surface whose session no instrument had ever seen — this bug
     was diagnosed by copying it into a throwaway script by hand, which is
     the practice those builders exist to end. Proven byte-identical to the
     inline object, and `tests/realtime-cost-caps.test.ts` now asserts /call's
     100-token cap on the JSON actually posted to OpenAI rather than
     grepping the route for the word `truncation`.

  Not closed by this: the fix is measured in Chrome at three iPhone
  viewports, not on an actual iPhone — `svh` and Safari's toolbar behaviour
  are the two things only a real phone can confirm. And `tts_chars=244`
  proves the voice was *asked for*, not that Tom heard it; the second half of
  the field report ("did the interpreter voice speak?") is still formally
  unconfirmed, though the new status pill makes it self-answering on the next
  call.

- **Your own pill is not a flip, 2026-09-03** — PR #TBD. Tom, mid-call on
  `[en, es]`, saw the outlined EN pill his phone had captioned "You hear this",
  tapped it wanting English, and got Spanish. Tapping your own side is the
  FLIP — the rule that gives one row of pills both EN⇄IT and ES⇄IT at a table.
  At a table it is a good rule and one tap undoes it. On a call it did three
  things at once: re-pointed the live interpreter, announced the new language
  down the data channel so his partner's phone followed him into the wrong
  language too, and persisted the flipped pair to localStorage for whatever
  screen he opened next. The flip is an option now (`flipOnOwnSide`), off for
  the duration of a call and on everywhere else. Two things that hid it also
  went: the in-call row had no caption at all, so mid-call the only thing
  separating the solid pill from the outlined one was a `title` — and a phone
  has no hover; and `setDirection` moved the local direction before checking
  the data channel was open, so a re-point during the ~1s mint window was
  dropped with no retry while this phone believed it had moved. The notice
  that had been saying "tap Rejoin" at a screen with no Rejoin on it finally
  has one.

- **The interpreter was listening to a track Safari never sends, 2026-09-03**
  — PR #59. Two iPhones, Wi-Fi ↔ cellular. Both people heard each other's
  real voice perfectly and the relay minted `ready`, so the call itself was
  fine. Both interpreters minted at 20:06:29Z, both connected — and neither
  translated a single word. Zero responses, zero `/api/call/usage`, no error.
  Dead air until the idle timer.
  → **The fix**: `/call` handed the track it RECEIVED from the call peer
  connection straight to `addTrack` on the interpreter's peer connection, and
  WebKit sends silence when a received track is re-sent that way. Nothing
  throws. Server VAD commits nothing, and with `create_response: false` there
  is nothing to respond to, forever. The partner's audio now goes through a
  WebAudio graph first (`lib/call/audioBridge.ts`) — source →
  `MediaStreamAudioDestinationNode` → a LOCALLY GENERATED track, which is a
  thing Safari does transmit. One AudioContext per call, created inside the
  Join tap because iOS will not start one anywhere else, shared with the
  ducking graph in `lib/call/session.ts`.
  → **And the reason the fix ships with telemetry**: the cause above is
  inferred from the symptom, not measured on the phone. So the interpreter
  now polls its own `getStats()` every 2s and writes `interp in level=…
  energy=… speech_started=…` to the same on-screen trail the call uses;
  counts `speech_started` / `committed`; says "connected but hearing nothing"
  after 20s of connected silence, worded apart from the idle message; and
  sends `speech_started` plus the call's `transport` to the
  `[taos-call-cost]` log line, so `speech_started=0 seconds=180` is
  diagnosable from Vercel instead of from a phone in someone's hand.

- **The relay tells you it works before you dial, 2026-08-31** — PR #TBD.
  Tom entered `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_API_TOKEN` in
  Vercel and redeployed, and then nobody could find out whether they took.
  Every test of the relay since PR #52 has been the same procedure: two
  founders, two phones, two rooms, dial and see — and it had never once been
  observed connecting. A call is a terrible instrument. It answers five
  questions at once (keys, allocation, NAT, signaling, media) with one word,
  and PR #52 shipped exactly one bit of state to describe all of it:
  `relay: true | false`. False meant "no keys", "wrong keys" and "Cloudflare
  is down" indistinguishably, and the three want three different responses.
  → **The lobby now says, before anyone taps Join.**
  1. **Four words instead of one bit.** `not_configured` / `ready` /
     `rejected` / `error`, minted for real on the server —
     `POST /api/call/relay-status`, founders-only, same gate and same order
     as `/api/call/ice`. `rejected` is the one that earns the route: it means
     the keys are present and WRONG, which is a two-minute fix in Vercel that
     nobody could previously know to make. The credential it mints is thrown
     away; the response carries no ICE server, no username and no secret, so
     it is safe to run on every lobby render. The mint itself moved to
     `lib/call/turnMint.ts` so both routes ask Cloudflare the same question
     and cannot drift.
  2. **"Test connection · Probar conexión".** One tap, ~300 ms:
     `lib/call/relayProbe.ts` is `tests/live-fire/call-relay-check.mjs` with
     the terminal removed — two peer connections under
     `iceTransportPolicy: "relay"`, which forbids them the loopback they
     would otherwise take, so a connection that comes up came up through
     Cloudflare on this phone's real network. It uses a data channel, never
     the microphone: a preflight tapped idly in a lobby must not prompt, and
     on iOS a `getUserMedia` here would burn the gesture the real Join needs.
     **Minting and allocating are different questions** — a credential
     Cloudflare happily mints can still be refused by the TURN server, which
     no server-side check can see and which looks like "connecting…" forever
     on a phone. That is what the button is for.
  3. **One-way audio is a number now.** The other half of the 8/31 field
     report: Liz on 5G behind CGNAT, connected, heard, hearing nothing. Every
     word on the screen was true — `connected`, `relay`, a real candidate
     pair — because /call had no word for "connected, and half of it works".
     Connection details now polls `getStats` every 2 s and prints the two
     directions APART: `audio sending ✓ 1480 pkt · 49/s · receiving ✗ 0 pkt
     · 0/s`. A single "is audio flowing" boolean is TRUE on the sending side
     of a one-way call, which is why both phones would have shown green.
  → **Measured against the real thing, twice.** The Cloudflare keys mint
  (HTTP 201). `tests/live-fire/call-relay-check.mjs` — the run PR #52 could
  not do, because the key did not exist yet — connected two headless peers
  through real Cloudflare in **207 ms** on a relay/relay pair, 6 relay
  candidates, zero host or srflx. And the SHIPPED `probeRelay` was then
  driven in Chrome against real Cloudflare: **270 ms, relay/relay, 20 relay
  candidates**, with a negative control (a deliberately corrupted credential)
  correctly reported as `no_allocation` / TURN error 400 rather than a false
  green. Details in `docs/call-relay-verification.md`.
  → **And the answer to the question that started this.** The Cloudflare
  variables in Vercel are Sensitive and cannot be read back, so they were
  asked instead — a temporary secret-guarded route on a throwaway preview,
  deleted after: **`status: ready`, HTTP 201, six TURN URLs.** The keys Tom
  entered are GOOD. Cloudflare is not rejecting anything, which means the
  asymmetric audio Liz saw is not a credential problem and the per-direction
  counters above are now the instrument that matters.
  → **What this does NOT close.** It says nothing about carrier NAT. Both
  ends of the loopback are one phone, so it proves the relay is reachable and
  authenticating from where you are standing — not that Tom's phone and Liz's
  phone can meet on it. That is still a two-phone question; the difference is
  that when it fails now, three of the five reasons have already been ruled
  out on screen.

- **The nav is three tiers now: verbs, catalog, identity, 2026-08-31** —
  PR #55. Liz has been handing the app to strangers, and the header was three
  different kinds of thing in two menus: a pill row that mixed screens with a
  "Together ▾" disclosure holding two more, and a nine-dot menu holding FOUR
  screens plus History, the guide, About and Sign out. Which menu a screen
  lived in was an accident of the order it shipped in — which is how /guide
  came to tell readers, correctly, that the PHOTO TRANSLATOR lives in "the
  account menu".

  | | before | after |
  |---|---|---|
  | Pills | Live · Call · Together ▾ · Translate | **Translate · Live · Table · Chat · Call** |
  | Dropdowns in the pill row | one (Together ▾) | **none** |
  | Touches to /chat, /tabletop | 2 | **1** |
  | Nine-dot menu | 4 screens + 4 account items | **10 screens, as a 2-col icon grid** |
  | Account items | mixed in with screens | **their own avatar menu** |
  | Header height @390 / @320 | 96px / 148px | 96px / 148px (unchanged) |

  1. **Pills are the daily verbs, and nothing else.** Translate leads — it is
     the screen a stranger can be handed with no instructions at all, where
     every other pill needs a sentence first. Together ▾ is gone entirely: it
     was created on 8/19 to fix a WIDTH, not because two items earned a menu,
     and the row wraps now. /chat and /tabletop cost one touch instead of two.
  2. **The nine dots became a real app launcher.** Every surface TAOS has, as
     a 2-column icon grid with bilingual labels — including the screen you are
     standing on, because a launcher with a hole where the current app should
     be makes you doubt the rest of it. Deliberately redundant with the pills:
     the pills answer "take me there", the grid answers "what can this app
     do?", and those are different questions from different people.
  3. **A new avatar chip holds identity.** Email header, History, How to use,
     About, Sign out. The initial is back and ONLY here — #45 took it off the
     LAUNCHER because a disclosure drawn from the account renders as an X on
     any `x@` address and strangers read it as "remove". That reasoning is
     about a disclosure wearing a dismissal glyph; being a function of whose
     phone it is, is what an avatar is FOR. It is a solid amber disc rather
     than a hollow ring, so it reads as "you" beside two obvious controls, and
     it never swaps to an X (it takes a ring instead).

  No new menu physics. The geometry from #53/#54 is reused unchanged and is
  still load-bearing: two deliberate rows, `flex-wrap`, both menus anchored to
  the HEADER rather than to their own trigger, 44px floors. The row carries
  five pills and three icon buttons where it carried four and two, and it
  still cannot push anything off the glass.

  Verification — `tests/live-fire/menu-tap-browser-check.mjs`, rewritten for
  three tiers and re-run at 390/360/320px, founder and customer, real touch
  events, `mobile: true`: **ALL CHECKS PASSED**. It measures one touch to each
  of the five pills, two touches to any launcher tile and any account item,
  every control ≥44×44 at every width (smallest: the Call pill at 46.7×44,
  every launcher tile 123×79.5), `scrollWidth` never exceeding the layout
  width, and — new — that an OPEN launcher does not cover the pill row, which
  is the trap this header fell into the first time it was split in two.

  Three things the rig found that source-reading could not:
  - Both triggers relabel to "Close menu · Cerrar menú" while open, which is
    right for a screen reader and silently broke a selector that matched them
    by label. The rig picks them by position now.
  - A CSS grid sizes each ROW to its own tallest tile, so the tiles came out
    65.8px and 79.5px in the same grid. `auto-rows-fr` fixes it; two tile
    sizes is what stops a grid of icons reading as a grid.
  - `tutorEnabled()` has no founder bypass, unlike the other three gates — it
    is on for everyone or off for everyone. The rig now asserts that as
    all-or-nothing rather than assuming Tutor is founders-only.

  Fences: `tests/nav-completeness.test.ts` gained a whole tier layer — it
  slices the header into launcher / avatar / pills and asserts per screen
  which tier it landed in, that every daily verb is in BOTH (stated as its own
  case, since the previous fence said the opposite), that no screen is in the
  avatar menu and no account item is in either nav tier, and that the pill row
  contains no `role="menu"`, no `aria-haspopup` and no "▾". `nav-tap-targets`
  and `nav-menu-trigger` were updated in the same PR for the renames and the
  three-way split. `lib/guide.ts` was wrong the moment Together ▾ went away —
  `tests/guide-page.test.ts` caught it, which is that fence working — so the
  guide now names the launcher and no longer tells anyone to look for "the
  round button with your initial in it", which had already been false since
  #45.
  → **Lost and recovered.** #55 was live for about seven minutes: #56 merged
  on a stale base the same day and silently overwrote it (470 lines out of
  `TranslatorShell.tsx`), and nothing was rebuilt in its place. Recovered
  2026-10-02 from `feat/nav-ia` (46b3d85) on Tom's re-approval, with two
  changes #55 could not have known about: every nav label goes through
  `lib/chrome/copy.ts` in the phone owner's language (no more doubled
  `English · Español`, the rule #68 set for /call), and `/study` (#74) gets a
  launcher tile. (PR #77, merged 2026-10-04 on Tom's approval — verified by
  the full suite and the headless browser script; NOT yet tested on a phone.)

- **The header that ate touches, 2026-08-31** — PR #53. Tom, on the Droid:
  reaching Call through Together ▾ took two or three touches, reliably. The
  natural suspect was an event race — an outside-click handler closing the
  menu before the item's `onClick` landed — and it was not that. Both menus
  already closed on an outside `pointerdown` with a proper containment check,
  no `stopPropagation` anywhere, and a browser driving real touch events
  walked both of them open-then-select in exactly two touches whenever the
  controls were reachable. They were not reachable. The bug was a width:

  | viewport | nav content ends at | "More · Más" off-screen by | `elementFromPoint` at its centre |
  |---|---|---|---|
  | 390 px | 405.9 px | 15.9 px | nothing |
  | 360 px | 405.9 px | 45.9 px | nothing |
  | 320 px | 405.9 px | 85.9 px | nothing |

  This is the overflow measured on 8/30 and listed here as "the header slides
  sideways on every phone", and it turned out to be the whole field report.
  Two tap-eaters fall out of that one number:

  1. **The grid trigger was laid out past the right edge of the glass** — not
     clipped, off-screen. Only a sliver of it was ever touchable, so aiming at
     the middle of the button hit nothing at all.
  2. **`document.scrollWidth` (406) exceeded the viewport**, which makes the
     page horizontally pannable — the meta viewport sets `initial-scale=1`
     with no `maximum-scale`, so nothing pins it. On a pannable page a touch
     that drifts sideways is a **pan**, and the browser dispatches no click
     whatsoever. Measured on the Together pill: 12 px of drift still clicks,
     20 px scrolls the page 7 px and fires nothing, 40 px scrolls it 31 px.
     A thumb reaching across a phone drifts further than 20 px.

  So the row ate the first touch, slid out from under the second, and landed
  the third. It read as a race and was geometry — which is why every
  source-reading test passed while the screen was unusable.

  The fix is structural rather than a tuned width, because this row has
  already grown back once: the Together menu was created on 8/19 to fix this
  same overflow, and by 8/30 it measured 406 px again. The header is now two
  deliberate rows — wordmark plus Share and More on top, the screen pills
  below, right-aligned and `flex-wrap`. A wrapping row can put a pill on a
  second line; it cannot put one past the edge, and it cannot make the
  document wider than the viewport. Measured after: 375/345/305 px of content
  at 390/360/320, every control on-screen and hit-testable at its centre.

  Splitting the header into two rows introduced a *new* tap-eater on the way,
  and the rig caught it: a dropdown anchored to its own trigger drops onto
  whatever is beneath that trigger, and beneath the More button is now the
  pill row — so an open grid menu covered Live / Call / Together ▾, and a
  touch aimed at a pill landed on a menu item instead. Not a dead tap, a
  **wrong** one. Both menus are anchored to the header now, so where a menu
  opens no longer depends on where its trigger happened to wrap to.

  Also here: the two icon triggers went from 32×32 to 44×44 (they are the
  only controls with no label to aim at), every menu item to a 44 px minimum
  height, and **Call is a top-level pill for founders** — one touch instead of
  two, still behind the same `callVisibleTo()` the page gate and
  `POST /api/call/realtime` ask, and removed from the Together menu so there
  is exactly one Call entry. A stranger's header is unchanged apart from the
  layout.

  `tests/live-fire/menu-tap-browser-check.mjs` is the rig that measured all of
  it — real touch events, three phone widths, both menus, founder and
  customer — and is the thing to re-run when this header changes; it needs
  Chrome, so CI cannot. `tests/nav-tap-targets.test.ts` pins in CI what CI can
  read: the wrapping, the anchoring, the 44 px floors, the containment checks,
  and Call's single guarded entry.

  **Two residuals from it, closed the same day** — PR #54, and both of them
  are about a fence that only fenced what somebody remembered:

  1. **The pills were never 44 px.** #53 raised the two icon triggers and
     floored every menu item, and its description said "every control ...
     ≥44 px". The four screen pills stayed at `px-3 py-1.5` on a `text-xs`
     line, which lays out **48×30** — the row a thumb reaches for most, 14 px
     under the floor, on the phone the whole PR was about. It was invisible
     because the rig was passed `min: 0` for exactly those four and `44` for
     everything else, so it printed ALL CHECKS PASSED over them. They are
     48×44 now (`inline-flex min-h-[44px] items-center`), the header goes
     82 px → 96 px at 390 px, and the rig asks 44 of every control. Held
     against the old markup it now fails 12 checks, four per phone width.
  2. **The rig ran `mobile: false`.** Deliberately, and on a real
     observation — under `mobile: true` `window.innerWidth` came back 406 on
     a 390 px override, which looked like the emulator hiding the overflow
     being measured. Measured properly this time, against a page holding one
     deliberately 406 px-wide row:

     | | `innerWidth` | `documentElement.clientWidth` | `scrollWidth` |
     |---|---|---|---|
     | `mobile: false` | 390 | 390 | 406 |
     | `mobile: true` | **406** | 390 | 406 |

     Only `innerWidth` moves, and no check reads it — the pannability test
     compares `scrollWidth` against `clientWidth`, which is honest in both.
     Meanwhile `mobile: false` costs a classic scrollbar a phone does not
     have: the fixed header measured `clientWidth` **375** on a 390 px
     device, so every width the rig printed was quietly 15 px pessimistic.
     It runs `mobile: true` now, and the header note says why rather than
     leaving the next person to rediscover the innerWidth trap.

  The **Call-as-a-founder-pill** change from #53 is left exactly as it is.
  It is a product decision Tom asked for and approved — one touch to the
  screen he and Liz use daily — not a bug this pass is second-guessing.

- **The /call relay, and two silences around it, 2026-08-31** — PR #52.
  Tom and Liz, both founders, both seeing /call, the call initiating and
  never connecting. The field report named TURN as the suspect and TURN was
  the suspect — but reading the transport turned up **three** faults, and
  only the first is about NAT. The other two are why nobody could tell.
  1. **There was no relay.** `lib/call/session.ts` asked for one public
     Google STUN server. STUN only tells a phone its own public address; it
     cannot carry a packet. Two phones behind carrier-grade NAT have no
     direct path to find, so ICE ran out of candidate pairs and stopped.
     `POST /api/call/ice` now mints short-lived Cloudflare TURN credentials
     — **$0.05/GB with the first 1,000 GB free, against Twilio's $0.40/GB**,
     and no SDK, so `package.json` did not grow. Server-side only: the
     `NEXT_PUBLIC_TURN_*` path this replaces would have inlined a relay
     credential into the browser bundle for anyone to read.
  2. **A doomed connection retried forever, silently.** `restartIce()` does
     not throw when the restart is about to fail — it succeeds, ICE fails
     again, and the handler restarted it again. The `catch` holding the only
     error message was unreachable, so "reconnecting…" was terminal. One
     restart now, then an honest bilingual failure, plus a 15-second
     watchdog for the case that never even reaches `failed`.
  3. **Trickled candidates were thrown away.** `addIceCandidate` throws when
     there is no remote description yet, and that throw was swallowed as
     "stale candidate after a rollback". It usually wasn't stale — the
     answerer trickles while its answer is still in flight down the same
     Supabase channel, so any candidate that won the race was lost. On a
     hard network the lost one is the relay candidate, which is the one
     that would have connected the call. Queued now.
  → **Diagnostics stayed.** Gathering/connection states, candidate types,
  TURN credential errors, and the selected candidate pair — to the console
  under `[taos-call-ice]` and to a collapsed "Connection details" panel on
  the call screen. The status pill reads `connected · conectado · relay` or
  `· direct`, because "connected" without saying *how* is what made this a
  code-reading exercise instead of a screenshot.
  → **Proven without phones:** `tests/call-connection.test.ts` drives the
  real `startCall` and fails against each of the three pre-fix behaviours;
  `tests/live-fire/call-relay-check.mjs` connects two headless peers under
  `iceTransportPolicy: "relay"` (205 ms, relay/relay pair, zero host or srflx
  candidates), which is the both-cellular row of the matrix minus the
  cellular. Cost arithmetic in docs/realtime-cost-model.md.
  → **Two things this does NOT close.** Production has no
  `CLOUDFLARE_TURN_KEY_ID` yet, so the relay is dark until Tom creates the
  key — /call is exactly as good as it was until then, no worse. And the
  relay path has only been proven against a local TURN server, never against
  Cloudflare's. The same harness runs against the real thing once the key
  exists.
  → **Both closed 2026-08-31**, see "The relay tells you it works before you
  dial" above: the keys exist and mint, and the harness has now been run
  against real Cloudflare (207 ms, relay/relay).
- **/fast's mic came OFF, 2026-08-31** — PR #49. Tom's decision, after three
  rounds: the custom mic is removed from /fast and the platform keyboard's
  dictation button replaces it. The streaming stack is parked behind
  `NEXT_PUBLIC_ENABLE_FAST_MIC`, not deleted — the full forensic write-up, the
  revival case, and the two things to settle before it could ever ship past
  founders are in **Ideas**, above.

  → **What was actually wrong.** Not lumpy, not slow: **dead in the shape of a
  working mic** — button lit, timer counting, socket to Azure genuinely open,
  and never a word. The Speech SDK opens the microphone itself in the order
  `new AudioContext({sampleRate: 16000})` → `resume()` → `getUserMedia`, from
  inside `startContinuousRecognitionAsync`, which the hook only reached after
  an `await` for a token. WebKit only starts an AudioContext built inside a
  user gesture and **does not throw** when it refuses: the promise resolves,
  the context stays stopped, and Azure — hearing digital silence on a
  continuous session — answers with no partial, no final and no cancellation.
  Nothing rejected, so nothing fell back.

  → **Two rounds of real fixes did not close it.** The hook took ownership of
  the microphone (`lib/fast/micCapture.ts`: context built, resumed and handed
  `getUserMedia` synchronously in the press handler, PCM pushed to the
  recogniser through `AudioConfig.fromStreamInput`, sample rate deliberately
  not forced to 16 kHz because iOS runs its capture session at the hardware
  rate). The fallback went from one signal to four: a 3 s connect timeout, a
  1.5 s zero-PCM watchdog, a 4 s voiced-audio-with-no-hypothesis watchdog that
  *salvages* rather than restarting, and a 12 s backstop for the middle ground.
  Round 3 found that "always adopt the granted stream" was wrong for exactly
  one verdict — a `dead-graph` means the TRACK is the accused, and handing it
  to MediaRecorder records the same zeroes. All of that is real work and all of
  it is still in the repo. Tom's iPhone was still dead.

  → **So the decision was not another fix.** Every phone TAOS ships to already
  carries a mic on its keyboard; it lands its words in the same box; it is the
  control people already know; and it works on the one platform ours did not.
  /fast is a typing screen — that was always the design — so it is a typing
  screen with an honest line under the box saying where the mic is:
  *"💡 Your keyboard's mic works here · El micrófono de tu teclado funciona
  aquí"*.

  → **The one thing lost, stated rather than hidden.** iOS keyboard dictation
  transcribes in the KEYBOARD's language, not in whatever is being spoken.
  Our mic auto-detected between the two pills, which is the best thing it did.
  Dictating the other side of a pair on an iPhone now means switching keyboards
  first (globe key). Documented in `components/FastShell.tsx` beside the tip,
  and accepted — the actual /fast loop is somebody typing in one language and
  looking words up in it, and they never meet this.

  → **Parked means parked, including the money doors.** `/api/fast/listen`,
  `/api/fast/speech-token` and `/api/fast/speech-settle` now 404 everyone —
  founders included — until the flag is set. The first buys a Whisper
  transcription; the second hands out ten minutes of Azure recognition
  authority in a JWT Microsoft gives no way to revoke. A paid endpoint left
  open with no UI calling it is not a parked feature, it is an unwatched one.
  `tests/fast-mic-parked.test.ts` pins the whole shape: flag off by default,
  no mic UI on the screen, no streaming import in the shell, the dock reached
  only through a guarded `dynamic()` so its chunk is never fetched, all three
  routes shut, and every parked file still on disk.

- **/fast grew a Clear button, 2026-08-31** — PR #49. Tom's field ask, and he
  asked for it kept when the mic came off in the same PR. A quiet button beside
  the quickie box that puts it back to the state the screen opens in: /fast is
  used standing up, a word at a time, and the real loop is "look this up, now
  look the next thing up" — with the last answer still on the box, emptying it
  by hand on a phone was a long-press menu and two more taps.
  → **It stayed the quiet one.** It shipped as ghost styling at half the mic's
  size, in a column under it; with the mic gone it kept the size and the side
  rather than growing into the vacancy. Clear acts on the FIELD, so it sits
  beside the field and not under the answer. The slot is *reserved* rather than
  faded: the button comes and goes, the box it lives in does not, so appearing
  costs no reflow. A fade would have hidden that jump instead of removing it.
  → **It shows only when there is something to clear** — untrimmed, so a box
  holding three spaces still offers it. The predicate takes two arguments and
  still does: the second one carried the streaming mic's tentative tail, which
  is drawn on the box but held *outside* `input` on purpose so it cannot start
  a translation, and to the thumb was still "what is on the screen right now".
  With the mic parked it is always empty, and the rule is unchanged
  (`lib/fast/clear.ts`).
  → **And #51 quietly started charging for it, which this PR undoes.** Moving
  billing server-side keyed it on a burst of previews, and two bursts of the
  same words are two rows — so clear-and-retype began costing money it never
  used to. The visit-long memory is back as a durable repeat window in
  `public.fast_begin` (`FAST_REPEAT_MS`, six hours), and it is now pinned
  against the real route rather than against a copy of the rule.
  → **It resets the machine, not the wallet.** The tap clears the input, the
  translation, the direction caption's detected/target pair, the engine line
  and any error; it orphans the in-flight request so a late reply cannot paint
  into a box somebody just emptied; and it still cancels the parked mic, one
  setState that costs nothing while nothing is listening, because a tail
  arriving would be text on its way into that same box. What it does **not**
  touch is the billed set — the memory of which words have already
  counted against the monthly allowance. Clear is a screen gesture, not a
  purchase, and forgetting that set would have made clear-and-retype a second
  charge for the same phrase, landing on exactly the person who cleared because
  they wanted the answer they had just read. It is the one thing here that is
  invisible when it breaks, so it is pinned as a negative assertion
  (`tests/fast-clear.test.ts`).
  → It leaves the **pinned direction** alone for the same class of reason:
  pinning is a decision about the conversation, not about the phrase that was
  just cleared. Somebody who pinned ES→EN to read a menu is about to read the
  next line of the same menu.
  → **Walked in a real browser** on 2026-08-31
  (`tests/live-fire/fast-clear-browser-check.mjs`), because three of the four
  claims are about pixels or about time and no source-reading test can reach
  them. The mic measured at the same 363px from the top of the viewport empty,
  typed-into and cleared — the no-layout-shift claim, as a number. Focus came
  back to the box after a *real* mouse press on the button (a synthetic
  `.click()` never focuses the button, so it would have faked a pass). And the
  meter, counted as inserts that actually left the page: one settled quickie →
  1 row, the clear → still 1, retyping the same words → still 1, clear then a
  new phrase → 2. Then the flow Tom described end to end: type, clear, speak.
  → **Re-walked after the mic came off**, because the layout-shift number was
  measured against the mic and the mic is gone. It had to change ANCHOR, not
  just value: the Clear slot used to take its width from the 56px mic under it,
  so with the mic removed an empty `h-8` wrapper collapses to zero width and
  hands it back to the textarea — the box would have resized under the caret on
  the first keystroke, which is the exact jump the reserved slot exists to
  prevent. The rig watches the **textarea's own geometry** now, and the fix is
  `h-8 w-8`: box 408px wide at x=159 empty, typed and cleared, unchanged.
  Also on the real bundle, in the same run: no dictate button on the page, the
  keyboard-mic tip present in both languages, `/api/fast/listen` never called
  (0), and still 0 billing rows written from the browser across all four
  states. PASS, 2026-08-31.

- **/fast metering moved to the server, 2026-08-31** — PR #51. Found
  reviewing #46-#49 rather than in the field, and it was the revenue hole:
  `POST /api/fast` gated who could call it and how fast, then translated
  **without ever asking what the month's allowance had left**. The bill was a
  `saveTranslation(...).catch(() => {})` in `FastShell`, fired 1500ms after
  the typing stopped. Everything about that is fail-open — a curl with a valid
  session never ran it, a tab closed a fraction early never ran it, and a
  failed write was swallowed by design. The allowance did not move.
  → **The premise under it was the wrong one.** #46 argued the route "sees
  each preview individually and has no way to know which one was the last".
  True of any one request, false of the stream: the client's settle measures a
  PAUSE IN TYPING, and the gap between two requests from one account is that
  same pause on a clock nobody can edit. So the unit is a **burst** — a run of
  previews in one direction with no gap longer than 1500ms — and it is decided
  in `lib/fast/meter.ts`, not in a browser.
  → **Check, then serve.** The allowance is taken BEFORE `fastTranslate` is
  called, the same shape `lib/tutor/meter.ts` reserves minutes in: the
  reservation IS the `taos_lite_translations` row, so /fast still spends from
  the one meter the whole app shares. `fast_record` fills it in when the
  engine answers; `fast_abandon` deletes it when the engine falls over, so
  nobody pays for a translation that never arrived. Over quota is a **402**
  that never reaches a provider.
  → **The rate limit is durable now.** `public.fast_rate` is a fixed-window
  counter in Postgres, shared by every instance and surviving a cold start.
  The in-process one stays in front of it because it is free and runs before
  the body is read — it is the fast path, not the ceiling.
  → Verified twice, because a JS test of a mock is not a test of plpgsql: 22
  route tests against a simulated Postgres, **and** the eleven real functions
  driven against the live database with a fixture account (continuation,
  pause, direction flip, refund, over-quota, both rate windows), then cleaned
  up to the row.
  → **The screen is unchanged**, and so is what a founder is charged: both
  founders are subscribers, so nothing is capped today. This closes the hole
  *before* `NEXT_PUBLIC_ENABLE_FAST=1` opens the door, which is the only
  moment it was ever going to be cheap to close.

- **/fast grew a mic, 2026-08-30** — PR #49. The keyboard is still the way in;
  the mic is the sausage-finger lane onto the same box. Hold it or tap it, and
  the words land **in the input** as editable text rather than on screen as an
  answer — which is the whole difference between this and the home screen.
  There, speaking *is* the turn and a mis-heard word is a mis-heard turn. Here
  it is a draft, and fixing it costs a keystroke.
  → **No third clock.** The transcript is written into the input exactly as if
  it had been typed, and the screen's own debounce takes it from there. What it
  then COSTS is the server's answer, not this component's (#51) — so a spoken
  quickie and a typed one are the same burst of previews and bill the same one
  row, and fixing a mis-heard word bills a second, which is honest: it is a
  different phrase, and the one the person actually meant.
  → **The mic spends against the same meter as the keyboard.** `POST
  /api/fast/listen` shares `/api/fast`'s founder gate *and* its
  `checkFastRate` buckets, so 60/min is 60 of anything rather than 60 of each.
  A mic with its own counter would have been a second way to spend on /fast
  that the /fast ceiling could not see — and it is the pricier of the two
  calls.
  → **The STREAMING mic got its own ledger, after review found it had none.**
  The live path opens a websocket from the phone straight to Azure, so no
  server sees the audio; the first cut minted the ten-minute credential for
  that **on mount** (a page view bought nine minutes of recognition authority)
  and counted the audio nowhere, with the 30-second cap living in a browser
  `setTimeout`. Now the token is minted on the first PRESS, reserves one
  utterance against a rolling hourly budget, settles for what was actually
  streamed, and is reaped at its full reservation if it never settles.
  `lib/fast/speechMeter.ts` also writes down what that does **not** close:
  Azure's token TTL is ten minutes and is not configurable, so a lifted JWT is
  still worth ten minutes to whoever lifts it. Bounded and audited now; not
  sealed.
  → **It transcribes and stops.** Reaching for `/api/translate` instead would
  have bought a `gpt-4.1` paraphrase per dictation, in the house register
  /fast deliberately does not use, only to throw it away. Instead that route's
  transcriber was lifted out unchanged into `lib/translate/transcribe.ts` and
  both now call it — which is how the mic inherited the 7/27 no-guess fence
  and the Cantonese hint rather than shipping a fourth copy of the fetch
  without them.
  → Walked against REAL Azure on 2026-08-30 (the key is write-only, so the
  token came from a temporary secret-guarded probe route deployed with
  `vercel deploy --env`, removed afterwards along with its deployments). Auto,
  4.15 s of English: first words on screen at 2374 ms — 1777 ms *before* the
  speech ended — then the full sentence as `[en-US]`. The same unchanged pair
  given 6.25 s of Spanish, with nobody telling it which: first words at
  2478 ms, `¿Dónde está la farmacia?` finalized at 2603 ms as `[es-MX]`, and
  the next clause already guessing again. Pinned to English: 803 ms. The
  fallback was walked separately with no Azure key present — the token route
  404s, the mic drops to batch without a word, and the batch flow passes
  unchanged.
  → Walked in a real browser with a real `MediaRecorder` and a fake microphone
  (`tests/live-fire/fast-dictation-browser-check.mjs`): held 1.5 s → 1 upload →
  transcript in the box → 1 billed row → every audio track ended afterwards;
  then a tap latches and the next tap stops it. The Chrome flag is
  `--use-fake-device-for-media-stream`, and getting it wrong opens the real
  microphone and looks exactly like a broken button.
  → **And then it learned to stream, in the same PR.** Tom, same day: the batch
  mic *feels dead while talking* — you talk to a button that does nothing, for
  as long as you talk, and then everything happens at once. Right feature,
  wrong screen for a progress bar. So the mic now opens a websocket from the
  phone to **Azure Speech** and renders the words as they arrive. The batch
  path stays in the build as a silent fallback and is still the only mic for
  the 24 catalog languages Azure cannot hear.
  → **Audio does not go through Vercel**, because a function hop per 100 ms of
  speech would spend exactly the latency this exists to save. That needs a
  credential in the browser, so `AZURE_SPEECH_KEY` never is one: `POST
  /api/fast/speech-token` mints a ten-minute JWT that can only recognise
  speech. Same resource the tutor's Crawl scoring already uses — and pointedly
  *not* the Translator resource the literal engine still wants, which remains
  uncreated.
  → **Partials are drawn; only finals are text.** The one rule that makes this
  affordable, and the only one that is invisible when it breaks — nothing
  looks wrong, it just costs more. A hypothesis renders as a dimmed tail and
  is held outside the input, so it never starts the 300 ms debounce; wiring it
  in would have fired dozens of per-character billed translations per spoken
  phrase to render text that was about to be replaced anyway. The settle clock
  never moved: one settled quickie still bills one row, however many segments
  it arrived in.
  → **The candidate list is two, and a stopwatch chose it.** Azure allows 4
  languages for at-start identification and 10 for continuous, so the obvious
  design was to fill the list with the pair plus recents. Measured on one
  4.15 s clip, time to the first word appearing: 1 language 0.80 s, 2
  continuous 2.42 s, 2 at-start 3.83 s, 4 at-start 3.81 s, 4 continuous
  4.49 s — **and all five transcribed it identically.** The extra candidates
  bought nothing and cost up to two seconds of the only thing this feature
  sells. A quickie is often shorter than four seconds, so the fat list would
  have shown the words *after* you stopped talking. Hence: never more than the
  two pills, and continuous rather than at-start.
  → **Pinning the direction is the fast path** — one language, no
  identification step, first words at 0.8 s instead of 2.4 s. It also rescues
  pairs Auto has to refuse: pinning needs only the one language to be
  hearable, so English-with-Latin still streams if you pin to English. In Auto
  both pills are required, because a recogniser that hears one side would
  silently mangle every sentence said in the other.
  → **The fallback says nothing, and is re-decided every press.** A mic that
  explains why it is in its slower mode interrupts somebody mid-errand to
  discuss infrastructure; a mic that fell back once and stayed there for the
  rest of the trip would be a worse bug than the one this fixed, and an
  invisible one.

- **/fast — the Google-quickie box, 2026-08-30** — PR #46. Tom's ask: a
  single input where the translation "renders as you type", plain and
  word-for-word — the thing everybody already knows how to do. It is the ONLY
  literal surface in TAOS, deliberately: every other screen asks for the
  translation "a fluent friend would say", and this one asks for the plain
  word you would look up. That contrast IS the feature, and it is also why it
  ships **founders-only** (`fastVisibleTo`, `NEXT_PUBLIC_ENABLE_FAST=1` to
  promote — one env var, no code change): two translation screens that
  disagree on purpose should meet a wave of strangers only after we have
  watched founders read them side by side.
  → **The engine was measured, not assumed** (`docs/fast-engine.md`, rigs in
  `tests/live-fire/fast-engine.measure.ts`). Two findings worth keeping:
  **(1)** the first literal prompt made the models *worse*, not more faithful —
  told to keep source word order at any cost, `gpt-4.1-nano` returned Polish
  with an English "the" standing in it (`jak ja dostanę się do the`), a
  doubled word (`ile to to kosztuje`) and the wrong gender (`dwa kawy`).
  Adding a grammar floor to the rule cleared every one. Same lesson as the
  7/27 dropout fence: a prompt fence that only pushes one way pushes past the
  thing it was protecting. **(2)** an LLM is roughly **10–20× CHEAPER** per
  quickie than Azure Translator ($0.000027 vs ~$0.00026), which is backwards
  from the assumption — Azure is bought for its *register* and its latency,
  not its price. Azure is primary; the OpenAI model is a real fallback for the
  ten catalog languages Azure cannot translate at all and for right now,
  because **the Translator resource does not exist yet**. Its code default is
  now `gpt-5.6-luna`; `AZURE_SPEECH_KEY`
  is a different resource kind and does not open that API. Setup steps for
  Tom are in `docs/fast-engine.md`; until then /fast works and says on screen
  which engine answered.
  → **Metering: two clocks, on purpose.** 300ms debounce decides when to CALL;
  1500ms of stillness decides when it COUNTS against the free monthly
  allowance — because everything rendered between keystrokes is a preview of a
  sentence still being written, and billing previews would spend a free month
  on one paragraph. It writes the same `taos_lite_translations` row the home
  screen writes, so /fast meters into the normal allowance instead of growing
  a private counter. Measured on the real component in a real browser: 21
  characters typed → **2 provider calls, 1 billed row**. Server ceiling of
  60/min per account on top, because a debounce is a courtesy the browser
  extends; a driver ignoring it entirely got 60 served and then 429s.
  → **Both halves of that paragraph were wrong, and #51 fixes them** (8/31).
  The 1500ms clock ran in the BROWSER and wrote the billing row itself, so a
  caller who declined to run it — a curl with a valid session, a tab closed at
  1400ms — was never billed at all; and the 60/min ceiling was a counter in
  module scope, which on Fluid Compute means 60 times however many instances
  are warm. Kept here as written rather than edited, because the reasoning is
  the interesting part and it was confidently wrong.
  → Verified against the real API through the shipped route: EN→ES p50 702ms,
  EN→PL p50 627ms, auto-detect correct in both directions, non-founder 404
  without the provider ever being called.

- **The X that meant "more", 2026-08-30** — PR #TBD. Liz, taking the app to
  strangers ahead of the launch wave: the round button in the header that
  opens Tutor / Video / Photo / History / the guide / About reads as
  **delete-or-close**, and people will not tap it. It was not a stray icon —
  the trigger drew the first letter of the signed-in email, and on the account
  Liz was demoing from (`xdrabbit@`) that letter is **X**. So the control that
  OPENS the menu was wearing the universal symbol for dismissing things, and
  which glyph a stranger met depended on whose phone it was: an `x` email drew
  an X, an email starting with a digit drew a number, an email with no
  alphanumeric at all drew a person icon.
  The closed state is the nine-dot apps grid now — the affordance every phone
  already teaches — and the OPEN state is an X, which finally means what it
  looks like. Labelled `More · Más` closed and `Close menu · Cerrar menú`
  open, on both `aria-label` and `title`. Both glyphs sit in one 16px box and
  cross-fade, so the header cannot reflow mid-tap (measured: the button and
  both glyphs hold the same rect across closed → open → closed).
  The email did not just disappear: it was only ever the trigger's `title`,
  which needs a mouse and so had never rendered on a phone at all. It is a
  line at the top of the menu now, above the Sign out it belongs to.
  Fenced by `tests/nav-menu-trigger.test.ts`, and walked in headless Chrome at
  390 / 360 / 320 px against the shipped component.
  → **Found while measuring, not fixed here:** the signed-in header
  **overflows every phone width** — content runs to 406 px against a 390, 360
  or 320 px viewport, so the whole page slides sideways. Identical on `main`
  before this change (406 / 406 / 407), so it is pre-existing and not from the
  icon swap. This is the exact failure the "Together ▾" collapse was built to
  cure in the first place; `Live` + `Together ▾` + `Translate` + two icons has
  grown back past the fence. Needs a layout decision, not a one-liner — see
  **Up next**.

- **The Finish button, 2026-08-28** — PR #TBD. Tom's field report: Module 1,
  all three phases ticked, "You covered the whole topic · Cubriste todo el
  tema" on screen, and **"Finish this module →" did nothing**. Not a missing
  handler — Run marks itself done on its last beat (`onComplete`), so by the
  time the button appeared the only thing it did was re-write a timestamp that
  was already there: no state change, no render, no way off the screen.
  Finishing is its own act now (`finishModule` stamps `completedAt`), it takes
  the learner back to the picker, and the picker checks the module off, dims
  it, names what is next, and says so once in both languages. Re-entry is
  untouched: a finished module opens at Crawl, because review is a feature.
  Verified as a real render — the arc walked in headless Chrome against the
  shipped component, not a fixture of it.

- **Merge train, 2026-08-28** — PR #41 (tutor phase 2 metering) and PR #42
  (realtime cost caps) shipped back to back in that order; #42 was rebased onto
  the post-#41 `main` because both edited this file. The caps take effect on
  the next mint.
  → **Correction, same day:** the sentence that stood here said tutor stays
  dark. It does not. Verifying the merge against production turned up
  `NEXT_PUBLIC_ENABLE_TUTOR=1` scoped to **Production and Preview**, added
  2026-08-26 alongside phase 1 — so `/tutor` has been serving 200 and the
  storefront has been selling packs unlabelled since then, and the phase-1
  note's "flag off in Production, Preview is unscoped" read one half of the
  mistake and missed the other. Nobody appears to have walked in: the last
  `tutor_sessions` row is 2026-07-27 and both users on the table are founders.
  Phase 2 landing is what put a meter under it. The flip checklist below is
  still Tom's to walk — steps 1 and 2 are, accidentally, already done, so what
  is left is deciding whether to take tutor back down until step 3 is walked,
  or to walk step 3 now on a feature that is already public.

- **Cost caps on the public realtime screens, and a toggle that obeys** —
  2026-08-28, PR #42. The exposure flagged while costing /call turned out to
  be worse on the two screens customers can actually reach. Measured against
  live `gpt-realtime` sessions: **/live billed 460% of the audio actually
  spoken** (per-turn re-read climbing 51→180→267→326→398→447 and still going)
  and **/tabletop 400%** (39→…→255). Capped at 150 and 100 respectively, both
  go flat: /live 110%, /tabletop 115%. Per minute, **/live $0.074 → $0.049**
  and **/tabletop $0.032 → $0.022**, with no quality change — and the caps are
  floors, not guesses: at 100 /live repeats a summary verbatim, at 75
  /tabletop invents a sentence nobody said. Both numbers, both cliffs and a
  three-surface $/min table are in `docs/realtime-cost-model.md`.
  Also: `/live` and `/tabletop` now expire their minted secrets after 120s
  like /call does, `/tabletop` gained the hard session ceiling it never had,
  and `/live` **warns before it stops** instead of going quiet mid-dinner and
  explaining afterwards.
  The measurement rig is committed this time (`tests/live-fire/`,
  `npx vitest run --config vitest.measure.config.ts`) and it drives the same
  session builders the mint routes use, so the numbers describe what ships.
  It earned its keep immediately: its first tabletop run reported a quality
  cliff at 100 that was the harness failing to re-point the session per turn
  the way the real client does, not the cap.
  And Tom's /call field report — the output settings "appeared not to work or
  lagged" — was two separate bugs. (1) The translated-voice toggle only
  changed what the NEXT sentence did, so a tap during a six-second translation
  did nothing visible; it now stops the sentence in the air, and a muted call
  no longer pays ElevenLabs for a voice nobody can hear. (2) The three-step
  "their real voice" ducking was a **no-op on iPhone** —
  `HTMLMediaElement.volume` is read-only on WebKit — so it now runs through a
  WebAudio gain node, and only switches to it once the graph has been observed
  working. The two controls also say whose voice each one is now.

- **Tutor phase 2 — the cash register** (PR #41, 2026-08-28) — the last gate
  before /tutor can go public. Minutes are metered SERVER-side and RESERVED at
  mint: `POST /api/tutor/realtime` asks `lib/tutor/meter.ts` for a grant before
  it spends a cent, and the grant is held in full until the session settles, so
  two tabs cannot spend the same fifteen minutes and closing a tab is not how
  you get free ones (`tutor_reap_open_sessions` collects an end that never
  arrived, at the full grant). The duration billed is the SERVER's clock capped
  at the grant; the number the browser reports is recorded beside it as
  `client_seconds` and never billed — which is the open question phase 1 wrote
  into `lib/tutor/meter.ts` and left for phase 2, answered by moving the whole
  `tutor_sessions` lifecycle server-side and dropping the table's insert and
  update RLS policies.
  → **Plan first, then pack.** Plan minutes (15 / 45 / 200, the numbers on the
  pricing page, now pinned by a test that reads Paywall.tsx) reset on the
  calendar month in UTC; pack minutes are a PURCHASE and roll over forever on
  `profiles.pack_seconds`. That is a change: packs used to credit
  `bonus_seconds` scoped to `bonus_period`, so a $9.99 pack bought on the 30th
  was mostly a donation. The webhook is replay-safe now too —
  `stripe_pack_credits` makes the checkout session id an idempotency key, and
  the PR #29 "re-read from Stripe" rule applies, so an event snapshot saying
  `paid` for a session Stripe currently calls `unpaid` credits nothing.
  → **Warm, not abrupt.** A session that will run out warns at T-2 minutes and
  then ends at a TURN BOUNDARY, never mid-sentence — with a hard stop 30s later
  so a stalled turn cannot hold a microphone open. A refusal is a bilingual
  card that shows where the learner stands before it offers anything, and
  offers a subscriber PACKS rather than the subscription they already bought.
  The header chip shows what is left, in both languages, on every tutor screen.
  → **Founders bypass entirely** (`isFounder`, so it is the email and not the
  plan): unlimited grant, session row still written with `metered = false` so
  the minutes stay visible to a cost query, ledger untouched. Tom and Liz keep
  testing free without making the cost reports lie.
  → **Crawl is metered too**, in the duration of the audio Azure assessed —
  server-measured off the WAV, a few seconds an attempt, so fifty drills cost a
  free learner under three minutes of fifteen. Without it, the one tutor phase
  a free account could grind forever was the one that calls a paid API on every
  tap.
  → `tutor_mastery` dropped (audit finding 4). Progress stays in localStorage
  and stays on the backlog.
  → Verification: `docs/tutor-metering-verification.md`. The plpgsql that
  actually moves money was walked against the real database — accrual, replay,
  the plan/pack boundary, founder exclusion, the reaper — and every synthetic
  row cleaned up after. 786 tests green.
  → **The flip checklist** (Tom's ceremony, not a merge):
    1. `vercel env add NEXT_PUBLIC_ENABLE_TUTOR production` → `1`.
    2. Redeploy Production. The badges vanish on their own — `tutorComingSoon()`
       is just `!tutorEnabled()`, so the paywall's ✓s, the pack buy buttons and
       the nav link all come back with no copy edit.
    3. Walk one real session as a founder on the deployment, then one on a
       non-founder account: confirm the chip drops by about what was spoken and
       that `tutor_usage.partner_seconds` agrees. This is the one thing the
       verification could not do from a laptop — `SUPABASE_SERVICE_ROLE_KEY` is
       sensitive, so `vercel env pull` cannot fetch it.
    4. Delete `NEXT_PUBLIC_ENABLE_TUTOR` from **Preview**, or re-add it with
       `--git-branch`: it is currently unscoped, so every branch preview shows
       tutor.
    5. One live pack purchase, per the `stripe-live-fire` runbook, then refund.
  → **Known gap, deliberate:** a Stripe REFUND does not claw pack minutes back.
  `charge.refunded` is not handled, so a refunded pack leaves its seconds on
  the balance and has to be zeroed by hand. Worth wiring before packs are sold
  at any volume; not worth blocking the flip on, since the refund is a human
  action in the dashboard today anyway. (added 2026-08-28)

- **Walk and Run cannot circle one phrase — the client owns the script
  position** (PR #40, 2026-08-27) — Tom's field test, screenshot-verified: the
  Walk agent took "Buenos días" correctly five times, said "Ahora es perfecto.
  Gracias." and then asked for it again after a "mhm". The second line of the
  scene never arrived. The cause is structural — a realtime model holds no
  script state and re-derives where the scene is on every turn — so the fix is
  not a better prompt: **`lib/tutor/beats.ts` holds the position in the client**
  (an ordered beat list derived from the lesson's roleplay for Walk, topic
  checkpoints from the module's core moves for Run) and pushes it back into the
  live session with `session.update` whenever it moves. A beat ends two ways
  and no third: the learner produces the line (fuzzy match, accents and extra
  words forgiven) or **three attempts and the scene moves on anyway** —
  `BEAT_MAX_ATTEMPTS` is `CRAWL_MAX_ATTEMPTS` by import, so Liz's mercy law is
  one number in one place. Acknowledgments ("mhm", "ok", "sí") are explicitly
  "carry on": no attempt, no advance, no restart — and the current line is
  tested first, so a module that teaches "yes" still takes "Sí" as the line.
  If the model re-drills anyway it is corrected, and after two corrections on a
  beat the learner is already working the client advances without it. Two
  things the verification run found that the plan did not: the prompt was
  arguing with itself ("have them repeat it once" is the loop's own
  instruction — Walk and Run now correct inside the tutor's own reply, Partner
  keeps the kindlier version), and a line the mercy cap SKIPPED has to be
  closed too, worded so the model is not told the learner said it. Scene ends
  → the phase ticks itself and the "go to Run" button pulses. Live transcripts:
  `docs/tutor-walk-progression-verification.md`. Still owed: nobody has spoken
  to it with a mouth (every learner turn in the run was text), and no live Run
  session was minted. Tutor stays flag-off in Production.

- **/call comes back — founders only, catalog-wired, and half the price**
  (PR #39, 2026-08-27) — /call had been dark to everyone since 8/18. Two
  objections put it there and both are answered.

  **The catalog.** It was the last screen still holding `type TargetLang =
  "en" | "es"` with a two-name lookup table beside it, so a trip on [en, it]
  got its call interpreted into Spanish — confidently, with no error anywhere.
  CallShell reads `useLanguagePair()` now like every other screen. But a call
  is the one screen where the two ends hold SEPARATE pairs on separate phones,
  which is what ENHANCEMENTS.md meant by "the handshake is the actual work,
  not the picker": each phone announces its owner's language on the call's own
  signaling channel, the other echoes back once, and each interpreter listens
  for THEIR language and speaks MINE. `tests/screen-language-wiring.test.ts`
  lists /call now, so it keeps passing the same rules as everyone else.

  **The money.** The guards asked for on 8/03 are in, and the per-minute cost
  is measured rather than estimated — `docs/realtime-cost-model.md` has the runs.
  Two findings changed the design:
  - The obvious saving wasn't there. Server VAD already filters silence out of
    the bill (34.1 s streamed, 22.7 s billed), so there is no client-side
    speech gate — it would only have bought a way to clip the start of a
    sentence.
  - The real cost was invisible: **every response re-reads the whole
    conversation as audio at $32/Mtok**. Uncapped, a session billed 209% of
    the audio actually spoken and was still climbing turn over turn. Capped
    with `truncation.token_limits.post_instructions: 100`, it bills 66% and
    holds flat, with translations no worse (both settings turned the same
    Spanish into the same Italian).

  Plus: the model no longer speaks by default. It writes text and `/api/tts`
  reads it in the app's own voices — Liz's clone saying her own sentence in
  English — which is 3× cheaper than model-generated audio AND the better
  voice. Also a 2-minute idle hangup with a warning, a 60-minute cap in place
  of four hours, a 120-second TTL on the minted secret, and near-field noise
  reduction so a passing bus is not a billed turn.

  **~$0.123/min → ~$0.058/min** for a two-phone call, and the number is on
  screen while it spends, plus one `[taos-call-cost]` line per call in the
  Vercel log.

  **Who can reach it.** Founders only, via `callVisibleTo()` — the gate /video
  sits behind. `NEXT_PUBLIC_ENABLE_CALL` stays off and changed meaning: it is
  "has /call shipped to customers" now, not "does /call exist". Non-founders
  get no nav entry, a bounce home from `/call?room=XYZ` (a card would be an
  advert for something they can't have), and a 404 from both call routes —
  proved against the real handlers, asserting that OpenAI is never reached.

  Two things found on the way: the mint route was never sending an
  Authorization header, so it would have 401'd Tom the moment the gate went
  from "nobody" to "founders"; and two taps on Join — nothing disables that
  button — started two sessions on one room and killed the call with a
  Supabase presence error. Both fixed, the second verified by driving two
  browser tabs through it.

  **Not verified:** two real phones on two real networks. Carrier NAT, whether
  TURN is needed, and whether the ~1s the cloned voice costs is worth paying
  are all trip questions. The "⚡ Fastest" toggle answers the last one without
  a deploy.

- **Crawl moves on at "close enough" — Liz's field report, and the score that
  was never there** (PR #38, 2026-08-27) — Liz was the first person outside
  this repo to walk the curriculum and she hit a wall: Crawl's Say-It step held
  her on one phrase, asking for a pronunciation she was not going to produce
  that day. There are now two ways out of a phrase and no third — **pass at 60**
  (`CRAWL_PASS_SCORE`, `lib/tutor/crawl.ts`; 70 at Intermediate, 80 at Advanced,
  because a learner who chose Advanced asked to be pushed), or **three attempts
  and Crawl lets go anyway**, warmly — "Close enough — we'll circle back ·
  Suficiente por ahora — volveremos" — marking the phrase for review in
  localStorage for phase 2 to surface. The attempt cap applies at every level,
  so Advanced means "three tries at 80" and never "stuck at 80". The score is
  still on screen but small, beside the bar it is measured against ("32% · 60 to
  pass"), with three dots that make the cap visible before it arrives.
  → **The verification found a bug older than the fix: Crawl never showed a
  score at all.** Not once, in any language, since phase 1. The assess route
  read `NBest[0].PronunciationAssessment.PronScore` — the Speech SDK's shape —
  and the REST endpoint the app actually calls returns the scores FLAT on the
  NBest entry. `pa.PronScore` was `undefined` on every request, `?? null` made
  it null, the screen rendered "—", and the coaching model was handed
  `pron ?? 0` and wrote warm specific feedback about a score of zero, which is
  why it still looked alive. Nothing threw and nothing logged. Fixed in
  `lib/tutor/assessment.ts`, which reads both shapes and is pinned by a REAL
  captured Azure response. **Reaching Azure is not the same as a number
  arriving** — phase 1 verified the former and recorded it as the latter.
  → Verified against real Azure (westus2, es-MX) through a temporary
  secret-guarded probe deployed to a preview, because the key is SENSITIVE in
  Vercel and cannot be pulled to a laptop; the probe is deleted from the branch.
  An audibly-foreign but recognizable attempt scores **76–92** and passes;
  only a missing word or real hesitation falls under 60 (**32–38**). Then the
  real screen was walked in headless Chrome replaying those exact payloads:
  three failures → the bilingual cap framing renders and the review mark
  lands → auto-advance → the next phrase passes at 76%. The last phrase never
  auto-advances into Walk, because Walk opens a realtime session and nothing
  should spend money on a timer. Full run, numbers and the two remaining gaps
  (a human mouth; a phone against the fixed route):
  `docs/tutor-crawl-gating-verification.md`.

- **Data hygiene: delete means delete** (PR #37, 2026-08-26) — the three
  gaps `docs/data-map.md` found between what TAOS promises and what the
  database does, closed, plus the world-writable table it found on the way.
  **The two backup tables are dropped** —
  `taos_lite_translations_bak_20260706` (2,081 rows, June–July, with ZERO
  overlap with the live table) and `..._bak_20260825` (1,718 rows) held
  everyone's utterances in full, outside every delete path, with no FK to
  `auth.users` and no policies, so a user who cleared their history was
  wrong about what still existed. Straight drop, Tom's call, no export.
  **`taos_leads` is server-only** — its policy was INSERT for `{anon}` with
  `WITH CHECK (true)`, and the key that satisfies "anon" is in every browser
  bundle: a real POST with `Prefer: return=minimal` answered 201 Created
  before this landed. Policy gone; `POST /api/leads` is the replacement
  (origin check, rate limit, shape validation). **Either partner can burn a
  chat** — a 1:1 thread belongs to both, so either member deletes ALL of it
  (both senders' messages and the voice audio), with a bilingual confirm that
  says "for BOTH of you" out loud. Deleting an account now takes its threads
  with it, which ends the asymmetry where one person's deletion left the
  other holding half a conversation they could not remove. So delete means
  delete for chat now, as it already did for translate history (that path was
  re-verified against the live schema this pass — per-row and clear-all both
  work and neither reaches anyone else's rows; unchanged).
  → **The one thing SQL cannot do**, and the reason there is a sweep: Supabase
  refuses direct deletes on `storage.objects`, so no trigger or cascade can
  ever reach a voice note. The delete route holds the Storage API and removes
  a thread's audio BEFORE its rows; for the paths a route cannot see — an
  account deleted in the dashboard, most of all — `/api/chat/voice/orphans`
  (founders-only, GET reports, POST sweeps) is the cleanup. **Run it after any
  account deletion.** Orphan count at the time of the pass was already 0 (27
  objects, 27 owning rows — the "27 orphans" that started this was a
  misreading of the map), and the point of the sweep is that it stays 0.
  → Verified in a rolled-back transaction against the live schema: a member's
  delete removed both senders' messages, a stranger's delete removed nothing,
  and an account deletion removed the whole thread including the survivor's
  half. Production data was not touched. What is NOT machine-verified is one
  real tap on a real phone — see the note in **Up next**.

- **Tutor phase 1 — the curriculum engine, merged dark** (PR #35,
  2026-08-26) — fourteen language-agnostic intent modules as data
  (`lib/tutor/modules.ts`), lessons generated per (module × target × learner)
  with the contrast hook and cached in `tutor_lessons` so repeat visits cost
  nothing, and the crawl/walk/run loop running against real Azure
  pronunciation scoring and a real GA realtime session. Merged with
  `NEXT_PUBLIC_ENABLE_TUTOR` still off in Production: /tutor redirects home,
  every /api/tutor route 404s, and the nav link and tutor wording stay hidden,
  so nothing customer-facing moved. The point of merging it dark is that phase
  2 (plan-minute metering) can now be built against main instead of a
  long-lived branch — the hook points are already emitted in
  `lib/tutor/meter.ts`. Run log and transcripts:
  `docs/tutor-phase1-verification.md`.

- **Liz's voice rolled back to the familiar clone, and her ID is config now**
  — the 8/23 swap to `atyoq…` ("lizma5") was the WRONG VOICE, and Tom heard it
  before anything else could. `ELEVENLABS_LIZ_VOICE` is gone; her ID is read
  from `ELEVENLABS_LIZ_VOICE_ID`, set in Vercel Production and Preview to
  `tpOaz…` ("lizma2") — the voice that was live before PR #32. What makes this
  worth writing down is WHY every check passed on a voice that was not Liz:
  `lizma5`'s ElevenLabs category is "generated", a Voice Design synthesised
  from the text prompt "…Venezuelan accent with a San Cristobal vicinity
  focus…". It resolves, the account names it, and it returns HTTP 200 with
  real Spanish MP3 audio on both `eleven_turbo_v2_5` and
  `eleven_multilingual_v2` — identical evidence to the actual clone
  (`lizma2`, category "cloned", description "liz better"), which was re-probed
  on both models before this rollback. A prompt-built stranger with the right
  accent is indistinguishable from a clone to every automated test we can
  write; only ears can tell. So the value left the repo: the next retrain is a
  dashboard edit plus a redeploy, no PR. There is deliberately no hardcoded
  fallback ID — unset means the stock multilingual voice plus a loud server
  log, because a stale constant sounds like a person and nothing downstream
  can flag it. The tests now pin the SHAPE of the lookup (env read, loud
  fallback, no personal ID literal in `lib/tts/voice.ts`) instead of a value
  they cannot verify. Tom's clone, the voice-follows-speaker rule and the
  `TAOS_PERSONAL_VOICE_CODE` gate are untouched. (2026-08-23, PR #33)

- **Liz's voice ID swapped to the retrained voice** — SUPERSEDED the same day
  by the rollback above: `atyoq…` ("lizma5") was not the voice Tom wanted.
  Kept for the record because of what it proves — the swap was verified
  against the account listing AND with real 200-plus-audio TTS calls, and
  every one of those checks was satisfied by the wrong voice. Original entry:
  Tom had Liz's voice
  re-made in ElevenLabs, so `ELEVENLABS_LIZ_VOICE` in `lib/tts/voice.ts` moved
  from `tpOaz…` ("lizma2") to `atyoq…` ("lizma5"); the retired ID is out of
  active code. Per the standing rule in that file, the account was re-listed
  before the swap and the new ID was proved with real TTS calls (HTTP 200 +
  MP3 audio) on both `eleven_turbo_v2_5` — the model `/api/tts` actually
  sends — and `eleven_multilingual_v2`. Two things worth knowing: the live
  value comes from code, not a Vercel env var (there is no Liz voice var in
  Production), and the new voice's ElevenLabs category is "generated" (Voice
  Design from a text prompt) rather than "cloned" like lizma2 was, so it is a
  new voice built to Liz's accent rather than a retrain of her recordings —
  Tom's ears are the judge of whether it reads as Liz. The account now holds
  five Liz entries (Lizma, lizma2, Lizma 3, lizma4, lizma5); match on the
  name, not on "the Liz one". No change to the voice-follows-speaker rule or
  the TAOS_PERSONAL_VOICE_CODE gate. (2026-08-23, PR #32)

- **The money path is certified: a paid tier that flips and *stays* flipped**
  — the $5.99 Basic re-test (2026-08-23 02:33 UTC, `bestboy32445@gmail.com`)
  met the criterion PR #29 was written for and that nothing had met before.
  `cs_live_b1Jm1M…` completed livemode/paid at 599 usd on
  `price_1U70KPHRRKSWY3H546OMw43o` = `STRIPE_PRICE_BASIC` (checked against the
  real Vercel production env, not just the runbook table). All thirteen events
  delivered at `pending_webhooks: 0`.

  The profile row flipped to `plan=pro, tier=basic, subscription_status=active`
  at 02:33:37.575 and was **still** `tier=basic` on re-read at 02:38:03 — 266s
  after the write, 236s after the last event, well past the 60s the race needed.
  `current_period_end` came back non-null (2026-09-23), and it is the *only*
  non-null value in the entire `profiles` table — the fingerprint proving the
  new code did the write, since every pre-#29 sync stored null.

  The race was genuinely re-run, not dodged: `customer.subscription.created`
  carried the same poison `status: "incomplete"` snapshot, and all three
  subscription webhooks were delivered inside the same second (02:33:36, three
  200s on `dpl_59s7gH…`, serving `7f94e1a`). Whatever order they interleaved in,
  the last writer wrote current truth. That is the re-read doing its job.

  The unwind then demonstrated the half round 1 could not: a real
  entitled→free transition. Refund `pyr_1U7RJl…` returned $5.99 in full, cancel
  was immediate, `customer.subscription.deleted` delivered at `pending=0`, and
  the row moved `basic → plan=free, tier=null, subscription_status=canceled` at
  02:39:36.664. Round 1's downgrade started from an already-free row and proved
  nothing.

  Two test rounds cost **$1.35** in unrecovered Stripe fees ($0.88 on the
  $19.99 premium + $0.47 on the $5.99 basic); refunds return the amount but not
  the fee. Note the runbook's $0.27 estimate for the Basic round was low — the
  fee is 2.9% + $0.30 = $0.47.

  One cosmetic loose end, not a failure: `current_period_end` keeps its old
  value after cancel rather than clearing. Nothing gates entitlement on it (it
  is only written and selected, never read in a decision — `plan` and `tier` do
  that work), so there is no entitlement leak, but the field reads stale on a
  cancelled row.
  (verified 2026-08-23, live-fire round 2)

- **First live transaction verified end-to-end — and the webhook bug it
  caught** — a real PREMIUM purchase ($19.99, 2026-08-23 01:02 UTC) was
  charged, delivered, refunded and cancelled against the live account. The
  charge and all six webhooks were perfect; the profile row was not. Stripe
  delivers events concurrently and out of order, and
  `customer.subscription.created` carries a pre-charge `status: "incomplete"`
  snapshot — it landed *after* `checkout.session.completed` and overwrote a
  paying customer back down to `plan=free, tier=null`. A second bug hid inside
  it: the account's API version moved `current_period_end` onto the
  subscription item, so every sync stored null. The webhook now re-reads the
  subscription from Stripe instead of trusting the event snapshot, so a late
  event is a redundant write rather than a downgrade.
  `tests/stripe-webhook-sync.test.ts` replays the real event order.
  Test cost: $0.88 (the Stripe fee is not returned on a refund).
  Merged and live on production 2026-08-23 as `4f48caa`, and **now proven
  against a real card** — the $5.99 Basic re-test the same night met the
  criterion this run failed (see the live-fire round 2 entry above). Re-test from `bestboy32445@gmail.com` (the only account
  with a live-mode customer); `xdrabbit@` and `lizmariett@` still carry
  test-mode customer ids and stale `plan=pro` rows, so a flip is not visible
  there. A non-null `current_period_end` on the row is the tell that the new
  code wrote it — the old code stored null every time.
  (shipped 2026-08-23, PR #29)

- **Stripe live mode — real cards, and a guard so a missing price id cannot
  hide** — the account is on live keys, with the four price ids wired
  explicitly. (shipped 2026-08-22, PR #27)

  Live catalog (account `acct_1Tk7XQHRRKSWY3H5`, all four on product
  `prod_UjbTZmdQt2VS7Z` "TAOS-LITE"):

  | env var | live price id | amount |
  | --- | --- | --- |
  | `STRIPE_PRICE_BASIC` | `price_1U70KPHRRKSWY3H546OMw43o` | $5.99/mo |
  | `STRIPE_PRICE_PREMIUM` | `price_1U70KOHRRKSWY3H56ZC3BX5j` | $19.99/mo |
  | `STRIPE_PACK_100` | `price_1U70KOHRRKSWY3H5JZugAldN` | $9.99 one-time |
  | `STRIPE_PACK_200` | `price_1U70KNHRRKSWY3H5xLoLqr0g` | $17.99 one-time |

  Every price id used to have a hardcoded test-mode fallback, which is right on
  a laptop and wrong at the till: unset `STRIPE_PRICE_BASIC` in production and
  a real customer would be sent to a checkout session built from a test price
  the live account cannot charge — a generic error, with nothing in the logs
  pointing at the missing var. In production (`VERCEL_ENV === "production"`) a
  missing price var, a price var still holding the test id, or an `sk_test_`
  key now throws at first use, naming the variable. The guard is lazy on
  purpose: a build imports every route module, so the throw has to reach the
  request that needed the price, not the build. Outside production the
  fallbacks stay, unchanged. Pinned by `tests/stripe-live-prices.test.ts`.

  Live webhook `we_1U7PR0HRRKSWY3H5sAnyAxgF` →
  `https://taoslite.com/api/stripe/webhook`, subscribed to exactly the four
  events the handler reads. The legacy `STRIPE_PRICE_ID` env is retired.

  One scoping fix came with it: `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`
  were single vars covering Production *and* Preview, so putting the live key
  in Production put it in every preview branch too. All six Stripe vars are
  Production-only now. Preview has no Stripe config at all, so preview billing
  routes answer "Billing is not configured yet." until Tom adds an `sk_test_`
  key scoped to Preview.

- **/guide — the quick start travels with the QR code** — a bilingual page
  for the people the app gets handed to. (shipped 2026-08-20, PR #26)

  TAOS goes out by QR code to strangers, and everything they needed to know
  after scanning it was being explained out loud, once per person, or not at
  all. /guide is that explanation as a page: install (3 steps), the four ways
  to talk, photo translation, choosing languages, and what is free.

  Linked from the three places the handoff actually happens — the QR share
  sheet, so the instructions ride along with the code; the storefront footer,
  above About, because someone who arrived from a QR code wants to know how to
  USE it before they want to know what it is; and the account menu, for the
  person doing the handing.

  **Written against the shipped UI, not against the ask.** Every control it
  names was read out of the component it lives in, and one of them was a trap:
  the header pill labelled "Translate" is the TYPING screen, while the
  microphone screen is the one the app opens on and has no pill at all. A
  guide that conflates the two sends every reader to the wrong screen on step
  one — so the first mode is named for its button ("Speak · Hablar") and the
  typing pill is accounted for by its real name in the footnote. Same care for
  the rest: photo translation is in the account menu as "Photo translator ·
  Fotos", the row control is "+ More · Más", text-only languages are marked
  "Text only · Solo texto", and Call and Video are dark for RC1 so they go
  unmentioned.

  Bilingual per SECTION rather than per line. The chrome convention is
  "English · Español" on one line and that stays for headings and for labels
  already bilingual on screen; paragraphs get /about's treatment instead,
  because two full sentences joined by a middot is unreadable on a phone and
  half the group reads the Spanish first.

  tests/guide-page.test.ts fences the four things that rot: both halves
  present and never identical; fifteen quoted labels asserted present in the
  guide AND in the component they came from, so a rename fails here instead of
  stranding a reader in a hotel lobby; the free allowance asserted equal to
  QUOTAS.free.translations and the language count derived from the catalog;
  and no personal names, same regex list as /about, applied to the source and
  its comments too. nav-completeness gained the share sheet as a third nav
  surface so the next refactor cannot orphan /guide the way /tabletop was.

  Not behind SessionGate — step one of the page is "sign in", so gating it
  would be a door that asks you to read the sign on the other side. No
  screenshots: they go stale silently and this page is read over hotel wifi.

  Still owed, and NOT introduced here: /guide deliberately prints no support
  address. /about already promises support@taoslite.com and that mailbox is
  still not routed; one unfulfilled promise is enough, so the guide links to
  /about rather than repeating it.

- **/api/tts was answering strangers** — every route that spends money now
  asks who is calling. (shipped 2026-08-19)

  Found by a bare curl in the v1.0.0 ship report (cdf9f02a): POST /api/tts on
  production returned 14KB of ElevenLabs audio to a request with no session,
  no cookie and no header. A public URL on Tom's card. /api/translate
  (transcription + a chat completion per turn) was the same, and so was every
  realtime **minting** route — which is worse, because what those hand back is
  a live OpenAI Realtime session that goes on billing long after the response.

  Thirteen routes reach a paid provider. Eleven of them now require a Supabase
  session and refuse without one **before** the provider is called — a 401
  returned after paying ElevenLabs is the same bill with better manners, so
  every test asserts the provider was never reached, not merely the status.
  Six needed the guard added (`/api/tts`, `/api/translate`,
  `/api/live-translate`, `/api/text-translate`, `/api/live/realtime`,
  `/api/tabletop/realtime`, plus `/api/call/realtime` and `/api/tutor/assess`
  behind their RC1 flags); the rest already had it.

  **The front door stays open.** "Try it now, no signup" (/try) is the funnel
  and is *supposed* to work without an account, so `/api/tts` and
  `/api/translate` take a second path: a same-origin check against the
  existing allow-list in lib/authRedirect.ts, a tight per-IP rate limit
  (10/min, 60/hr, plus a per-instance hourly cap), and a ceiling on what may
  be asked for. Be honest about what that is worth — an Origin header is
  forgeable and the counters are per-instance — which is exactly why the
  anonymous path reaches only the CHEAP engine. ElevenLabs, the clones, and
  every realtime session take a real session, no exception. That also matches
  what the free tier already promises on screen: a plain OpenAI voice.

  Three screens (/live, /tabletop, /translate) rendered fine signed out
  because their routes used to let anyone through. They now sit behind
  `<SessionGate>` — the sibling of `<FounderGate>` — so a signed-out visitor
  gets the sign-in screen instead of a working-looking UI that 401s on first
  tap. That is the 8/13 field report /vision was built from, and these three
  had quietly never learned it.

  The guard lives in `lib/spendGuard.ts`; the browser half is
  `lib/authClient.ts`. tests/spend-guard.test.ts pins all of it, and its last
  block is a **sweep**: it reads every route off disk, decides which ones
  spend money (by provider hostname, API-key name, *and* helper import — the
  first draft grepped hostnames only and reported the two routes that spend
  through lib/translateProvider.ts as free), and fails if one of them lacks a
  guard. The original bug was a route nobody remembered was public; a list
  written by hand today would not catch the next one.

- **The storefront stops selling what the app has switched off** — pricing
  copy labelled for the v1.0.0 launch, the last thing between TAOS and a live
  Stripe charge. (shipped 2026-08-19)

  Tutor was pulled from RC1 on 8/18 for good reasons, but the plans are
  *priced* around it: Free/Basic/Premium each sold "15 / 45 / 200 tutor
  minutes / month", the paywall sold +100 and +200 minute add-on packs, and
  the site title called TAOS an "AI language tutor". With /tutor redirecting
  home, every one of those sold a screen the customer could not open. The two
  obvious fixes were both wrong: deleting the line items throws away pricing
  that comes back next week, and turning tutor on ships the half-built thing
  RC1 deliberately cut.

  So the copy is labelled instead, and labelled **from the flag** —
  `tutorComingSoon()` in lib/release.ts is just `!tutorEnabled()`. Every tutor
  promise reads from it: the two feature cards, all eight plan line items, the
  hero sentence, the "upgrade for more tutor time" line, the heavy-user
  footnote, the footer tagline, and the free-plan blurb on the paywall. They
  render greyed with a **Coming soon · Próximamente** badge (bilingual, like
  the /about link — the storefront gets handed to strangers by QR). Nobody has
  to remember to un-edit anything: `NEXT_PUBLIC_ENABLE_TUTOR=1` lifts the
  labels, restores the ✓ ticks and brings back the nav link in one redeploy.

  Two places took a different treatment, both on purpose:

  - **The add-on minute packs are withheld, not badged.** They are the only
    tutor promise on the paywall that moves money. A "coming soon" badge next
    to a button that still charges $9.99 is worse than no badge — so the buy
    buttons render only when tutor is on, with a note in their place.
    `startPackCheckout` and the Stripe price objects are untouched.
  - **The site title and description swap wholesale**, because a `<title>` is
    the one surface a badge cannot sit on. Both wordings live in layout.tsx
    behind `tutorEnabled()`; the tutor version is not deleted, just not
    selected. The shipping title describes what the build does today:
    "Real-time translation for the people in front of you".

  tests/release.test.ts pins the rule rather than the strings — it asserts the
  tags and the flag wiring, not that a given sentence is on screen, because a
  string assertion would pass equally against copy someone hand-edited and
  would go stale the week tutor returns.

- **Table comes back to the nav, and the nav gets a fence** — Tom, 8/19, on
  the Droid walkthrough: the header read Live · Chat · Translate and there was
  no way to reach /tabletop. (shipped 2026-08-19)

  The reported cause was a nav refactor dropping the "Together ▾" menu when
  /chat became a thread list. That is not what happened — the chat-multiples
  commits never touched the nav, and the menu, the Table link and /tabletop
  itself were all still there. /tabletop was simply founders-only by design
  (`HELD_BACK_V1` in lib/release.ts, "niche party mode; every extra screen is
  a day-one support surface"), and the whole Together menu rendered behind
  `{founder ? …}` with customers getting a plain Chat pill instead. Anyone
  reading the nav source saw a Table entry and moved on; only walking it as a
  non-founder showed the hole.

  So this is a scope change, not a repair: **/tabletop left the founders gate
  on Tom's say-so** — out of `HELD_BACK_V1`, page un-wrapped from
  `<FounderGate>`, and one Together menu for everyone. Call and Video stay
  held (still expensive and still heavy), and /tutor stays dark.

  The Together menu was kept rather than promoting Table to a fourth header
  pill: Live · Chat · Table · Translate plus the title and two icons does not
  fit a 360px phone, which is the sideways-slide bug the menu was built to fix
  in the first place. With Call dark the menu opens to Chat · Table.

  `/about` was orphaned the same way and is fixed in passing — Landing.tsx
  links it, but Landing only ever renders for logged-OUT visitors, so signing
  in was a one-way door away from the product page. It is in the account menu
  now.

  The actual deliverable is **tests/nav-completeness.test.ts**, which pins the
  nav instead of the scope list: it enumerates the route directories under
  `app/` and fails unless every one is declared either reachable (linked from
  TranslatorShell or Landing *with the release flags stripped out of the
  source*) or gated (behind its flag, and absent when that flag is off). A new
  screen with no nav entry fails on the day it is added; a screen that slips
  behind a conditional fails the same way. Both halves were mutation-tested —
  re-wrapping the Table link in `{founder ? …}` and adding an unlinked
  `app/` route each turn it red. /tabletop verified on a served production
  build: 200, no "Coming soon", pill row and "More languages · Más idiomas"
  present, while /call and /tutor still 307 home — 2026-08-19, branch
  feat/trip-mode

- **Type & Translate follows the pills** — Tom, 8/19, on the two-phone
  walkthrough: the home screen was happily doing BS⇄EN, and the typing surface
  behind the "Translate" nav pill still said *"You (EN → ES)"*. (shipped
  2026-08-19)

  It was the screen the 8/18 catalog wiring missed. /live, /tabletop and /chat
  were each taken off a private two-language table that day; this one kept a
  `Direction = "en-es" | "es-en"` Record with a label AND a placeholder hanging
  off it, and received only the name scrub. The fence that was supposed to
  catch exactly this listed three screens and not this one — partly because
  two different files are called Translate (`TranslatorShell` is the home
  screen's spoken turns, `TranslateShell` is the typing surface), which is most
  of how it stayed invisible.

  - **The pair is shared, not private.** It comes from `useLanguagePair` now —
    the same pair, off the same key on disk, as the home screen, /live and
    /tabletop — drawn with the same `LanguagePillRow` and `LanguageSheet`, not
    a fork. The You/Them toggle keeps the job it was really doing: the pair
    says which two languages, the toggle says which of the two is at the
    keyboard (`pairDirection`).
  - **The route underneath it too.** `/api/text-translate` spoke the same
    two-string direction and interpolated its own
    `{ es: "Spanish", en: "English" }`, so fixing the screen alone would have
    left the pair stopping at the network boundary. It takes a catalog pair
    now; auto-detect chooses between the two sides it was handed instead of
    between English and Spanish. The legacy string still parses — it is a
    documented contract.
  - **Suggestions stay EN⇄ES, and say so.** The predict model is not a
    language feature, it is Tom & Liz's own history n-grammed, and there is no
    history in Bosnian. `/api/predict/model` used to answer *any* unrecognised
    direction with the English model, which after this change would have
    offered English completions to someone typing Bosnian. It answers a null
    model now — which the engine already reads as "predict nothing" — and the
    screen says *"no suggestions for this pair — typing works as usual"*.
  - **Tier 2 needs nothing extra here.** Text always works; the shared pill
    already draws the muted speaker, and there is no audio control on this
    screen to disappoint.
  - **The sweep found one more.** The history drawer had its own
    `{ en: "English", es: "Español" }`, so a saved Bosnian turn read "bs → en".
    It asks the catalog now.

  Verified against the real API through the route: EN→BS came back
  *"Mnogo mi nedostaješ. Vidimo se sutra."*, EN→BN (tier 2) came back in
  Bengali script, and ES⇄EN is unchanged. The fence now covers every wired
  screen including this one, and names which Translate is which.

- **More than one chat per account** — Tom, 8/19, on the second half of the
  two-phone walkthrough: he opened a second invite on his own app and was
  refused by his own copy, *"You're already in a chat, and TAOS holds one at a
  time."* Verdict: multiples, with history preserved. (PR #24, shipped
  2026-08-19)

  The sentence was honest. `lib/chat.ts` drew the FIRST membership it found,
  `/api/chat/invite` re-used that same first thread forever, and
  `/api/chat/join` 409'd on a second one — so a second membership would have
  looked like the link doing nothing. **The cap was never in the database.**
  `taos_lite_chat_members` is keyed `(thread_id, user_id)` and nothing has ever
  constrained `user_id` alone (checked against `pg_constraint` and `pg_indexes`
  before a line was written — the lesson from the stale `en|es` CHECK, which
  was a ceiling no source read could see). Nothing was dropped and no row was
  touched; the migration is one additive index for the query /chat now asks on
  every load.

  - **A list.** More than one chat opens on it: one row per chat, labelled with
    the other member's **own display name** (their Google name, else their
    email's local part — user identity, never a name this app decided), the
    last message, and a timestamp. One chat still opens straight into itself,
    with a small **"← Chats"** in the header — the account with exactly one
    chat is exactly the one that needs a second.
  - **Every preview is in the language the VIEWER reads in THAT thread.**
    Reading language is per-membership, so two rows of one list can be two
    different languages, and my own message previews as I typed it while
    theirs previews as it was translated for me — the bubbles' rule, one
    screen out. Opening a thread swaps the pill row, "They read", the composer
    promise and the confirmation with it; a language tap writes to that
    thread's row only.
  - **"Start a chat" is always one tap away**, on the list, and always creates
    a NEW thread. Folding it back into an existing empty one would look tidy
    and would retire a QR code somebody is still holding. `threadId` in the
    invite body is what tells "invite into this chat" from "start another",
    and membership is the permission — a threadId off somebody else's screen
    mints nothing.
  - **`GET /api/chat/threads`** backs the list. The rest of /chat reads through
    RLS; this goes through a route because a row needs the other person's name,
    and that lives in `auth.users` where no browser key may look and should
    not — an app that lets one account enumerate another's email is a
    directory, and /chat is the argument against having one. Every query is
    rooted in the caller's own memberships.
  - **`?t=` names the chat.** /chat/join lands on the thread it just let
    somebody into rather than whichever one sorts first, and a reload comes
    back to the conversation that was on screen.
  - **Still two people per thread**, in the route and in the `before insert`
    trigger. Many chats per person; two people per chat. The boat chat is a
    different piece of work — `docs/group-chat-plan.md`.
  - The existing thread is untouched: same rows, same 34 messages, same
    languages. `tests/chat-threads.test.ts` pins the list, the per-thread
    language resolution and the shell wiring; `tests/chat-invite.test.ts`
    pins the removed cap and the two-per-thread one that stayed.

- **/chat had no way in, so a second person could never arrive** — Tom, 8/19,
  two-phone walkthrough: signed in on the second device with a different
  Google account, opened /chat, and was told *"This account isn't part of a
  chat yet. Sign in with your own Google account (not the shared passcode
  account)"* — an instruction to do the thing he had just done, in English
  only, under a live composer whose Send button was disabled with nothing
  saying why.

  Nothing was wrong with his account. There was no flow. `taos_lite_chat_*`
  has SELECT policies and nothing else, and **no route in the app had ever
  created a thread or a membership** — the single row in the database ("Tom &
  Liz", 2026-07-18) was typed into the SQL editor by hand. /chat worked for
  exactly two accounts and dead-ended for every other one that has ever
  opened it. The answer to "can a QR scanner start a chat self-serve?" was
  no, and the founder could not find the flow because there wasn't one.

  Now there is:

  - **"Start a chat · Inicia un chat"** is the empty state. It creates the
    thread and the membership (seeded with the phone's own language from the
    /translate pair) and hands back a **QR + link** in the existing share
    sheet — `components/QrShareModal.tsx` grew props rather than a twin.
  - **The second person opens the link** at `/chat/join/<token>`, signs in if
    they need to, and is in. The invite is a 192-bit url-safe token,
    **single-use** (claimed with a conditional UPDATE, so two phones racing
    produce one member and one honest "already used"), **7-day expiry**, and
    it never decides WHO joins — the Supabase session does, so a leaked link
    can add only the account holding the phone that opens it.
  - **Two people, hard.** The route counts and a `before insert` trigger with
    a `for update` on the thread row counts again, because lib/chat.ts reads
    a thread as "me and the one other member" and /api/chat/send translates
    into exactly one partner language.
  - **"Invite someone · Invita a alguien"** sits next to "No one else in this
    chat yet", so the door is where the sentence about the missing person is.
    Tapping it retires the previous unused link — the one on your screen is
    always the one that works.
  - **Every refusal is now a true statement about the LINK** ("This link has
    already been used", "That chat already has two people in it"), bilingual,
    and none of them says "sign in" to somebody who is signed in.
    `tests/chat-invite.test.ts` pins that, the mechanics, and the schema.
  - **The invites table has RLS on and zero policies** — a browser has no
    business listing tokens; the routes reach it with the service role.

  Also fixed on the way past, because it stood between the invite and the
  preview test: **`authRedirectTarget` returned a bare origin**, and
  Supabase's allow-list entries end in `/**`, matched against the whole URL.
  So a preview origin with no path matched nothing and silently collapsed to
  production — the 8/18 bug, still live on 8/19 with the dashboard already
  edited, one character wide. Asked directly:
  `…vercel.app` → `taoslite.com/`, `…vercel.app/` → itself. Sign-in now
  returns an origin AND a path ("/" by default), which is also how the invite
  survives a signed-out scan: Google brings the stranger back to
  `/chat/join/<token>`, not to the home screen with the token gone.
  `trustedOrigin` keeps the bare-origin job for Stripe's `success_url` and the
  invite link, which append their own paths.

  **Walked end-to-end on the preview, 2026-08-19** — three throwaway accounts
  against the deployed branch, not a local mock, then deleted (the database is
  back to the one hand-seeded thread). A had no thread and no membership, the
  state Tom's second account was stuck in: *Start a chat* → thread + invite
  URL **on the preview origin**; B opened the link, joined, set Spanish; A's
  *"Where should we meet for dinner?"* reached B as *"¿Dónde nos encontramos
  para cenar?"*, and B's Spanish reply reached A in English. Every refusal
  fired as written — reused link 200 *"You're already in this chat"*, guessed
  token 404, no session 401, full thread 409, stranger on a spent link 410,
  second chat 409 — and a third account could read neither the messages nor
  the invites table through RLS. The Supabase probe in
  `docs/supabase-auth-redirects.md` confirms the last leg: a `/chat/join/<token>`
  URL echoes itself back, so a signed-out scanner returns to the invite with
  the token intact, while the bare origin still collapses to production. The
  one thing not exercised is Google itself — the accounts were email/password,
  so the OAuth round trip is still Tom's to tap.
  (2026-08-19, branch `feat/trip-mode`)

- The language row proves itself instead of describing itself — Tom, 8/19,
  third misread of the same control, after the labels above had already
  shipped: **"Spanish stays selected no matter what I select."** The
  screenshot explains it and nothing in it is a bug: HI filled (his choice,
  saved), ES outlined beside it (Liz's, hers to set), grey Spanish under his
  own bubbles (the recipient preview), and not one incoming message in the
  thread. Every word on that screen was true, and none of them CHANGED when he
  tapped, because a solo tester's reading language has nothing to translate.

  So this round adds no words about the setting. It shows it:

  - **The tap answers in the language it just chose.** Pick HI and a system
    line lands in the thread instantly: "✓ अब आप हिन्दी में पढ़ेंगे — You now
    read in Hindi · Ahora lees en hindi". Devanagari on screen is the one
    proof no caption can fake. A hundred sentences ship in the bundle
    (`lib/languages/readConfirmation.ts`, one per catalog language, typed
    `Record<LanguageCode, string>` so a new language cannot skip one) rather
    than a translate call — the proof only lands if it lands under the thumb.
    It is drawn IN the thread, not as a toast, so it survives a glance away,
    and it is taken back if the save turns out to have failed.
  - **The empty-thread case says so out loud**, because it is the state that
    burned him all three times and is the default state of every chat a QR
    code opens: "Nothing to translate yet — messages FROM them will appear in
    हिन्दी". Counted on messages FROM the partner, never on the thread's
    length — his thread was full of his own bubbles.
  - **The grey line under his own bubbles is captioned "They see · Ellos
    ven:"**, per bubble, not once per thread: it is Liz's copy, and
    uncaptioned it reads as the app ignoring the language he picked.
  - **The partner's language left his row.** The outlined ES pill sat in the
    "You read in" row one gap from his filled one, and two marked pills in a
    single-selection row read as two selections however they are shaded. It
    moves to the "They read:" line as a non-interactive chip; the row now
    holds exactly one marked pill. ES keeps a plain pill in the row — "let me
    read Spanish too" is a real thing to want — it just no longer looks
    chosen. `CHAT_PARTNER_PILL_TITLE` went with it (the entry below described
    that pill's tooltip; the pill is gone, the sheet's "Theirs · Suyo" badge
    stays).

  Verified against the real API: an en+hi thread turns "Are you home yet? I
  made dinner." into "तुम घर पहुँच गए हो क्या? मैंने खाना बनाया है।", and the
  confirmation renders in Devanagari in both the solo and the active variant.
  284 tests green (11 new in tests/chat-labels.test.ts).
  — 2026-08-19, branch feat/trip-mode

- /about reads as a product; the dedication is kept, not cut — Tom, 8/19,
  closing the open RC1 question: TAOS is handed to strangers by QR
  code, so the page they land on should be professional. It was a signed
  personal dedication.

  **Preserved first.** The original prose — the title, both paragraphs, "Para
  Liz y su familia en Venezuela", the "— Tom" signature, the "Made for…"
  footer — is in `docs/backstory.md` verbatim, marked as the v1 dedication and
  held for a future "Our story" page. It was moved for being private, not for
  being wrong, and `tests/about-page.test.ts` fails if that file loses it.

  **The new page**, bilingual EN · ES per the app's convention: one paragraph
  on what TAOS is (spoken conversation, messages between two phones, photo
  translation, the catalog's language count), a support line, and the build
  marker. No personal names in the copy, the title, the meta description, or
  the source comments — fenced by regex over both the strings and the file.

  Along the way: `APP_VERSION`/`BUILD_LABEL` moved out of TranslatorShell into
  `lib/version.ts` now that two screens print it, and the landing footer link
  — named "Why we built TAOS" because it reached a dedication — now reads
  "About TAOS · Acerca de TAOS", because it no longer does.

  OPEN: **support@taoslite.com does not exist yet.** Nothing in the repo,
  Stripe's settings, or env defined a support address, so the page now
  promises one that must be created and routed before the QR codes go out.
  (2026-08-19)

- Whose language is this? /chat says it out loud — Tom, 8/19, on the same
  walkthrough that turned up the database ceiling below: he tapped PL on
  /chat expecting to send Polish and his message went out in Spanish. That was
  correct — Liz reads Spanish, and /chat's languages are one per MEMBER — but
  nothing on the screen said so, and the header underneath read
  "Polski → Español" to a man who does not write a word of Polish.

  The model was right; every word around it was wrong. /chat borrows the pill
  row from three screens where a pill means "TRANSLATE INTO", and its own pill
  means nearly the opposite — the language coming IN, to you — under a caption
  reading "You write in · Escribes en". So the fix is all labels and
  affordances, and no change at all to what the routes do:

  - the row and its sheet are captioned **"You read in · Lees en"**;
  - under the row, the other side, sourced from THEIR saved language:
    **"They read: Español · Ellos leen: Español"**;
  - above the composer, what happens to what you type:
    **"Anything you write → Español"**. The left side is deliberately not a
    language — nothing in /chat detects the language of a draft, so naming one
    there was the exact claim that misled him;
  - the partner's outlined pill no longer says "tap to flip" (it doesn't — it
    moves YOUR side onto their language), and the sheet badges it "Theirs ·
    Suyo";
  - the first language tap in a chat, once per phone, gets a dismissible note:
    "This sets the language YOU read. They pick theirs on their own phone."

  Verified against the real API with the route's own code and only auth and
  the database mocked: an en+pl thread turns "Hi love — I'm at the station…"
  into "Cześć kochanie — jestem na dworcu…" (Tom's missing Polish proof), and
  en+es reads exactly as it did in his screenshots. Typing POLISH into an
  en+es thread still comes out Spanish, so the member language really is only
  a soft hint to the prompt — with one exception, now an Idea below: when both
  members read the SAME language the send route skips translation entirely, so
  a message typed in a third language arrives untranslated.
  tests/chat-labels.test.ts holds the words.
  — 2026-08-19, branch feat/trip-mode

- /chat can leave English and Spanish — tapping PL on /chat came back "Could
  not save the language." while /translate on the same phone was doing EN⇄PL
  happily. Nothing in the TypeScript was wrong: `POST /api/chat/language`
  already validated through `isSupportedLanguageCode`, the shell already drew
  all hundred pills, and the send/voice routes already interpolated the
  catalog's English label. The ceiling was in the DATABASE.
  `taos_lite_chat_members.lang` had carried `check (lang in ('en','es'))`
  since chat tier 1 landed (2026-07-18), when two languages was the whole app.
  When the catalog went 13 → 100 every list in the code came down and this
  one — the one no amount of reading the repo would find — did not. A valid
  code passed every check the app could see, reached Postgres, and came back
  23514, which the route honestly reports as a save failure.

  The replacement constraint is a SHAPE check (`lang ~ '^[a-z]{2,3}$'`), not a
  membership list. A hundred codes enumerated in the schema would be a second
  catalog needing a migration every time someone adds a row to the first one,
  which is the failure being cleaned up here; the app owns which languages
  exist and the database only insists the column holds something a translation
  prompt can safely interpolate. Migration recorded at
  `supabase/migrations/20260819_chat_members_lang_catalog.sql` and applied to
  the project.

  tests/chat-language.test.ts is the new fence, and it reads the migrations as
  well as the route — the schema was the one place a language list could hide
  where no source-reading test was looking. It fails if any migration re-pins
  a language column to a fixed set, and it checks every catalog code against
  the shape constraint, so adding a language can never again break /chat for
  it alone. Verified on the live database: `pl` (tier 1) and `bn` (tier 2)
  both save, prose and `not-a-language` are still refused, Tom and Liz's rows
  restored to en/es. Tier 2 in chat is unchanged and correct — text-only is a
  property of synthesis, asked at `requestSpeech`, never a reason a language
  cannot be saved on a thread.
  — 2026-08-19, branch feat/trip-mode

- Stripe can only send you back somewhere we own — the same open-redirect hole
  as the sign-in bug below, one floor down. `/api/stripe/checkout`, `/pack` and
  `/portal` built `success_url` / `cancel_url` / `return_url` by concatenating
  the request's own `Origin` header, which the caller picks. Anyone who could
  reach those routes could mint a real Stripe session that drops the customer on
  their host the moment checkout finishes — a convincing place to ask for the
  card details Stripe just took, with our checkout page as the referrer. All
  three now run the header through `trustedOrigin` in `lib/authRedirect.ts`: the
  same allow-list Google sign-in uses, deliberately not a second copy, since an
  origin we won't hand a session to isn't one we should bounce a payment
  through. The `?? new URL(req.url).origin` fallback went with it — that host
  came from the same untrusted request, so it was never the safer branch, and
  `fetch` sends `Origin` on same-origin POSTs anyway.
  Buying on a preview still comes back to that preview; production and `www`
  are byte-identical to before. tests/stripe-origin.test.ts is route-level on
  purpose — the allow-list is already pinned next door, what needed a fence is
  that these three routes still run the header *through* it.
  — 2026-08-18, branch feat/trip-mode

- Google sign-in comes back to the deployment you left from — signing in on a
  preview landed you on production, silently, so a tester walking through the
  branch was walking through prod. Supabase never honored the return address
  the app asked for: it checks `redirectTo` against the project's Redirect URLs
  list and, on no match, substitutes the Site URL without saying so. That list
  held production and nothing else, so previews, `www` and localhost all
  collapsed to taoslite.com — which is also why this was never caught while
  developing (Google sign-in has never worked on localhost either; the passcode
  is what everyone uses there).
  **Tom, one dashboard step — no code change can do it: Supabase → project
  `duqkmuaceklnfgvoufrz` → Authentication → URL Configuration → Redirect URLs,
  add the five patterns in `docs/supabase-auth-redirects.md`** (the load-bearing
  one is `https://taos-lite-*-xdrabbits-projects.vercel.app/**`). That doc also
  has a one-command check that reads the auth server's answer back without
  needing a phone. Google Cloud Console needs nothing — previews talk to
  Supabase, not to Google.
  The code half (`lib/authRedirect.ts`) is the guardrail rather than the fix:
  the app only ever asks to return to a host on a pinned allow-list, so
  widening the dashboard list can't turn the sign-in button into an open
  redirect. The `-xdrabbits-projects` suffix is the security boundary — anyone
  can name a Vercel project `taos-lite`, only Tom can deploy into his scope —
  and tests/auth-redirect.test.ts fences both directions: every real preview
  hostname shape accepted, and the string tricks (`taoslite.com.evil.com`,
  `https://taoslite.com@evil.com`, `/@evil.com`) rejected to production.
  — 2026-08-18, branch feat/trip-mode

- The whole catalog on every screen — /live, /tabletop and /chat could reach
  two languages between them; now they reach all hundred, with the same pill
  row and the same search sheet /translate has. The picker is drawn once
  (components/LanguagePicker.tsx) and the pair is held once
  (lib/translate/useLanguagePair.ts), so the languages you set while ordering
  dinner are the languages waiting on the next screen.

  The direction differs per screen and that is the point. /translate speaks
  INTO the other language; /live listens OUT of it (they talk, you read your
  own); /tabletop does both, turn by turn, one end of the phone each. Same
  pair, same solid pill — "the other language in play" — with each screen
  captioning its own row so nobody has to infer it.

  /chat is deliberately not on the shared pair: a chat language belongs to
  the MEMBERSHIP row, because the person it matters to is on the other phone.
  It gets the same row over a database write (new POST /api/chat/language),
  and can only ever change your own side.

  Streaming was the thing not to break, and it was not: every language on
  /live's hot path is read through a ref rather than the render closure, so
  changing one cannot re-create the recognizer's handlers or re-arm the
  interim flush mid-conversation. Chunking, debounce, the response gate, the
  freshness windows and turn handling are unchanged. Five hard-coded language
  tables came out (/live's DIRECTIONS + TARGETS + TTS_LANGS, /tabletop's
  direction string, both chat routes' {en,es} label maps — an Italian chat
  thread had been asking the model to "translate into it"), and
  tests/screen-language-wiring.test.ts reads the source and fails if any of
  them grow back.

  Verified against the live APIs, not just in tests: real gpt-realtime
  sessions summarizing an Italian dinner into English and an English one into
  Thai, /tabletop interpreting both ways between English and Italian, ES⇄EN
  re-checked on both, and /api/tts answering audio for Italian and its 422
  `{textOnly:true}` for Thai — which the app renders as quiet, never an
  error — 2026-08-18, branch feat/trip-mode

- Every language, two taps — /translate was rationed to six languages by a pill
  row that could not grow (EN · ES · BS · IT, with ZH/YUE behind "Other"), and
  a 13-language allow-list on the server that a seventh pill would have died
  against. Both are gone. The row now holds the pair plus recently used, capped
  at five, and a "+ More · Más" opens a search sheet over the whole catalog —
  type any of a language's names (its own, English, or Spanish; accents
  optional) and tap it. Picking one pins it and pushes the oldest off, so the
  row becomes whatever trip you are actually on. It does not reorder as you
  tap: position comes from the catalog, because a row that reshuffles between
  two turns is how you tap Italian and get Bosnian across a table. See the
  language-tier note below for what "every language" means and how to add one
  — 2026-08-17, branch feat/trip-mode

- Photos come back in YOUR language — /vision used to run on its own "Auto ·
  EN ↔ ES" rule, so Liz photographing a Bosnian menu got English. It now
  starts on the language the /translate pills already saved on that phone
  (the pair is [yours, theirs]; the photo target is YOUR side), which carries
  Bosnian and Italian to photos with no new picker. The source language is
  still never asked for — the model reads it off the image, which is the only
  thing that works when the sign could be Bosnian, Croatian, or Serbian. The
  "Read it in" dropdown stays as a per-photo override (useful if the last
  person holding the phone flipped the pair) and deliberately does not write
  the pair back. Verified against the real API on rendered photos: a Mostar
  menu → English and → Spanish, a Firenze pharmacy sign → English and →
  Spanish, plus the EN⇄ES photos both directions — 2026-08-17, branch
  feat/trip-mode
- Personal voices are Tom & Liz only — the cloned ElevenLabs voices used to
  play for anyone who opened TAOS, which stops being fine the moment the QR
  code is handed around on the trip. Now /api/tts resolves a clone only for a
  request carrying the right `x-taos-voice-key`; every other phone silently
  gets the stock multilingual voice (no error, no hint the clones exist).
  **Tom, before the trip: set `TAOS_PERSONAL_VOICE_CODE` in the Vercel
  project (`taos-lite`) for BOTH Production and Preview** — pick something
  long and random, there is no rate limit in front of the check, and while it
  is unset NOBODY gets a cloned voice (it fails closed on purpose). Then on
  each of your two phones: **tap the TAOS·LITE title five times** and type the
  code; the sheet shows "✓ Unlocked on this phone" and has a "Lock this phone
  again" button. The code lives in that phone's localStorage, so clearing
  site data re-locks it. Nothing on screen advertises the gesture.
  — 2026-08-17, branch feat/trip-mode
- The tier-2 degrade on every screen — /chat, /live, /tabletop and /tutor
  now reach /api/tts through one shared `requestSpeech` (lib/tts/speech.ts)
  that asks the catalog first and treats the route's 422 `{textOnly:true}` as
  silence rather than an error, so a text-only language is never a red banner.
  The "Text only" mark is one component (components/TextOnly.tsx) shared with
  /translate. (The note that used to end this entry — "those three screens are
  still hardcoded EN⇄ES, so this is a fence waiting for them" — came true the
  same day: see "The whole catalog on every screen" below.) — 2026-08-18,
  branch feat/trip-mode
- Trip mode for Bosnia + Italy — three things in one branch: TAOS is
  installable (Add to Home Screen, standalone, real icon), a QR share modal
  behind one header button hands the app to someone across a table, and
  /translate's picker is now one pill per LANGUAGE (EN · ES · BS · IT, guests
  one tap deeper) with Bosnian and Italian wired through detect → translate →
  voice — 2026-08-17, branch feat/trip-mode
- v1 release gate — customers see Translate, Live, Chat, Tutor, Photo;
  Call/Tabletop/Video show "Coming soon" and hide from nav unless the
  signed-in email is a founder (Tom hardcoded; Liz via
  NEXT_PUBLIC_FOUNDER_EMAILS) — 2026-08-18, PR #23
- Photo translator (/vision) — camera or photo library → text read and
  translated, Auto EN↔ES or any supported language, no-guess fence on
  blurry text — 2026-08-17, PR #21
- Two-button pair picker on /translate — EN⇄ES stays its own button, all
  other pairs fold into "Other · Otros" (Tom's call: the row was growing
  with every language) — 2026-08-16, PR #20
- Always-Detailed on /translate — Casual/Detallado toggle removed (Liz's
  call: it kept getting forgotten and casual summarized too much) —
  2026-08-15, PR #19
- Cantonese: ZH⇄YUE + EN⇄YUE pairs, colloquial written form, v3 voice —
  2026-07-25, PR #9
- Multi-language phase 1: language-pair picker with Mandarin — 2026-07-25, PR #8
- Regression fence: first test suite + CI on every PR — 2026-07-25, PR #7
- Call hold-on indicator (interpreter still speaking on their phone) —
  2026-07-24, PR #2
- "Load failed" hardening, tabletop voices, nightly predict fix — 2026-07-22, PR #1
