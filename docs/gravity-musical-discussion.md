# Gravity musical discussion — founder preview

Stacked on PR #173. Select Discussion 01 / Week 1 in the existing Gravity hub.
Today and Sessions show the local day's phrase, seven selectable days, a
bilingual weekly passage with hide/reveal, and two optional Suno song links.
Arcade uses the same five-stage construction/recall/transfer engine, with
separate account/direction/lesson progress. Sessions shows selected practice
lyrics, not synchronized karaoke. No playback rewards or auto-generation.

Local test (Node 22, existing founder sign-in and app configuration):

```sh
NEXT_PUBLIC_ENABLE_TUTOR=1 NEXT_PUBLIC_ENABLE_STUDY=1 NEXT_PUBLIC_ENABLE_GRAVITY=1 npm run dev
```

Open /tutor?gravity=1, select Discussion 01, then try both directions.
To activate the two recordings, place the authorized Suno song-page links in
NEXT_PUBLIC_GRAVITY_SONG_1 and NEXT_PUBLIC_GRAVITY_SONG_2 in .env.local or
branch-scoped Preview config; these public build-time values are NOT secrets.
Only use links approved for disclosure to people with access to the build.
Never use a private token or a signed media URL. Playback opens Suno in a
new tab; native audio awaits stable authorized media and playback rights.

Review: choose each day, hide/reveal the weekly passage, open both song
versions, enter Arcade, solve three tile rounds then recall and transfer.
Repeat in reverse direction, switch accounts, check the original lesson and
confirm the existing founder gate still works. No production flag changes.

Next milestone: monthly discussion with four versioned weekly modules,
consented history-derived phrase selection, opt-in daily email using the
existing #139 scheduler and unsubscribe logic, same lesson ID in email and
Tutor deep link. Private source conversations must never be sent in emails
or committed to the repo; use approved teaching content. No live corpus
read, database write, email send, generation call, commercial distribution
or production deploy in this slice. The one curated week repeats by weekday.

Validation: new Vitest tests authored but not run in this session. Full
typecheck/lint/tests/build, rebase of #173 onto latest main, signed-in phone
review and review of Spanish copy by Liz remain required before merge.
