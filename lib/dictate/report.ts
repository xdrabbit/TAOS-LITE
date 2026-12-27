// "Report this result" (2026-12-26): what a report may hold. Pure, so the
// route and the tests agree. The table is dictate_reports.

export const REPORT_SCREENS = ["speak", "decoder", "live"] as const;
export const REPORT_REASONS = ["offensive", "wrong", "other"] as const;
export const REPORT_MAX_CHARS = 6000;
/** Per person per 24 hours: plenty for a person, a wall for a script. */
export const REPORTS_PER_DAY = 20;

export interface DictateReport {
  screen: (typeof REPORT_SCREENS)[number];
  reason: (typeof REPORT_REASONS)[number];
  text: string;
}

/** The report, or null when any part is missing or unknown. Long text is cut, not refused. */
export function parseReport(body: unknown): DictateReport | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const screen = REPORT_SCREENS.find((s) => s === b.screen);
  const reason = REPORT_REASONS.find((r) => r === b.reason);
  const text = typeof b.text === "string" ? Array.from(b.text.trim()).slice(0, REPORT_MAX_CHARS).join("") : "";
  return screen && reason && text ? { screen, reason, text } : null;
}
