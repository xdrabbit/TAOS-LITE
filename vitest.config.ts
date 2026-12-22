import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig.json sets `"jsx": "preserve"` because Next does its own JSX
  // transform. Vitest has no Next in front of it, so a test that RENDERS a
  // component (rather than calling a hook) needs the transform spelled out
  // here — otherwise vite hands raw JSX to its import analyser and reports it
  // as "invalid JS syntax" in a file the test never wrote.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    // Mirror tsconfig's "@/..." path alias so tests import app code verbatim.
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) }
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // The founder list is a server-only env var since 2026-12-04
    // (lib/release.ts); the suites that exercise founder paths need it set.
    //
    // The 12 Days of TAOS (lib/holiday.ts) switch themselves on by DATE. Off
    // for the whole suite, so no test changes behaviour because CI happened
    // to run between 2026-12-24 and 2027-01-05; tests/holiday*.test.ts clear
    // it themselves to exercise the window.
    env: { TAOS_FOUNDER_EMAILS: "xdrabbit@gmail.com,lizmariett@gmail.com", NEXT_PUBLIC_TAOS_HOLIDAY: "off" }
  }
});
