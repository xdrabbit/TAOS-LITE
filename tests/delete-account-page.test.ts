// @vitest-environment jsdom
//
// /delete-account, mounted (2026-12-06). The server half is tests/account-delete.test.ts;
// this is the page: it asks first, sends the confirmation the route wants, and only
// clears the browser once the server says the account is gone.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: { email: string } },
  signOut: vi.fn(async () => ({ error: null }))
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: auth.session } }),
      signOut: auth.signOut
    }
  }
}));

let reply: { status: number; body: unknown } | "offline" = { status: 200, body: { deleted: true } };
const sent: { url: string; init: RequestInit }[] = [];

beforeEach(() => {
  auth.session = { access_token: "tok", user: { email: "someone@example.com" } };
  auth.signOut.mockClear();
  reply = { status: 200, body: { deleted: true } };
  sent.length = 0;
  window.localStorage.setItem("taos.pair", "en-es");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    if (reply === "offline") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

async function mount() {
  const { DeleteAccountPanel } = await import("@/components/DeleteAccountPanel");
  const view = render(createElement(DeleteAccountPanel));
  await act(async () => {});
  return view.container;
}

const q = (c: HTMLElement, sel: string) => c.querySelector<HTMLElement>(sel);

async function confirmAndDelete(c: HTMLElement, word = "delete") {
  fireEvent.change(q(c, "[data-delete-confirm]")!, { target: { value: word } });
  await act(async () => {
    fireEvent.click(q(c, "[data-delete-button]")!);
  });
  await act(async () => {});
}

describe("/delete-account", () => {
  it("tells a signed-out visitor to sign in first, and offers no button", async () => {
    auth.session = null;
    const c = await mount();
    expect(q(c, "[data-delete-signed-out]")).not.toBeNull();
    expect(q(c, "[data-delete-button]")).toBeNull();
  });

  it("says what goes and what stays, in both languages, before anything happens", async () => {
    const c = await mount();
    const text = c.textContent ?? "";
    expect(text).toContain("What is deleted");
    expect(text).toContain("Qué se elimina");
    expect(text).toContain("stays with them");
    expect(text).toContain("someone@example.com");
    expect(sent).toHaveLength(0);
  });

  it("keeps the button off until DELETE is typed", async () => {
    const c = await mount();
    const button = q(c, "[data-delete-button]") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(q(c, "[data-delete-confirm]")!, { target: { value: "DELET" } });
    expect(button.disabled).toBe(true);
    fireEvent.change(q(c, "[data-delete-confirm]")!, { target: { value: " delete " } });
    expect(button.disabled).toBe(false);
  });

  it("sends the token and the confirmation, then signs out and clears this browser", async () => {
    const c = await mount();
    await confirmAndDelete(c);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("/api/account/delete");
    expect(sent[0].init.method).toBe("POST");
    expect((sent[0].init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(sent[0].init.body))).toEqual({ confirm: "DELETE" });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("taos.pair")).toBeNull();
    expect(q(c, "[data-delete-done]")).not.toBeNull();
  });

  it("on a refusal shows the server's reason and touches nothing", async () => {
    reply = { status: 403, body: { error: "Founder accounts can't be deleted here." } };
    const c = await mount();
    await confirmAndDelete(c);
    expect(q(c, "[data-delete-error]")!.textContent).toContain("Founder accounts can't be deleted here.");
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("taos.pair")).toBe("en-es");
    expect(q(c, "[data-delete-done]")).toBeNull();
  });

  it("offline: says nothing was deleted and touches nothing", async () => {
    reply = "offline";
    const c = await mount();
    await confirmAndDelete(c);
    expect(q(c, "[data-delete-error]")!.textContent).toContain("Nothing was deleted");
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("taos.pair")).toBe("en-es");
  });

  it("a session that expired meanwhile is sent to sign in, not told it failed", async () => {
    reply = { status: 401, body: { error: "Please sign in again." } };
    const c = await mount();
    await confirmAndDelete(c);
    expect(q(c, "[data-delete-signed-out]")).not.toBeNull();
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe("the account menu", () => {
  it("links to /delete-account, above Sign out", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("components/TranslatorShell.tsx", "utf8");
    const menu = src.indexOf("aria-label={nav.navAccount}", src.indexOf('role="menu"'));
    const del = src.indexOf('href="/delete-account"', menu);
    const out = src.indexOf("aria-label={nav.navSignOut}", menu);
    expect(menu).toBeGreaterThan(-1);
    expect(del).toBeGreaterThan(menu);
    expect(del).toBeLessThan(out);
  });
});
