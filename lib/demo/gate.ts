// What /demo shows, decided in one pure function so the five answers are
// testable without a browser (tests/demo.test.ts).
//
//   disabled — TAOS_DEMO_ENABLED is off: "not enabled", to everybody
//   loading  — the Supabase session has not answered yet, or the server has
//              not yet said whether this account is a founder
//   sign-in  — flag on, nobody signed in: "Inicia sesión · Sign in", NOT a
//              dead end — a founder whose phone dropped its session must be
//              one tap from the demo, not stranded on "not enabled"
//   denied   — signed in, not a founder: bounced home, like /fast
//   open     — a founder: the demo
//
// The flag is checked first so a switched-off demo never asks anyone to
// sign in for a screen that will not open.
//
// `founder` is the SERVER's answer (POST /api/founder, lib/founderClient.ts),
// never isFounder() read in the browser. Since 2026-12-04 the founder list is
// server-only (TAOS_FOUNDER_EMAILS), so isFounder() is always false in a
// browser bundle — this gate used to call it and sent every founder home
// before the demo could open (fixed 2026-12-19). null means "still asking".

export type DemoGateState = "disabled" | "loading" | "sign-in" | "denied" | "open";

export function demoGateState(input: {
  enabled: boolean;
  ready: boolean;
  signedIn: boolean;
  founder: boolean | null;
}): DemoGateState {
  if (!input.enabled) return "disabled";
  if (!input.ready) return "loading";
  if (!input.signedIn) return "sign-in";
  if (input.founder === null) return "loading";
  return input.founder ? "open" : "denied";
}
