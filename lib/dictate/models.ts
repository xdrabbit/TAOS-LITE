// Which OpenAI models /dictate uses, apart from the rest of TAOS Lite.
//
// Both of the house defaults it used are retiring (OpenAI deprecations page,
// read 2026-12-04): gpt-4.1 shuts down 2027-01-14, gpt-4o-transcribe
// 2027-02-26. A side-by-side test that day (30 dictations through the real
// prompts; 14 spoken clips, English and Spanish) picked:
//   - rewrite: gpt-6-luna — no failures (gpt-4.1 wrote a poem when asked to
//     "write a short poem"), writing on a par, about 20× cheaper, ~0.3 s slower;
//   - transcription: gpt-transcribe — the same words as gpt-4o-transcribe,
//     about twice as fast, 25% cheaper.
// The env variables are the way back without a deploy of code.
import { acceptsTemperature } from "@/lib/translateProvider";

/** The model that turns a dictation transcript into styled text. */
export function getDictateModel(): string {
  return process.env.OPENAI_DICTATE_MODEL?.trim() || "gpt-6-luna";
}

/** The model that transcribes a dictation's audio. */
export function getDictateTranscribeModel(): string {
  return process.env.OPENAI_DICTATE_TRANSCRIBE_MODEL?.trim() || "gpt-transcribe";
}

/**
 * Sampling fields for a rewrite. Older models get the low temperature they
 * always had; GPT-5/6 reject a temperature. Luna models get the lowest
 * reasoning effort, which is what the test measured: a rewrite needs no
 * reasoning, and every reasoning token is waiting time.
 */
export function rewriteSampling(model: string): Record<string, unknown> {
  if (acceptsTemperature(model)) return { temperature: 0.2 };
  return /luna/i.test(model) ? { reasoning_effort: "none" } : {};
}
