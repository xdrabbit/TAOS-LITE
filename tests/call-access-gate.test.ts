// @vitest-environment jsdom
//
// The /call page gate, rendered, for the people the browser cannot recognise.
//
// CALL_ALLOWLIST_EMAILS is server-only (lib/release.ts), so an outside test
// pair's browser has no way to know its owner is allowed. FounderGate asks
// /api/call/access instead. What this file pins is the behaviour around that
// question, not the question: founders never wait on it, a "no" or a network
// failure bounces home (fail closed), and — the one that would hurt on a real
// call — Supabase's hourly token refresh does not re-ask and unmount a /call
// that is mid-conversation.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";

type Listener = (event: string, session: unknown) => void;
let currentSession: unknown = null;
let listener: Listener | null = null;
const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: currentSession } }),
      onAuthStateChange: (cb: Listener) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      }
    }
  }
}));

function session(email: string, token = "tok-1", id = "user-1") {
  return { access_token: token, user: { id, email } };
}

const fetchSpy = vi.fn();
const ORIGINAL_FETCH = globalThis.fetch;

beforeEach(() => {
  currentSession = null;
  listener = null;
  replace.mockClear();
  fetchSpy.mockReset();
  globalThis.fetch = fetchSpy as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = ORIGINAL_FETCH;
});

async function renderGate(props: Record<string, unknown>) {
  const { FounderGate } = await import("@/components/FounderGate");
  return render(
    createElement(FounderGate, props as never, createElement("div", null, "CALL SCREEN"))
  );
}

describe("FounderGate with accessCheck (the /call page)", () => {
  it("lets a founder straight in without asking the server", async () => {
    currentSession = session("xdrabbit@gmail.com");
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    expect(await screen.findByText("CALL SCREEN")).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("lets a listed test pair in when the server says 204, sending the token", async () => {
    currentSession = session("ana@example.com");
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    expect(await screen.findByText("CALL SCREEN")).toBeTruthy();
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/call/access");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("bounces an unlisted person home on a 404", async () => {
    currentSession = session("customer@example.com");
    fetchSpy.mockResolvedValue(new Response(null, { status: 404 }));
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(screen.queryByText("CALL SCREEN")).toBeNull();
  });

  it("FAILS CLOSED when the check cannot be reached", async () => {
    currentSession = session("ana@example.com");
    fetchSpy.mockRejectedValue(new TypeError("Load failed"));
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(screen.queryByText("CALL SCREEN")).toBeNull();
  });

  it("does not bounce while the server is still answering", async () => {
    currentSession = session("ana@example.com");
    let answer: (r: Response) => void = () => {};
    fetchSpy.mockReturnValue(new Promise<Response>((resolve) => (answer = resolve)));
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText("Loading…")).toBeTruthy();
    await act(async () => answer(new Response(null, { status: 204 })));
    expect(await screen.findByText("CALL SCREEN")).toBeTruthy();
  });

  it("signed out: bounced, and the server is never asked", async () => {
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a token refresh mid-call neither re-asks nor unmounts the call", async () => {
    currentSession = session("ana@example.com", "tok-1");
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    await renderGate({ deny: "home", accessCheck: "/api/call/access" });
    expect(await screen.findByText("CALL SCREEN")).toBeTruthy();
    const asked = fetchSpy.mock.calls.length;

    await act(async () => listener?.("TOKEN_REFRESHED", session("ana@example.com", "tok-2")));
    expect(screen.getByText("CALL SCREEN")).toBeTruthy();
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(fetchSpy.mock.calls.length).toBe(asked);
  });
});

describe("FounderGate with recheckMs (a founder's grant can end mid-call)", () => {
  // lib/call/grants.ts: a client account a founder granted /call to. The
  // grant can be revoked, or run out, while the call it opened is still up.
  // The gate re-asks; a definite 404 closes it, which unmounts CallShell, and
  // CallShell's unmount cleanup is what hangs up.
  afterEach(() => vi.useRealTimers());

  // Only the interval is faked, and BEFORE the render: the gate registers its
  // re-ask the moment the first answer lands, and testing-library's own
  // waiting needs real timeouts.
  async function open(email: string) {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    currentSession = session(email);
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    await renderGate({ deny: "home", accessCheck: "/api/call/access", recheckMs: 30_000 });
    expect(await screen.findByText("CALL SCREEN")).toBeTruthy();
  }
  const letIn = () => open("ana@example.com");

  it("re-asks on the interval and stays open while the answer is still yes", async () => {
    await letIn();
    const asked = fetchSpy.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(fetchSpy.mock.calls.length).toBe(asked + 2);
    expect(screen.getByText("CALL SCREEN")).toBeTruthy();
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("closes and bounces home within one interval of a revoke", async () => {
    await letIn();
    fetchSpy.mockResolvedValue(new Response(null, { status: 404 }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_500);
    });
    expect(screen.queryByText("CALL SCREEN")).toBeNull();
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("does NOT drop the call when a re-ask cannot reach the server", async () => {
    await letIn();
    fetchSpy.mockRejectedValue(new TypeError("Load failed"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(95_000);
    });
    expect(screen.getByText("CALL SCREEN")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not drop the call on a server error either — only a definite no", async () => {
    await letIn();
    fetchSpy.mockResolvedValue(new Response(null, { status: 500 }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(65_000);
    });
    expect(screen.getByText("CALL SCREEN")).toBeTruthy();
  });

  it("never asks about a founder, on the interval or otherwise", async () => {
    await open("lizmariett@gmail.com");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is what /call passes", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const page = readFileSync(join(process.cwd(), "app", "call", "page.tsx"), "utf8");
    expect(page).toContain('accessCheck="/api/call/access"');
    expect(page).toContain("recheckMs={30_000}");
  });
});

describe("FounderGate without accessCheck (/video, /fast) is unchanged", () => {
  it("never asks the server, and a non-founder gets the card", async () => {
    currentSession = session("ana@example.com");
    await renderGate({});
    expect(await screen.findByText("Coming soon · Próximamente")).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("the gate tells the screen inside it who got in", () => {
  // /call's founder-only "Give call access" panel draws from this, so it
  // must be the founder's address inside the gate and nothing outside one.
  async function renderProbe(props: Record<string, unknown> | null) {
    const { FounderGate, useGateEmail } = await import("@/components/FounderGate");
    const Probe = () => createElement("div", null, `EMAIL:${useGateEmail() ?? "none"}`);
    return render(
      props ? createElement(FounderGate, props as never, createElement(Probe)) : createElement(Probe)
    );
  }

  it("hands a founder's address to its children", async () => {
    currentSession = session("lizmariett@gmail.com");
    await renderProbe({ deny: "home", accessCheck: "/api/call/access" });
    expect(await screen.findByText("EMAIL:lizmariett@gmail.com")).toBeTruthy();
  });

  it("is null when there is no gate around the component", async () => {
    await renderProbe(null);
    expect(screen.getByText("EMAIL:none")).toBeTruthy();
  });
});
