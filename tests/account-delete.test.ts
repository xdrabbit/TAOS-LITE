import { describe, expect, it, vi, beforeEach } from "vitest";
import { AccountDeleteError, deleteAccount, type AccountDeps } from "@/lib/account/deleteAccount";

function fakeDeps(over: Partial<AccountDeps> = {}) {
  const log: string[] = [];
  const deps: AccountDeps = {
    subscription: async () => ({ id: "sub_1", status: "active" }),
    cancelSubscription: async (id) => void log.push(`cancel ${id}`),
    listFolder: async (bucket, folder) =>
      ((<Record<string, string[]>>{
        "review-audio:u1": ["u1/a.webm", "u1/b.webm"],
        "review-audio:u1/parts": ["u1/parts/c.0.webm"],
        "video-uploads:u1": [],
        "chat-voice:t1": ["t1/v.m4a"],
        "chat-voice:t2": []
      })[`${bucket}:${folder}`] ?? []),
    removeObjects: async (bucket, paths) => void log.push(`rm ${bucket} ${paths.join(",")}`),
    soloChatThreadIds: async () => ["t1", "t2"],
    walkiePaths: async () => ["room/x.rec.webm"],
    deleteEmailRows: async (email) => void log.push(`email ${email}`),
    deleteAuthUser: async (id) => void log.push(`auth ${id}`),
    ...over
  };
  return { deps, log };
}

const user = { id: "u1", email: "someone@example.com" };

describe("deleteAccount", () => {
  it("cancels billing, removes every file, the email rows, then the account — in that order", async () => {
    const { deps, log } = fakeDeps();
    const r = await deleteAccount(user, deps);
    expect(log).toEqual([
      "cancel sub_1",
      "rm review-audio u1/a.webm,u1/b.webm",
      "rm review-audio u1/parts/c.0.webm",
      "rm chat-voice t1/v.m4a",
      "rm walkie-audio room/x.rec.webm",
      "email someone@example.com",
      "auth u1"
    ]);
    expect(r).toEqual({ subscriptionCanceled: true, objectsRemoved: 5 });
  });

  it("leaves an already-canceled subscription alone", async () => {
    const { deps, log } = fakeDeps({ subscription: async () => ({ id: "sub_1", status: "canceled" }) });
    await deleteAccount(user, deps);
    expect(log.some((l) => l.startsWith("cancel"))).toBe(false);
  });

  it("never deletes the account if Stripe fails (so it's never deleted while still billing)", async () => {
    const { deps, log } = fakeDeps({ cancelSubscription: async () => Promise.reject(new Error("stripe down")) });
    await expect(deleteAccount(user, deps)).rejects.toMatchObject({ step: "stripe" });
    expect(log.some((l) => l.startsWith("auth"))).toBe(false);
  });

  it("never deletes the account if a file can't be removed (no orphaned audio)", async () => {
    const { deps, log } = fakeDeps({ removeObjects: async () => Promise.reject(new Error("storage")) });
    const err = await deleteAccount(user, deps).catch((e) => e);
    expect(err).toBeInstanceOf(AccountDeleteError);
    expect(err.step).toBe("storage");
    expect(log.some((l) => l.startsWith("auth"))).toBe(false);
  });

  it("skips the email tables when the account has no email", async () => {
    const { deps, log } = fakeDeps();
    await deleteAccount({ id: "u1", email: null }, deps);
    expect(log.some((l) => l.startsWith("email"))).toBe(false);
    expect(log.at(-1)).toBe("auth u1");
  });
});

// ── The route's refusals ────────────────────────────────────────────────────
let routeUser: { id: string; email?: string } | null = null;
const deleted: string[] = [];
vi.mock("@/lib/authServer", () => ({ getUserFromRequest: async () => routeUser }));
vi.mock("@/lib/supabaseAdmin", () => ({ hasServiceRoleKey: true, supabaseAdmin: {} }));
vi.mock("@/lib/stripe", () => ({ stripe: {} }));
vi.mock("@/lib/account/deps", () => ({
  accountDeps: {
    subscription: async () => ({ id: null, status: null }),
    cancelSubscription: async () => {},
    listFolder: async () => [],
    removeObjects: async () => {},
    soloChatThreadIds: async () => [],
    walkiePaths: async () => [],
    deleteEmailRows: async () => {},
    deleteAuthUser: async (id: string) => void deleted.push(id)
  }
}));

describe("POST /api/account/delete", () => {
  beforeEach(() => {
    deleted.length = 0;
  });
  const call = async (body: unknown) => {
    const { POST } = await import("@/app/api/account/delete/route");
    return POST(
      new Request("https://x/api/account/delete", { method: "POST", body: JSON.stringify(body) }) as never
    );
  };

  it("401 signed out", async () => {
    routeUser = null;
    expect((await call({ confirm: "DELETE" })).status).toBe(401);
  });

  it("400 without the explicit confirmation", async () => {
    routeUser = { id: "u9", email: "a@b.co" };
    expect((await call({})).status).toBe(400);
    expect((await call({ confirm: true })).status).toBe(400);
    expect(deleted).toEqual([]);
  });

  it("403 for the shared passcode account and for founders", async () => {
    routeUser = { id: "s", email: "taos@ritualstack.io" };
    expect((await call({ confirm: "DELETE" })).status).toBe(403);
    routeUser = { id: "f", email: "xdrabbit@gmail.com" };
    expect((await call({ confirm: "DELETE" })).status).toBe(403);
    expect(deleted).toEqual([]);
  });

  it("deletes an ordinary account", async () => {
    routeUser = { id: "u9", email: "a@b.co" };
    const res = await call({ confirm: "DELETE" });
    expect(res.status).toBe(200);
    expect(deleted).toEqual(["u9"]);
  });
});
