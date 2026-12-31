import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getUserFromRequest } from "@/lib/authServer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Next 14's Data Cache would otherwise replay the first answer forever
// (lib/noStoreFetch.ts): a stale download link, a stale sign-in check.
const calls: RequestInit[] = [];

describe("server-side Supabase requests are never cached", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal("fetch", async (_input: unknown, init?: RequestInit) => {
      calls.push(init ?? {});
      return new Response(JSON.stringify({ signedURL: "/x?token=t", id: "u" }), {
        headers: { "content-type": "application/json" }
      });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("signing a Storage link", async () => {
    await supabaseAdmin.storage.from("mac-app").createSignedUrl("a.zip", 300);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method: "POST", cache: "no-store" });
  });

  it("reading a table", async () => {
    await supabaseAdmin.from("profiles").select("id");
    expect(calls).toHaveLength(1);
    expect(calls[0].cache).toBe("no-store");
  });

  it("checking who is signed in", async () => {
    await getUserFromRequest(new Request("https://x/", { headers: { authorization: "Bearer t" } }));
    expect(calls).toHaveLength(1);
    expect(calls[0].cache).toBe("no-store");
  });
});
