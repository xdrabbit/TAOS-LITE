// Speech, then a minute of nothing: does the turn come back as the speech?
//
//   OPENAI_API_KEY=… npx vitest run --config vitest.measure.config.ts tests/live-fire/filler-loops.measure.ts
//
// Live fire: talks to OpenAI and spends real money — about a cent a run.
// vitest.measure.config.ts keeps it out of `npm test` and CI.
//
// Tom, 2026-12-20: long home turns that ended in quiet came back ending
// "Ah. Ah. Ah. …". This builds that shape from the committed synthetic clips
// (tests/fixtures/stt-silence/) — speech, then 60 s of digital silence or of
// room tone — and sends each through the SHIPPED transcribeAudioDetailed(),
// the way /api/translate calls it in auto mode.
//
//   LOOP_RUNS=4       repeats per clip; the transcriber samples
//   LOOP_MODELS       comma list; default gpt-4o-mini-transcribe (production's
//                     auto transcriber) and the app default
//   LOOP_TAIL_S=60    seconds of quiet after the speech
//
// Read the table honestly: on these synthetic tails the transcriber did NOT
// loop when this was written (0 of 60+ runs, 2026-12-20) — clean generated
// noise is not a real room. So this rig proves the half that can be proved
// without anybody's real audio: the speech survives a long quiet tail, and
// nothing is appended to it. The collapse itself is pinned on text in
// tests/stt-filler-loops.test.ts. `loop` > 0 here would be the bug caught live.
//
// Output is counts only.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { defaultTranscribeModel, transcribeAudioDetailed } from "@/lib/translate/transcribe";

const OPENAI_KEY = process.env.OPENAI_API_KEY?.trim() ?? "";
const RUNS = Number(process.env.LOOP_RUNS ?? 4);
const TAIL_S = Number(process.env.LOOP_TAIL_S ?? 60);
const MODELS = (process.env.LOOP_MODELS?.trim() || `gpt-4o-mini-transcribe,${defaultTranscribeModel()}`)
  .split(",")
  .map((m) => m.trim())
  .filter((m, i, all) => m && all.indexOf(m) === i);
const FIXTURES = join(process.cwd(), "tests", "fixtures", "stt-silence");
const FFMPEG = join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg");
const scratch = mkdtempSync(join(tmpdir(), "taos-loop-measure-"));

interface Clip {
  name: string;
  speech: string;
  /** The quiet clip is attenuated 45 dB; bring it back up so it is ordinary speech. */
  gainDb: number;
  tail: "silence" | "room";
  mustContain: RegExp;
  /** Roughly how many words the speech has; more than twice this is an appended tail. */
  words: number;
}

const CLIPS: Clip[] = [
  { name: "en + silence", speech: "normal-speech-en.webm", gainDb: 0, tail: "silence", mustContain: /tablet.*dizzy/i, words: 10 },
  { name: "en + room tone", speech: "normal-speech-en.webm", gainDb: 0, tail: "room", mustContain: /tablet.*dizzy/i, words: 10 },
  { name: "es + silence", speech: "quiet-speech-es.webm", gainDb: 40, tail: "silence", mustContain: /tableta.*maread/i, words: 10 },
  { name: "es + room tone", speech: "quiet-speech-es.webm", gainDb: 40, tail: "room", mustContain: /tableta.*maread/i, words: 10 }
];

function build(clip: Clip): File {
  const out = join(scratch, `${clip.name.replace(/\W+/g, "-")}.webm`);
  const tail =
    clip.tail === "silence"
      ? ["-f", "lavfi", "-t", String(TAIL_S), "-i", "anullsrc=r=48000:cl=mono"]
      : ["-f", "lavfi", "-t", String(TAIL_S), "-i", "anoisesrc=c=pink:a=0.01:r=48000"];
  const made = spawnSync(FFMPEG, [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", join(FIXTURES, clip.speech),
    ...tail,
    "-filter_complex",
    `[0:a]aresample=48000,aformat=channel_layouts=mono,volume=${clip.gainDb}dB[a];[1:a]aformat=channel_layouts=mono[b];[a][b]concat=n=2:v=0:a=1`,
    "-c:a", "libopus", "-b:a", "24k", out
  ]);
  if (made.status !== 0) throw new Error(`ffmpeg could not build ${clip.name}: ${made.stderr}`);
  return new File([readFileSync(out)], "audio.webm", { type: "audio/webm" });
}

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe.skipIf(!OPENAI_KEY || !existsSync(FFMPEG))("speech + a long quiet tail, through the shipped transcriber", () => {
  it(
    "the speech comes back, and nothing is appended to it",
    async () => {
      const rows: string[] = [];
      let lostSpeech = 0;
      let appended = 0;
      for (const model of MODELS) {
        for (const clip of CLIPS) {
          const file = build(clip);
          const results = await Promise.all(
            Array.from({ length: RUNS }, () => transcribeAudioDetailed(OPENAI_KEY, file, { model }))
          );
          let right = 0;
          let loops = 0;
          let long = 0;
          const counts: number[] = [];
          for (const r of results) {
            const words = r.text.split(/\s+/).filter(Boolean).length;
            counts.push(words);
            if (clip.mustContain.test(r.text)) right += 1;
            if (r.loop) loops += 1;
            if (words > clip.words * 2) long += 1;
          }
          lostSpeech += RUNS - right;
          appended += long;
          rows.push(
            `| ${model} | ${clip.name} (+${TAIL_S}s) | ${right}/${RUNS} | ${loops} | ${long} | ${counts.join(",")} |`
          );
        }
      }
      console.log(
        [
          "",
          "| model | clip | speech kept | loop collapsed | tail appended | words per run |",
          "|---|---|---|---|---|---|",
          ...rows,
          ""
        ].join("\n")
      );
      expect(lostSpeech).toBe(0);
      expect(appended).toBe(0);
    },
    600000
  );
});
