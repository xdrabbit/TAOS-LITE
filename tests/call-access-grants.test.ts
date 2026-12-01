// Founder-granted, revocable /call access for a client account
// (Tom, 2026-12-01), proved against the real route handlers.
//
// Same method as tests/call-gating.test.ts: only auth and the database are
// stood in for. The grant STORE is replaced with rows in memory, so every
// rule that decides whether a row counts — revoked, expired, whose address —
// runs for real in lib/call/grants.ts, on a clock this file controls.
//
// The assertions that matter are the refusals, and for the route that spends
// money a refusal has two halves: 404, and OpenAI never called.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const FOUNDER = { id: "11111111-1111-4111-8111-111111111111", email: "lizmariett@gmail.com" };
const CLIENT = { id: "22222222-2222-4222-8222-222222222222", email: "ana.cliente@example.com" };
const STRANGER = { id: "33333333-3333-4333-8333-333333333333", email: "someone@example.com" };

let caller: { id: string; email: string } | null = null;

vi.mock("@/lib/authServer", () => ({
  getUserFromRequest: async (req: Request) => {
    const header = req.headers.get("authorization") ?? "";
    return header.startsWith("Bearer ") && caller ? caller : null;
  }
}));

interface Row {
  id: string;
  email: string;
  granted_by: string;
  label: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
}

const db = vi.hoisted(() => ({
  rows: [] as Row[],
  /** null = the migration has not been applied. */
  tableExists: true,
  accountExists: true as boolean | null,
  reads: 0,
  seq: 0
}));

vi.mock("@/lib/call/grantStore", () => ({
  GRANTS_TABLE: "call_access_grants",
  supabaseGrantStore: {
    async unrevokedFor(email: string) {
      db.reads += 1;
      if (!db.tableExists) return [];
      return db.rows.filter((r) => r.email === email && r.revoked_at === null);
    },
    async listUnrevoked() {
      db.reads += 1;
      if (!db.tableExists) return null;
      return db.rows.filter((r) => r.revoked_at === null);
    },
    async create(grant: { email: string; grantedBy: string; label: string | null; expiresAt: string }) {
      if (!db.tableExists) return null;
      db.seq += 1;
      const row: Row = {
        id: `00000000-0000-4000-8000-${String(db.seq).padStart(12, "0")}`,
        email: grant.email,
        granted_by: grant.grantedBy,
        label: grant.label,
        created_at: new Date().toISOString(),
        expires_at: grant.expiresAt,
        revoked_at: null
      };
      db.rows.push(row);
      return row;
    },
    async revoke(id: string, at: string) {
      const row = db.rows.find((r) => r.id === id && r.revoked_at === null);
      if (!row) return null;
      row.revoked_at = at;
      return row;
    },
    async revokeAllFor(email: string, at: string) {
      if (!db.tableExists) return false;
      for (const r of db.rows) if (r.email === email && r.revoked_at === null) r.revoked_at = at;
      return true;
    },
    async accountExists() {
      return db.accountExists;
    }
  }
}));

function seed(email: string, opts: { hours?: number; revoked?: boolean } = {}): Row {
  db.seq += 1;
  const row: Row = {
    id: `00000000-0000-4000-8000-${String(db.seq).padStart(12, "0")}`,
    email,
    granted_by: FOUNDER.id,
    label: null,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + (opts.hours ?? 24) * 3_600_000).toISOString(),
    revoked_at: opts.revoked ? new Date().toISOString() : null
  };
  db.rows.push(row);
  return row;
}

// Stands in for OpenAI (and Cloudflare). Called for someone without access,
// the gate leaks.
const fetchSpy = vi.fn(
  async () =>
    new Response(JSON.stringify({ value: "ek_test_secret" }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
);

const ORIGINAL_FETCH = globalThis.fetch;
const ENV_KEYS = [
  "OPENAI_API_KEY",
  "NEXT_PUBLIC_ENABLE_CALL",
  "CALL_ALLOWLIST_EMAILS",
  "NEXT_PUBLIC_FOUNDER_EMAILS",
  "CLOUDFLARE_TURN_KEY_ID",
  "CLOUDFLARE_TURN_API_TOKEN"
] as const;
const ORIGINAL_ENV = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
let infoSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  caller = null;
  db.rows = [];
  db.tableExists = true;
  db.accountExists = true;
  db.reads = 0;
  db.seq = 0;
  fetchSpy.mockClear();
  globalThis.fetch = fetchSpy as unknown as typeof fetch;
  for (const key of ENV_KEYS) delete process.env[key];
  process.env.OPENAI_API_KEY = "sk-test";
  infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
  for (const key of ENV_KEYS) {
    const value = ORIGINAL_ENV[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetModules();
});

type Handler = (req: NextRequest) => Promise<Response>;

function post(path: string, body: unknown = {}, signedIn = true): NextRequest {
  return new NextRequest(`https://taoslite.com${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(signedIn ? { Authorization: "Bearer tok" } : {})
    },
    body: JSON.stringify(body)
  });
}

const CALL_ROUTES = ["access", "realtime", "ice", "relay-status", "usage", "lag"] as const;

async function callRoute(name: (typeof CALL_ROUTES)[number]): Promise<Handler> {
  const load: Record<(typeof CALL_ROUTES)[number], () => Promise<{ POST: Handler }>> = {
    access: () => import("@/app/api/call/access/route"),
    realtime: () => import("@/app/api/call/realtime/route"),
    ice: () => import("@/app/api/call/ice/route"),
    "relay-status": () => import("@/app/api/call/relay-status/route"),
    usage: () => import("@/app/api/call/usage/route"),
    lag: () => import("@/app/api/call/lag/route")
  };
  return (await load[name]()).POST;
}

async function mint(): Promise<Response> {
  return (await callRoute("realtime"))(post("/api/call/realtime", { source: "es", target: "en" }));
}

async function grantsRoute() {
  return (await import("@/app/api/call/grants/route")) as {
    GET: Handler;
    POST: Handler;
    DELETE: Handler;
  };
}

function grantsRequest(method: "GET" | "DELETE", query = "", signedIn = true): NextRequest {
  return new NextRequest(`https://taoslite.com/api/call/grants${query}`, {
    method,
    headers: signedIn ? { Authorization: "Bearer tok" } : {}
  });
}

describe("a granted client account on POST /api/call/realtime", () => {
  it("is let in on an active grant, and a session is minted", async () => {
    seed(CLIENT.email);
    caller = CLIENT;
    const res = await mint();
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("matches the address whatever case the session carries it in", async () => {
    seed(CLIENT.email);
    caller = { ...CLIENT, email: "Ana.Cliente@Example.com" };
    expect((await mint()).status).toBe(200);
  });

  it("is refused once the grant is REVOKED — 404, and OpenAI is never called", async () => {
    seed(CLIENT.email, { revoked: true });
    caller = CLIENT;
    const res = await mint();
    expect(res.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is refused once the grant has EXPIRED", async () => {
    seed(CLIENT.email, { hours: 2 });
    caller = CLIENT;
    expect((await mint()).status).toBe(200);

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 2 * 3_600_000 + 1000);
    fetchSpy.mockClear();
    const res = await mint();
    expect(res.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses a grant whose expiry does not parse, rather than reading it as forever", async () => {
    const row = seed(CLIENT.email);
    row.expires_at = "infinity";
    caller = CLIENT;
    expect((await mint()).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is somebody else's grant to everyone else", async () => {
    seed(CLIENT.email);
    caller = STRANGER;
    expect((await mint()).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is refused signed out, even with a grant on file", async () => {
    seed(CLIENT.email);
    caller = CLIENT;
    const POST = await callRoute("realtime");
    const res = await POST(post("/api/call/realtime", {}, false));
    expect(res.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fails closed when the table is not there yet", async () => {
    seed(CLIENT.email);
    db.tableExists = false;
    caller = CLIENT;
    expect((await mint()).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("takes effect on the very next check when a founder revokes", async () => {
    const row = seed(CLIENT.email);
    caller = CLIENT;
    expect((await mint()).status).toBe(200);

    caller = FOUNDER;
    const { DELETE } = await grantsRoute();
    expect((await DELETE(grantsRequest("DELETE", `?id=${row.id}`))).status).toBe(204);

    caller = CLIENT;
    fetchSpy.mockClear();
    expect((await mint()).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
    // …and the page gate's 30-second re-ask gets the same answer, which is
    // what ends a call that was already up.
    const access = await (await callRoute("access"))(post("/api/call/access"));
    expect(access.status).toBe(404);
  });
});

describe("every server-side /call gate reads the same grant", () => {
  it("lets the granted client through all six", async () => {
    seed(CLIENT.email);
    caller = CLIENT;
    for (const name of CALL_ROUTES) {
      const res = await (await callRoute(name))(post(`/api/call/${name}`));
      expect(res.status, name).not.toBe(404);
      expect(res.status, name).toBeLessThan(400);
    }
  });

  it("shuts all six with no grant, a revoked one, or an expired one", async () => {
    caller = CLIENT;
    for (const state of ["none", "revoked", "expired"] as const) {
      db.rows = [];
      if (state === "revoked") seed(CLIENT.email, { revoked: true });
      if (state === "expired") seed(CLIENT.email, { hours: -1 });
      for (const name of CALL_ROUTES) {
        fetchSpy.mockClear();
        const res = await (await callRoute(name))(post(`/api/call/${name}`));
        expect(res.status, `${state} ${name}`).toBe(404);
        expect(fetchSpy, `${state} ${name}`).not.toHaveBeenCalled();
      }
    }
  });

  it("is asked by every route under app/api/call that asks callVisibleTo", () => {
    // A seventh /call route that copies the old one-line gate would let
    // founders in and silently leave granted clients out of half a call.
    const dir = join(__dirname, "..", "app", "api", "call");
    for (const name of readdirSync(dir)) {
      if (name === "grants") continue;
      const src = readFileSync(join(dir, name, "route.ts"), "utf8");
      expect(src, name).toContain("callVisibleTo(email)");
      expect(src, name).toMatch(/!callVisibleTo\(email\) && !\(await callGrantAllows\(email, "/);
    }
  });

  it("keeps guardSpend ahead of the gate on the routes that had it", () => {
    for (const name of ["realtime", "ice", "relay-status", "usage", "lag"]) {
      const src = readFileSync(
        join(__dirname, "..", "app", "api", "call", name, "route.ts"),
        "utf8"
      );
      const guard = src.indexOf("await guardSpend(req)");
      const gate = src.indexOf("callGrantAllows(email");
      expect(guard, name).toBeGreaterThan(-1);
      expect(gate, name).toBeGreaterThan(guard);
    }
  });
});

describe("the people who already had /call are unaffected", () => {
  it("founders get in without the grants table being read at all", async () => {
    caller = FOUNDER;
    for (const name of CALL_ROUTES) {
      const res = await (await callRoute(name))(post(`/api/call/${name}`));
      expect(res.status, name).toBeLessThan(400);
    }
    expect(db.reads).toBe(0);
  });

  it("founders get in when the table is missing", async () => {
    db.tableExists = false;
    caller = { id: "t", email: "xdrabbit@gmail.com" };
    expect((await mint()).status).toBe(200);
  });

  it("the env allowlist still works, and does not read the table either", async () => {
    process.env.CALL_ALLOWLIST_EMAILS = "pair@example.com";
    caller = { id: "p", email: "pair@example.com" };
    expect((await mint()).status).toBe(200);
    expect((await (await callRoute("access"))(post("/api/call/access"))).status).toBe(204);
    expect(db.reads).toBe(0);
  });

  it("an address on neither list and with no grant is still a 404", async () => {
    process.env.CALL_ALLOWLIST_EMAILS = "pair@example.com";
    caller = STRANGER;
    expect((await mint()).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("a grant is /call and nothing else", () => {
  it("makes nobody a founder, and opens no other held-back screen", async () => {
    seed(CLIENT.email);
    const { isFounder, fastVisibleTo, dictateVisibleTo, callVisibleTo } = await import(
      "@/lib/release"
    );
    expect(isFounder(CLIENT.email)).toBe(false);
    expect(fastVisibleTo(CLIENT.email)).toBe(false);
    expect(dictateVisibleTo(CLIENT.email)).toBe(false);
    // The browser-side question stays false too: no nav pill, same as an
    // allowlisted pair. They arrive by URL or a room link.
    expect(callVisibleTo(CLIENT.email)).toBe(false);
  });

  it("is read by nothing outside app/api/call", () => {
    // If a meter, a paywall or another gate ever imports the grant check,
    // "they get /call only" has stopped being true. Walk the source.
    const root = join(__dirname, "..");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name.startsWith(".")) continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(name)) {
          const rel = full.slice(root.length + 1);
          if (rel.startsWith(join("app", "api", "call"))) continue;
          if (rel === join("lib", "call", "grants.ts")) continue;
          const src = readFileSync(full, "utf8");
          if (/from "@\/lib\/call\/(grants|grantStore)"/.test(src)) offenders.push(rel);
        }
      }
    };
    for (const top of ["app", "lib", "components"]) walk(join(root, top));
    expect(offenders).toEqual([]);
  });
});

describe("GET/POST/DELETE /api/call/grants — founders only", () => {
  it("is a 404 for a non-founder on every verb, and writes nothing", async () => {
    const existing = seed("other@example.com");
    const { GET, POST, DELETE } = await grantsRoute();
    for (const who of [STRANGER, null]) {
      caller = who;
      expect((await GET(grantsRequest("GET", "", who !== null))).status).toBe(404);
      expect(
        (await POST(post("/api/call/grants", { email: "me@example.com" }, who !== null))).status
      ).toBe(404);
      expect(
        (await DELETE(grantsRequest("DELETE", `?id=${existing.id}`, who !== null))).status
      ).toBe(404);
    }
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].revoked_at).toBeNull();
  });

  it("is a 404 for a client who HOLDS a grant — access is not the power to grant it", async () => {
    const own = seed(CLIENT.email);
    caller = CLIENT;
    const { GET, POST, DELETE } = await grantsRoute();
    const listed = await GET(grantsRequest("GET"));
    expect(listed.status).toBe(404);
    expect(await listed.text()).not.toContain(CLIENT.email);
    expect((await POST(post("/api/call/grants", { email: "friend@example.com" }))).status).toBe(404);
    expect((await DELETE(grantsRequest("DELETE", `?id=${own.id}`))).status).toBe(404);
    expect(db.rows).toHaveLength(1);
  });

  it("is a 404 for an env-allowlisted test pair too", async () => {
    process.env.CALL_ALLOWLIST_EMAILS = "pair@example.com";
    caller = { id: "p", email: "pair@example.com" };
    const { GET, POST } = await grantsRoute();
    expect((await GET(grantsRequest("GET"))).status).toBe(404);
    expect((await POST(post("/api/call/grants", { email: "x@example.com" }))).status).toBe(404);
    expect(db.rows).toHaveLength(0);
  });

  it("lets a founder grant: 24 hours by default, lowercased, labelled", async () => {
    caller = FOUNDER;
    const { POST } = await grantsRoute();
    const before = Date.now();
    const res = await POST(
      post("/api/call/grants", { email: "  Ana.Cliente@Example.com ", label: " Ana, Lisbon " })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { grant: { email: string; label: string; expiresAt: string } };
    expect(body.grant.email).toBe(CLIENT.email);
    expect(body.grant.label).toBe("Ana, Lisbon");
    const ms = Date.parse(body.grant.expiresAt) - before;
    expect(ms).toBeGreaterThan(24 * 3_600_000 - 5000);
    expect(ms).toBeLessThan(24 * 3_600_000 + 5000);
    expect(db.rows[0].granted_by).toBe(FOUNDER.id);

    caller = CLIENT;
    expect((await mint()).status).toBe(200);
  });

  it("offers 2 h, 24 h and 7 d, and treats anything else as 24 h", async () => {
    caller = FOUNDER;
    const { POST } = await grantsRoute();
    const hoursFor = async (hours: unknown) => {
      const before = Date.now();
      const res = await POST(post("/api/call/grants", { email: CLIENT.email, hours }));
      const body = (await res.json()) as { grant: { expiresAt: string } };
      return Math.round((Date.parse(body.grant.expiresAt) - before) / 3_600_000);
    };
    expect(await hoursFor(2)).toBe(2);
    expect(await hoursFor(24)).toBe(24);
    expect(await hoursFor(168)).toBe(168);
    expect(await hoursFor(100000)).toBe(24);
    expect(await hoursFor("forever")).toBe(24);
  });

  it("refuses anything that is not ONE address", async () => {
    caller = FOUNDER;
    const { POST } = await grantsRoute();
    for (const email of ["", "*", "all", "@example.com", "a@b.com, c@d.com", "not-an-email", 7]) {
      const res = await POST(post("/api/call/grants", { email }));
      expect(res.status, String(email)).toBe(400);
    }
    expect(db.rows).toHaveLength(0);
  });

  it("grants to an address with no account yet, and says so", async () => {
    db.accountExists = false;
    caller = FOUNDER;
    const { POST } = await grantsRoute();
    const res = await POST(post("/api/call/grants", { email: "new.person@example.com" }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { hasAccount: boolean }).hasAccount).toBe(false);

    // …and it applies the moment that person signs up with the address.
    caller = { id: "new", email: "new.person@example.com" };
    expect((await mint()).status).toBe(200);
  });

  it("replaces an earlier grant to the same address instead of stacking", async () => {
    caller = FOUNDER;
    const { POST, GET } = await grantsRoute();
    await POST(post("/api/call/grants", { email: CLIENT.email, hours: 168 }));
    await POST(post("/api/call/grants", { email: CLIENT.email, hours: 2 }));
    const body = (await (await GET(grantsRequest("GET"))).json()) as {
      grants: { email: string; expiresAt: string }[];
    };
    expect(body.grants).toHaveLength(1);
    // Revoking the one line on screen must leave nothing behind it.
    expect(Date.parse(body.grants[0].expiresAt) - Date.now()).toBeLessThan(3 * 3_600_000);
  });

  it("lists only what is live: not the revoked, not the expired", async () => {
    seed("live@example.com");
    seed("gone@example.com", { revoked: true });
    seed("old@example.com", { hours: -1 });
    caller = FOUNDER;
    const { GET } = await grantsRoute();
    const body = (await (await GET(grantsRequest("GET"))).json()) as {
      available: boolean;
      grants: { email: string }[];
    };
    expect(body.available).toBe(true);
    expect(body.grants.map((g) => g.email)).toEqual(["live@example.com"]);
  });

  it("revoke: 204 once, 404 for an id that is already revoked or was never real", async () => {
    const row = seed(CLIENT.email);
    caller = FOUNDER;
    const { DELETE } = await grantsRoute();
    expect((await DELETE(grantsRequest("DELETE", `?id=${row.id}`))).status).toBe(204);
    expect((await DELETE(grantsRequest("DELETE", `?id=${row.id}`))).status).toBe(404);
    expect((await DELETE(grantsRequest("DELETE", "?id=nope"))).status).toBe(404);
    expect((await DELETE(grantsRequest("DELETE"))).status).toBe(404);
  });

  it("says the table is missing rather than showing an empty list", async () => {
    db.tableExists = false;
    caller = FOUNDER;
    const { GET, POST } = await grantsRoute();
    const listed = (await (await GET(grantsRequest("GET"))).json()) as { available: boolean };
    expect(listed.available).toBe(false);
    expect((await POST(post("/api/call/grants", { email: CLIENT.email }))).status).toBe(503);
  });
});

describe("the log lines: grant, use, revoke — by grant id, never by address", () => {
  it("writes all three, and no line carries an email address", async () => {
    caller = FOUNDER;
    const { POST, DELETE } = await grantsRoute();
    const created = (await (
      await POST(post("/api/call/grants", { email: CLIENT.email, label: "Ana" }))
    ).json()) as { grant: { id: string } };
    const id = created.grant.id;

    caller = CLIENT;
    await mint();
    await (await callRoute("ice"))(post("/api/call/ice"));
    await (await callRoute("access"))(post("/api/call/access"));

    caller = FOUNDER;
    await DELETE(grantsRequest("DELETE", `?id=${id}`));

    const logged = infoSpy.mock.calls as unknown[][];
    const lines = logged
      .map((args) => String(args[0]))
      .filter((line) => line.startsWith("[taos-call-grant]"));
    expect(lines).toEqual([
      `[taos-call-grant] grant grant=${id} hours=24 by=${FOUNDER.id}`,
      `[taos-call-grant] use grant=${id} route=realtime`,
      `[taos-call-grant] use grant=${id} route=ice`,
      `[taos-call-grant] revoke grant=${id} by=${FOUNDER.id}`
    ]);

    const everything = logged.map((args) => args.map(String).join(" ")).join("\n");
    expect(everything).not.toContain("@");
    expect(everything).not.toContain("Ana");
  });
});

describe("the migration", () => {
  const sql = readFileSync(
    join(__dirname, "..", "supabase", "migrations", "20261201_call_access_grants.sql"),
    "utf8"
  )
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  it("turns RLS on and writes no policy: service role only", () => {
    expect(sql).toContain("alter table public.call_access_grants enable row level security");
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).toContain("revoke all on public.call_access_grants from anon, authenticated");
  });

  it("defaults a grant to 24 hours and keeps the address lowercased", () => {
    expect(sql).toContain("default (now() + interval '24 hours')");
    expect(sql).toContain("email = lower(btrim(email))");
  });

  it("keeps the account lookup away from the browser's roles", () => {
    expect(sql).toContain(
      "revoke all on function public.call_grant_account_exists(text) from public, anon, authenticated"
    );
    expect(sql).toContain("to service_role");
  });
});

describe("the founder panel and the server agree", () => {
  it("offers exactly the durations the server accepts", async () => {
    const { GRANT_HOURS, DEFAULT_GRANT_HOURS } = await import("@/lib/call/grants");
    const src = readFileSync(
      join(__dirname, "..", "components", "call", "CallAccessGrants.tsx"),
      "utf8"
    );
    expect(src).toContain(`const DURATIONS = [${GRANT_HOURS.join(", ")}] as const;`);
    expect(src).toContain(`const DEFAULT_HOURS = ${DEFAULT_GRANT_HOURS};`);
    expect([...GRANT_HOURS]).toEqual([2, 24, 168]);
  });

  it("hands the client a message in English AND Spanish with both links", async () => {
    const { grantInviteMessage } = await import("@/lib/call/grantInvite");
    const msg = grantInviteMessage("https://taoslite.com/", CLIENT.email);
    for (const half of [msg.en, msg.es]) {
      expect(half).toContain("https://taoslite.com ");
      expect(half).toContain("https://taoslite.com/call");
      expect(half).toContain(CLIENT.email);
    }
    expect(msg.es).toContain("llamada traducida");
    expect(msg.both).toBe(`${msg.en}\n\n${msg.es}`);
  });
});
