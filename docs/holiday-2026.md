# The 12 Days of TAOS (2026-12-24 → 2027-01-05)

Tom's promotion, decided 2026-12-22: every signed-in account gets the paid
features free for the 12 Days, a daily spotlight on the home screen, and four
"Three Ghosts of TAOS" emails.

## What turns on, and when

**Window:** Thu 2026-12-24 00:00 to the end of Tue 2027-01-05, Taos time
(America/Denver) = `2026-12-24T07:00:00Z` up to (not including)
`2027-01-06T07:00:00Z`. It switches on and off **by itself** from these dates.
Dates and logic: `lib/holiday.ts` (`holidayActive(now)`).

Inside the window:

| What | Where | Effect |
|---|---|---|
| Free account = **Premium** (not comp) in the browser | `getTier` in `lib/supabase.ts` | unlimited translation (no 25/month banner), ten-minute home turn, ElevenLabs default voice |
| Free account = **Premium** on the server | `tierFromProfile` in `lib/tutor/meter.ts` | tutor 200 min/month, voz 10 tries/day, Live save *if* `TAOS_LIVE_SAVE=subscribers`, no share sign-off |
| Free allowance count | `getMonthlyUsage` in `lib/supabase.ts` | translations made inside the window never count toward the free 25 afterwards |
| **Taokie** (`/taokie`) | `lib/walkie/flag.ts` (`walkieOpen`, `walkieVisibleTo`, `walkieTileVisible`) | open to every signed-in account, launcher tile shown to everyone, even if `TAOS_WALKIE_ENABLED` were unset |
| Home-screen banner | `components/HolidayBanner.tsx` | today's spotlight, "Hide for today" |

Not changed: billing (Stripe checkout/pack/webhook/reconcile, `tierForPrice`),
the Paywall (it is told the **billing** tier, `billingTier`, so a free account
can still subscribe and is never told "You're on Premium"), lesson caps, the
/fast meters, Dictate's 20 min/day allowance, the global spend cap.
Tabletop was already public.

After the window: everything goes back by itself. The walkie retention sweep
keeps running every day from 2026-12-24 on (`walkieSweepAllowed`), so
messages made during the window are still deleted on their 30-day promise.

## The kill switch

Set in Vercel, then redeploy:

    NEXT_PUBLIC_TAOS_HOLIDAY=off

That one variable turns the whole thing off on both the browser and the
server (and stops the emails). `TAOS_HOLIDAY=off` turns off the server half
only — don't use it alone, or the screen and the server disagree.

`NEXT_PUBLIC_TAOS_HOLIDAY=on` forces it on for a **Preview** deployment
before the 24th. It is ignored in production.

## Previewing

- **Banner copy, any day, on your phone:** as a founder, open
  `https://taoslite.com/?holiday=2026-12-27` (any date from the schedule). It
  shows that day's banner; it grants nothing. Customers can't use it.
- **Everything, on a Preview:** set `NEXT_PUBLIC_TAOS_HOLIDAY=on` for the
  Preview environment of the branch and redeploy it.
- **Emails, counts only (sends nothing, writes nothing):**

      curl -H "Authorization: Bearer $CRON_SECRET" \
        "https://taoslite.com/api/email/holiday?dry=1&kind=past"

  Answers who would get it and how many are skipped (shared account / no
  address, unsubscribed, bounced, already sent), and how many prefs rows a
  real run would create. Works even while `TAOS_HOLIDAY_EMAIL` is off (it then
  counts as if it were `all`).
- **Emails, real, to Tom and Liz only, any day:** set
  `TAOS_HOLIDAY_EMAIL=test`, redeploy, then

      curl -H "Authorization: Bearer $CRON_SECRET" \
        "https://taoslite.com/api/email/holiday?kind=past"

  (`past`, `present`, `future`, `last`). With `all`, `?kind=` is ignored and
  each email goes only on its own day.

## The emails

| Kind | Taos day | Cron (UTC) |
|---|---|---|
| past — Ghost of TAOS Past | 2026-12-24 | 16:00 and 18:00 |
| present — Ghost of TAOS Present | 2026-12-25 | 16:00 and 18:00 |
| future — Ghost of TAOS Future | 2026-12-26 | 16:00 and 18:00 |
| last — last day of the gift | 2027-01-05 | 16:00 and 18:00 |

16:00 UTC is 9 am in Taos; the 18:00 pass picks up anyone the first pass
didn't reach (time budget, a provider hiccup). A cron firing on any other day
(including next December) does nothing — the route works out what is due from
the Taos date.

Recipients: every auth account with an address, minus the shared account,
minus anyone whose `daily_email_prefs` row is unsubscribed or bounced. Anyone
without a prefs row gets one created with `opted_in = false` (so the
unsubscribe link works); an existing row's opt-in is never changed.
**One unsubscribe = no more email from TAOS**, the daily reminder included.

Never twice: Resend idempotency key `taos-holiday-<kind>-<uid>`, plus the
optional ledger table `holiday_email_sends`
(`supabase/migrations/20261222_holiday_email_sends.sql`, **not applied**).
Without the table the run logs `ledger=0` and relies on the key, which is
enough for a cron that fires on one day.

### Env vars the emails need to actually send

- `TAOS_HOLIDAY_EMAIL=all` (or `test`) — **off by default**; separate from `TAOS_DAILY_EMAIL`
- `CRON_SECRET`
- `RESEND_API_KEY`
- `TAOS_EMAIL_FROM`
- `TAOS_EMAIL_FOOTER_ADDRESS`
- `TAOS_EMAIL_LINK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY` (to list accounts and read/create prefs rows)
- optional: `RESEND_WEBHOOK_SECRET` (bounces/complaints), `TAOS_EMAIL_ORIGIN`
  (only to send from a preview on purpose)

And `NEXT_PUBLIC_TAOS_HOLIDAY` must not be `off`.

## Editing the copy

- **Daily banner:** `content/holiday/spotlights.ts` — one entry per Taos day,
  title + one line + one or two links, English and Spanish. Every link must be
  a screen everyone can open in the window (the test checks).
- **Emails:** `content/holiday/emails.ts` — subject, preheader, paragraphs,
  button, per email, English and Spanish; the "Don't be a Scrooge" offer
  (Past and Present only) and the shared footer lines.
- **Banner chrome** ("The 12 Days of TAOS · free…", "Hide for today"):
  `lib/chrome/copy.ts`, keys `holidayKicker`, `holidayHide`.

Every Spanish string is *pendiente de revisión por Liz*.

The Scrooge gift cards are not tracked in code: Tom pulls the first five
subscriptions of the window from Stripe by hand.
