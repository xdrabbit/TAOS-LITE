// /dictate's two chat completions. A direct fetch modelled on paraphrase()
// (lib/translate/paraphrase.ts): the full translate model, temperature 0.2,
// and a timeout — not chatCompletion (lib/translateProvider.ts), which has no
// timeout and defaults to the mini model.
import { getTranslateModel } from "@/lib/translate/paraphrase";
import { getDictateModel, rewriteSampling } from "./models";
import { buildDecoderInstructions, buildDictateInstructions, transcriptMessage, type PromptExtras } from "./prompt";
import type { DictateStyle } from "./style";
import {
  buildLiveInstructions,
  buildSummaryInstructions,
  liveUserMessage,
  parseLivePiece,
  parseLiveSummary,
  type LivePiece,
  type LiveSide,
  type LiveSummary
} from "./live";

/**
 * Well under the route's maxDuration, for the reason paraphrase() records: a
 * stall that runs out the function's clock reaches the phone as Safari's
 * opaque "Load failed" instead of something retryable.
 */
export const DICTATE_RESTYLE_TIMEOUT_MS = 45000;

export interface DecodedMessage {
  /** English name of the language the message was written in. */
  sourceLanguage: string;
  /** The message, punctuated, in its original language. */
  cleaned: string;
  /** The faithful translation for the reader. */
  translation: string;
  /** Genuinely ambiguous places, briefly. Usually empty. */
  notes: string[];
  /** A long message's gist, in the reader's language. "" for a short one. */
  summary: string;
  /** What the writer asks of the reader (questions, requests), in the reader's language. */
  asks: string[];
}

const MAX_NOTES = 6;
const MAX_ASKS = 6;

async function complete(
  apiKey: string,
  system: string,
  text: string,
  json: boolean,
  timeoutMs: number,
  model: string = getTranslateModel()
): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      ...(model === getTranslateModel() ? { temperature: 0.2 } : rewriteSampling(model)),
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: text }
      ]
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs)
  });

  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    // The status only. The provider's error body can echo the request, and
    // the request is somebody's dictation.
    throw Object.assign(new Error(`Model call failed: HTTP ${res.status}`), {
      upstreamStatus: res.status
    });
  }
  const choices = Array.isArray(payload?.choices) ? payload?.choices : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const message = first?.message as Record<string, unknown> | undefined;
  const content = typeof message?.content === "string" ? message.content.trim() : "";
  if (!content) throw new Error("Model response was empty.");
  return content;
}

/** Transcript → styled text, in the source language or `targetLabel`. */
export async function restyle(
  apiKey: string,
  raw: string,
  style: DictateStyle,
  sourceLabel: string,
  targetLabel: string | null,
  timeoutMs: number = DICTATE_RESTYLE_TIMEOUT_MS,
  extras: PromptExtras = {}
): Promise<string> {
  const out = await complete(
    apiKey,
    buildDictateInstructions(style, sourceLabel, targetLabel, extras),
    transcriptMessage(raw),
    false,
    timeoutMs,
    getDictateModel()
  );
  // Should the model echo the wrapper, the tags aren't the speaker's.
  return out.replace(/^\s*<transcript>\s*/, "").replace(/\s*<\/transcript>\s*$/, "").trim() || out;
}

/**
 * Read the Decoder's JSON reply. Throws when either text is missing: half an
 * answer shown as a whole one is worse than "try again".
 */
export function parseDecoded(content: string): DecodedMessage {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw new Error("Decoder response was not JSON.");
  }
  const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
  const cleaned = text(parsed?.cleaned);
  const translation = text(parsed?.translation);
  if (!cleaned || !translation) throw new Error("Decoder response was incomplete.");
  const list = (value: unknown, max: number): string[] =>
    Array.isArray(value) ? value.map(text).filter(Boolean).slice(0, max) : [];
  return {
    sourceLanguage: text(parsed.source_language),
    cleaned,
    translation,
    notes: list(parsed.notes, MAX_NOTES),
    summary: text(parsed.summary),
    asks: list(parsed.asks, MAX_ASKS)
  };
}

/** Pasted message → cleaned original + translation + ambiguity notes. */
export async function decodeMessage(
  apiKey: string,
  raw: string,
  readerLabel: string,
  otherLabel: string,
  timeoutMs: number = DICTATE_RESTYLE_TIMEOUT_MS,
  extras: PromptExtras = {}
): Promise<DecodedMessage> {
  return parseDecoded(
    await complete(
      apiKey,
      buildDecoderInstructions(readerLabel, otherLabel, undefined, extras),
      raw,
      true,
      timeoutMs
    )
  );
}

/** Live notes: one heard piece → the piece and its translation (lib/dictate/live.ts). */
export async function livePiece(
  apiKey: string,
  heard: string,
  context: string,
  mine: LiveSide,
  theirs: LiveSide,
  words: string[],
  timeoutMs: number = DICTATE_RESTYLE_TIMEOUT_MS
): Promise<LivePiece> {
  return parseLivePiece(
    await complete(apiKey, buildLiveInstructions(mine, theirs, words), liveUserMessage(heard, context), true, timeoutMs),
    mine.code,
    theirs.code
  );
}

/** Live notes: the finished transcript → title, summary and key points. */
export async function summarizeLive(
  apiKey: string,
  transcript: string,
  readerLabel: string,
  timeoutMs: number = DICTATE_RESTYLE_TIMEOUT_MS
): Promise<LiveSummary> {
  return parseLiveSummary(await complete(apiKey, buildSummaryInstructions(readerLabel), transcript, true, timeoutMs));
}
