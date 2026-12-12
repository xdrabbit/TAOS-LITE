// The free daily allowance on POST /api/dictate (2026-12-11).
//
// Pinned: the recording's length comes from the file, not the client; a
// stranger is refused with 429 BEFORE any paid call once the allowance is
// spent; with no ledger a stranger is refused (503) while founders go through;
// founders are never refused; the gate opens only with TAOS_DICTATE_OPEN.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const TOM = "xdrabbit@gmail.com";
const STRANGER = "stranger@example.com";
let caller: { id: string; email: string } | null = null;
let ledger = true;
let rpcAnswer: Record<string, unknown> = { ok: true };
const rpcCalls: Record<string, unknown>[] = [];

vi.mock("@/lib/authServer", () => ({
  getUserFromRequest: async (req: Request) =>
    (req.headers.get("authorization") ?? "").startsWith("Bearer ") && caller ? caller : null
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  get hasServiceRoleKey() {
    return ledger;
  },
  supabaseAdmin: {
    rpc: async (_name: string, args: Record<string, unknown>) => {
      rpcCalls.push(args);
      return { data: rpcAnswer, error: null };
    }
  }
}));

const paid: string[] = [];
const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
  const url = String(input);
  paid.push(url);
  if (url.includes("/audio/transcriptions")) return new Response(JSON.stringify({ text: "hola" }), { status: 200 });
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify({ text: "Hola." }) } }] }),
    { status: 200 }
  );
});

/** A minimal MP4: ftyp, then moov with a version-0 mvhd of `seconds` at timescale 1000. */
function mp4(seconds: number, pad = 0): Uint8Array<ArrayBuffer> {
  const box = (type: string, body: Uint8Array) => {
    const b = new Uint8Array(8 + body.length);
    new DataView(b.buffer).setUint32(0, b.length);
    b.set([...type].map((c) => c.charCodeAt(0)), 4);
    b.set(body, 8);
    return b;
  };
  const mvhdBody = new Uint8Array(100);
  const v = new DataView(mvhdBody.buffer);
  v.setUint32(12, 1000);
  v.setUint32(16, Math.round(seconds * 1000));
  const parts = [box("ftyp", new Uint8Array(8)), box("mdat", new Uint8Array(pad)), box("moov", box("mvhd", mvhdBody))];
  const out: Uint8Array<ArrayBuffer> = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
}

async function post(body: FormData | object) {
  const { POST } = await import("@/app/api/dictate/route");
  const isForm = body instanceof FormData;
  const req = new NextRequest("https://taoslite.com/api/dictate", {
    method: "POST",
    headers: isForm ? { authorization: "Bearer x" } : { authorization: "Bearer x", "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body)
  });
  return POST(req);
}

function speech(seconds: number) {
  const f = new FormData();
  f.set("audio", new File([mp4(seconds)], "a.m4a", { type: "audio/mp4" }));
  f.set("source", "es");
  return f;
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("OPENAI_API_KEY", "sk-test");
  vi.stubEnv("TAOS_DICTATE_OPEN", "1");
  paid.length = 0;
  rpcCalls.length = 0;
  ledger = true;
  rpcAnswer = { ok: true };
  caller = { id: "00000000-0000-0000-0000-000000000001", email: STRANGER };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("audio length", () => {
  it("reads the duration from the MP4 header", async () => {
    const { mp4Seconds, audioSeconds } = await import("@/lib/dictate/audioSeconds");
    expect(mp4Seconds(mp4(42.5))).toBeCloseTo(42.5);
    expect(await audioSeconds(new Blob([mp4(42.5)]))).toBe(43);
  });
  it("does not believe a tiny duration on a big file", async () => {
    const { audioSeconds } = await import("@/lib/dictate/audioSeconds");
    expect(await audioSeconds(new Blob([mp4(1, 3_200_000)]))).toBeGreaterThanOrEqual(100);
  });
  it("estimates what it cannot parse, within one chunk", async () => {
    const { audioSeconds, MAX_COUNTED_SECONDS } = await import("@/lib/dictate/audioSeconds");
    expect(await audioSeconds(new Blob([new Uint8Array(40_000)]))).toBe(10);
    expect(await audioSeconds(new Blob([new Uint8Array(4_000_000)]))).toBe(MAX_COUNTED_SECONDS);
  });
});

describe("the gate and the allowance", () => {
  it("stays closed to strangers without TAOS_DICTATE_OPEN", async () => {
    vi.stubEnv("TAOS_DICTATE_OPEN", "");
    const res = await post(speech(5));
    expect(res.status).toBe(404);
    expect(paid).toEqual([]);
  });

  it("charges a stranger the recording's seconds and lets it through", async () => {
    const res = await post(speech(30));
    expect(res.status).toBe(200);
    expect(rpcCalls[0]).toMatchObject({ p_seconds: 30, p_texts: 0, p_exempt: false, p_max_seconds: 1200 });
  });

  it("refuses with 429 before any paid call when the day is spent", async () => {
    rpcAnswer = { ok: false, reason: "seconds" };
    const res = await post(speech(30));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/20 free minutes.*minutos gratis/);
    expect(paid).toEqual([]);
  });

  it("counts a re-style as one text request", async () => {
    rpcAnswer = { ok: false, reason: "texts" };
    const res = await post({ raw: "hola", source: "es", style: "casual" });
    expect(res.status).toBe(429);
    expect(rpcCalls[0]).toMatchObject({ p_seconds: 0, p_texts: 1 });
    expect(paid).toEqual([]);
  });

  it("the safety switch reads as busy, not as the person's fault", async () => {
    rpcAnswer = { ok: false, reason: "busy" };
    const res = await post(speech(5));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/very busy/);
  });

  it("with no ledger, refuses strangers and lets founders through", async () => {
    ledger = false;
    expect((await post(speech(5))).status).toBe(503);
    expect(paid).toEqual([]);
    caller = { id: "00000000-0000-0000-0000-000000000002", email: TOM };
    expect((await post(speech(5))).status).toBe(200);
  });

  it("counts founders as exempt", async () => {
    caller = { id: "00000000-0000-0000-0000-000000000002", email: TOM };
    await post(speech(5));
    expect(rpcCalls[0]).toMatchObject({ p_exempt: true });
  });
});

describe("the message", () => {
  it("says when it starts again, in both languages", async () => {
    const { limitMessage, minutesToReset } = await import("@/lib/dictate/meter");
    const at = new Date(Date.UTC(2026, 11, 11, 22, 30));
    expect(minutesToReset(at)).toBe(90);
    expect(limitMessage("seconds", at)).toBe(
      "You've used today's 20 free minutes. More in 1 h 30 min. · Ya usaste los 20 minutos gratis de hoy. Habrá más en 1 h 30 min."
    );
  });
});
