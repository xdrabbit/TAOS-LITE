// /translate's Play (2026-12-26, 12 Days Day 4 "Type it, hear it"): the typing
// screen speaks its translation through the one TTS door, in the clone of the
// language it was typed in, and draws no speaker for a text-only language.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TTS_SURFACES } from "@/lib/tts/deviceHints";

const src = readFileSync(new URL("../components/TranslateShell.tsx", import.meta.url), "utf8");

describe("/translate Play", () => {
  it("is a known TTS surface", () => {
    expect(TTS_SURFACES).toContain("translate");
  });

  it("speaks through requestSpeech with the direction the translation was made in", () => {
    expect(src).toContain('import { isTextOnlyLanguage, requestSpeech } from "@/lib/tts/speech"');
    expect(src).toContain("setSpoken({ source: sourceLanguage, target: targetLanguage })");
    expect(src).toContain("{ text: translation, sourceLanguage: spoken.source, targetLanguage: spoken.target }");
    expect(src).toContain('{ surface: "translate" }');
  });

  it("uses the owner's Play label and hides for text-only languages", () => {
    expect(src).toContain("aria-label={copy.playAria}");
    expect(src).toContain("{copy.play}");
    expect(src).toContain("!isTextOnlyLanguage(spoken.target)");
  });
});
