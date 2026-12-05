// POST /api/review/kept — "is the recording of this history row still kept?"
//
// History → Reload (Tom, 2026-12-05) lets a past turn be flipped and redone.
// For a founder who had "Keep my audio for review" on, the turn's recording
// is in the review store for 14 days, and this route finds it so Flip and
// Redo can use the real audio. Pins:
//
//   1. the door: 401 with no session, 404 for a signed-in non-founder
//      (lib/review/guard.ts) — before any row is read;
//   2. ownership is the session's user id on BOTH reads: another person's
//      history id answers "nothing kept", and another person's clip is never
//      a candidate even when the words and the minute match;
//   3. the match: same words, within ten minutes, nearest in time;
//   4. a clip longer than one home chunk gets a review id (Redo) but no
//      audio link (Flip works from the text);
//   5. it reads only: no insert, update, delete or upload, and no provider.
//
// The database is an in-memory fake that APPLIES the filters the code asks
// for — so a query that forgot `.eq("user_id", …)` returns the wrong row and
// fails here, rather than passing because a mock was told what to return.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { KEPT_MATCH_WINDOW_MS, pickKeptTurn } from "@/lib/review/kept";

const TOM = "aaaaaaaa-0000-4000-8000-00000000000a";
const LIZ = "bbbbbbbb-0000-4000-8000-00000000000b";
const STRANGER = "cccccccc-0000-4000-8000-00000000000c";

vi.mock("@/lib/authServer", () => ({
  getUserFromRequest: async (req: Request) => {
    const auth = req.headers.get("authorization") ?? "";
    if (auth === "Bearer tom") return { id: TOM, email: ["xdrabbit", "gmail.com"].join("@") };
    if (auth === "Bearer liz") return { id: LIZ, email: ["lizmariett", "gmail.com"].join("@") };
    if (auth === "Bearer stranger") return { id: STRANGER, email: "someone@example.com" };
    return null;
  }
}));

type Row = Record<string, unknown>;
const fake = vi.hoisted(() => ({
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  queries: [] as Array<{ table: string; filters: Array<[string, string, unknown]> }>,
  writes: [] as string[],
  signed: [] as string[]
}));

vi.mock("@/lib/supabaseAdmin", () => {
  function query(table: string) {
    const filters: Array<[string, string, unknown]> = [];
    let max = Infinity;
    const record = { table, filters };
    fake.queries.push(record);
    const run = () => {
      const rows = (fake.tables[table] ?? []).filter((row) =>
        filters.every(([op, col, value]) => {
          const cell = row[col] as string;
          if (op === "eq") return cell === value;
          if (op === "gt") return cell > (value as string);
          if (op === "gte") return cell >= (value as string);
          if (op === "lte") return cell <= (value as string);
          return true;
        })
      );
      return rows.slice(0, max);
    };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (col: string, value: unknown) => (filters.push(["eq", col, value]), builder),
      gt: (col: string, value: unknown) => (filters.push(["gt", col, value]), builder),
      gte: (col: string, value: unknown) => (filters.push(["gte", col, value]), builder),
      lte: (col: string, value: unknown) => (filters.push(["lte", col, value]), builder),
      order: () => builder,
      limit: (n: number) => ((max = n), builder),
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(resolve),
      insert: () => (fake.writes.push(`insert:${table}`), builder),
      update: () => (fake.writes.push(`update:${table}`), builder),
      delete: () => (fake.writes.push(`delete:${table}`), builder),
      upsert: () => (fake.writes.push(`upsert:${table}`), builder)
    };
    return builder;
  }
  return {
    hasServiceRoleKey: true,
    supabaseAdmin: {
      from: (table: string) => query(table),
      storage: {
        from: () => ({
          createSignedUrl: async (path: string) => {
            fake.signed.push(path);
            return { data: { signedUrl: `https://signed.example/${path}` }, error: null };
          },
          upload: async () => (fake.writes.push("upload"), { error: null }),
          remove: async () => (fake.writes.push("remove"), { error: null })
        })
      }
    }
  };
});

const { POST } = await import("@/app/api/review/kept/route");

const HISTORY = "taos_lite_translations";
const REVIEW = "taos_lite_review_turns";
const TOMS_ROW = "11111111-1111-4111-8111-111111111111";
const LIZS_ROW = "22222222-2222-4222-8222-222222222222";
const AT = "2026-12-01T18:30:00.000Z";
const WORDS = "¿Dónde está la estación?";
const FAR_FUTURE = "2099-01-01T00:00:00.000Z";

function kept(over: Row = {}): Row {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    user_id: TOM,
    created_at: "2026-12-01T18:29:57.000Z",
    expires_at: FAR_FUTURE,
    original_text: WORDS,
    audio_path: `${TOM}/44444444.webm`,
    audio_mime: "audio/webm",
    rec_ms: 4200,
    ...over
  };
}

function ask(id: unknown, who?: "tom" | "liz" | "stranger") {
  return POST(
    new NextRequest("http://localhost/api/review/kept", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(who ? { Authorization: `Bearer ${who}` } : {}) },
      body: JSON.stringify({ id })
    })
  );
}

beforeEach(() => {
  fake.tables = {
    [HISTORY]: [
      { id: TOMS_ROW, user_id: TOM, created_at: AT, original_text: WORDS },
      { id: LIZS_ROW, user_id: LIZ, created_at: AT, original_text: WORDS }
    ],
    [REVIEW]: [kept()]
  };
  fake.queries = [];
  fake.writes = [];
  fake.signed = [];
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the door", () => {
  it("401 with no session, and reads nothing", async () => {
    expect((await ask(TOMS_ROW)).status).toBe(401);
    expect(fake.queries).toHaveLength(0);
  });

  it("404 for a signed-in non-founder, and reads nothing", async () => {
    expect((await ask(TOMS_ROW, "stranger")).status).toBe(404);
    expect(fake.queries).toHaveLength(0);
  });

  it("400 for anything that is not a row id", async () => {
    expect((await ask("1 or 1=1", "tom")).status).toBe(400);
    expect((await ask(undefined, "tom")).status).toBe(400);
    expect(fake.queries).toHaveLength(0);
  });
});

describe("ownership", () => {
  it("finds a founder's own kept recording for their own history row", async () => {
    const res = await ask(TOMS_ROW, "tom");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      kept: {
        reviewId: "44444444-4444-4444-8444-444444444444",
        audioUrl: `https://signed.example/${TOM}/44444444.webm`,
        mime: "audio/webm",
        recMs: 4200
      }
    });
  });

  it("pins BOTH reads to the session's user id", async () => {
    await ask(TOMS_ROW, "tom");
    expect(fake.queries.map((q) => q.table)).toEqual([HISTORY, REVIEW]);
    for (const q of fake.queries) {
      expect(q.filters, `${q.table} is not filtered by user`).toContainEqual(["eq", "user_id", TOM]);
    }
    expect(fake.queries[0].filters).toContainEqual(["eq", "id", TOMS_ROW]);
  });

  it("answers 'nothing kept' for another person's history row — and never looks for a clip", async () => {
    // Liz's row, Tom's session. Tom has a kept clip with the same words at
    // the same minute, so a lookup by text alone WOULD have found one.
    const res = await ask(LIZS_ROW, "tom");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ kept: null });
    expect(fake.queries.map((q) => q.table)).toEqual([HISTORY]);
    expect(fake.signed).toHaveLength(0);
  });

  it("never offers another person's clip, even with the same words in the same minute", async () => {
    fake.tables[REVIEW] = [kept({ user_id: LIZ, audio_path: `${LIZ}/x.webm` })];
    const res = await ask(TOMS_ROW, "tom");
    expect(await res.json()).toEqual({ kept: null });
    expect(fake.signed).toHaveLength(0);
  });

  it("is the same answer for an id nobody has", async () => {
    const res = await ask("99999999-9999-4999-8999-999999999999", "tom");
    expect(await res.json()).toEqual({ kept: null });
  });
});

describe("which clip", () => {
  it("ignores an expired clip", async () => {
    fake.tables[REVIEW] = [kept({ expires_at: "2026-01-01T00:00:00.000Z" })];
    expect(await (await ask(TOMS_ROW, "tom")).json()).toEqual({ kept: null });
  });

  it("ignores a clip of different words, and one from another hour", async () => {
    fake.tables[REVIEW] = [kept({ original_text: "Otra cosa." }), kept({ created_at: "2026-12-01T16:00:00.000Z" })];
    expect(await (await ask(TOMS_ROW, "tom")).json()).toEqual({ kept: null });
  });

  it("gives a long clip a review id for Redo but no audio link for Flip", async () => {
    fake.tables[REVIEW] = [kept({ rec_ms: 540000 })];
    const body = (await (await ask(TOMS_ROW, "tom")).json()) as { kept: { reviewId: string; audioUrl: string | null } };
    expect(body.kept.reviewId).toBe("44444444-4444-4444-8444-444444444444");
    expect(body.kept.audioUrl).toBeNull();
    expect(fake.signed).toHaveLength(0);
  });

  it("writes nothing, anywhere", async () => {
    await ask(TOMS_ROW, "tom");
    await ask(LIZS_ROW, "tom");
    expect(fake.writes).toEqual([]);
  });

  it("logs counts, never words or ids", async () => {
    await ask(TOMS_ROW, "tom");
    const lines = (console.log as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => String(c[0]));
    expect(lines).toContain("[taos-review] kept_lookup found=1 audio=1");
    for (const line of lines) {
      expect(line).not.toContain("estación");
      expect(line).not.toContain(TOMS_ROW);
      expect(line).not.toContain(TOM);
    }
  });
});

describe("pickKeptTurn", () => {
  const history = { id: "h", created_at: AT, original_text: WORDS };
  const cand = (id: string, created_at: string, original_text = WORDS) => ({
    id,
    created_at,
    original_text,
    audio_path: `p/${id}`,
    audio_mime: null,
    rec_ms: 1000
  });

  it("takes the nearest in time when the same sentence was said twice", () => {
    const picked = pickKeptTurn(history, [
      cand("early", "2026-12-01T18:24:00.000Z"),
      cand("near", "2026-12-01T18:29:58.000Z"),
      cand("late", "2026-12-01T18:35:00.000Z")
    ]);
    expect(picked?.id).toBe("near");
  });

  it("accepts a clip on either side of the row, up to the window and no further", () => {
    const at = Date.parse(AT);
    const edge = new Date(at + KEPT_MATCH_WINDOW_MS).toISOString();
    const past = new Date(at + KEPT_MATCH_WINDOW_MS + 1).toISOString();
    expect(pickKeptTurn(history, [cand("edge", edge)])?.id).toBe("edge");
    expect(pickKeptTurn(history, [cand("past", past)])).toBeNull();
  });

  it("compares the words the review row keeps: surrounding space aside, exactly", () => {
    expect(pickKeptTurn(history, [cand("a", AT, `  ${WORDS}\n`)])?.id).toBe("a");
    expect(pickKeptTurn(history, [cand("b", AT, WORDS.toLowerCase())])).toBeNull();
    // A very long turn: the review row holds the first 16,000 characters.
    const long = "palabra ".repeat(3000);
    expect(pickKeptTurn({ ...history, original_text: long }, [cand("c", AT, long.slice(0, 16000))])?.id).toBe("c");
  });

  it("never matches an empty transcript", () => {
    expect(pickKeptTurn({ ...history, original_text: "  " }, [cand("d", AT, "")])).toBeNull();
  });
});

describe("the route, by source", () => {
  const route = readFileSync(new URL("../app/api/review/kept/route.ts", import.meta.url), "utf8");

  it("goes through the review door first and takes the user from it", () => {
    expect(route.indexOf("guardReview(req)")).toBeGreaterThan(-1);
    expect(route.indexOf("guardReview(req)")).toBeLessThan(route.indexOf("req.json()"));
    expect(route).toContain("findKeptTurn(guard.user.id, body.id)");
  });

  it("calls no provider", () => {
    expect(route).not.toMatch(/openai|elevenlabs|fish\.audio|chatCompletion|transcribeAudio|API_KEY/i);
  });
});
