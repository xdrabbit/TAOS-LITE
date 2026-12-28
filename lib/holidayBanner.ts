// Which 12 Days spotlight the home screen shows right now, if any — pure, so
// tests/holiday-banner.test.ts can walk every day of the window.
//
// The rules:
//   - only while the holiday is on (lib/holiday.ts: the dates + kill switch);
//   - the entry for TODAY IN TAOS, not the phone's own day (a phone in Madrid
//     sees Taos's day, same as the emails and the free features);
//   - hidden for the rest of that Taos day once dismissed ("Hide for today");
//   - a FOUNDER may preview any day with ?holiday=YYYY-MM-DD, in or out of
//     the window, so Tom and Liz can read every entry on a phone before the
//     24th. It shows copy only; it grants nothing.

import { spotlightFor, type Spotlight } from "@/content/holiday/spotlights";
import { denverDay, holidayActive, type HolidaySwitch, holidaySwitch } from "./holiday";

/** localStorage: the Taos day the banner was last hidden on. */
export const HOLIDAY_DISMISS_KEY = "taos.holiday.hidden";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function bannerSpotlight(input: {
  now?: Date;
  sw?: HolidaySwitch;
  /** The ?holiday= value from the URL, if any. */
  preview?: string | null;
  founder?: boolean;
  /** What HOLIDAY_DISMISS_KEY holds. */
  hiddenDay?: string | null;
}): Spotlight | null {
  const now = input.now ?? new Date();
  const preview = (input.preview ?? "").trim();
  if (input.founder && DAY.test(preview)) return spotlightFor(preview);
  if (!holidayActive(now, input.sw ?? holidaySwitch())) return null;
  const today = denverDay(now);
  if (input.hiddenDay === today) return null;
  return spotlightFor(today);
}

/** The spotlight's words in the screen's language: Spanish, or English. */
export function spotlightLang(code: string): "en" | "es" {
  return code.trim().toLowerCase().startsWith("es") ? "es" : "en";
}
