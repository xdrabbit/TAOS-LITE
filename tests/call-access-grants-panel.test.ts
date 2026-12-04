// @vitest-environment jsdom
//
// "Give call access · Dar acceso a llamadas" — the founder's panel in the
// /call lobby, rendered (components/call/CallAccessGrants.tsx).
//
// The rules are fenced against the real routes in
// tests/call-access-grants.test.ts. This file is about what a founder sees
// and taps: nothing at all for a non-founder, Spanish on Liz's phone, the
// default of 24 hours, a countdown, a Revoke that calls the server, and the
// message to send to a client who has no account yet.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { copyFor } from "@/lib/chrome/copy";

let email: string | null = null;

vi.mock("@/lib/authClient", () => ({
  authHeaders: async () => ({ Authorization: "Bearer tok" }),
  jsonAuthHeaders: async () => ({ "Content-Type": "application/json", Authorization: "Bearer tok" })
}));

// The panel learns who is holding the phone from the page gate around it.
vi.mock("@/components/FounderGate", () => ({ useGateEmail: () => email }));

interface Grant {
  id: string;
  email: string;
  label: string | null;
  createdAt: string;
  expiresAt: string;
}

let grants: Grant[] = [];
let available = true;
let hasAccount: boolean | null = true;
const calls: { method: string; url: string; body: unknown }[] = [];
const ORIGINAL_FETCH = globalThis.fetch;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  calls.push({ method, url, body });
  if (method === "GET") return json({ available, grants });
  if (method === "POST") {
    if (!String(body.email).includes("@")) return json({ error: "bad_email" }, 400);
    const grant: Grant = {
      id: `g-${grants.length + 1}`,
      email: String(body.email).trim().toLowerCase(),
      label: body.label || null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + body.hours * 3_600_000).toISOString()
    };
    grants = [grant, ...grants];
    return json({ grant, hasAccount });
  }
  const id = new URL(url, "https://taoslite.com").searchParams.get("id");
  grants = grants.filter((g) => g.id !== id);
  return new Response(null, { status: 204 });
});

beforeEach(() => {
  email = "lizmariett@gmail.com";
  grants = [];
  available = true;
  hasAccount = true;
  calls.length = 0;
  fetchStub.mockClear();
  globalThis.fetch = fetchStub as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  globalThis.fetch = ORIGINAL_FETCH;
});

async function renderPanel(lang: string) {
  const { CallAccessGrants } = await import("@/components/call/CallAccessGrants");
  const view = render(createElement(CallAccessGrants, { c: copyFor(lang) }));
  // Let the session lookup and the first list load settle.
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  return view;
}

describe("who sees the panel", () => {
  it("draws nothing for a non-founder, and never asks the server", async () => {
    email = "ana.cliente@example.com";
    const { container } = await renderPanel("en");
    expect(container.innerHTML).toBe("");
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("draws nothing signed out", async () => {
    email = null;
    const { container } = await renderPanel("es");
    expect(container.innerHTML).toBe("");
  });

  it("draws for a founder, in Spanish on a phone that hears Spanish", async () => {
    await renderPanel("es");
    expect(await screen.findByText("Dar acceso a llamadas")).toBeTruthy();
    expect(screen.getByText("Correo del cliente")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dar acceso" })).toBeTruthy();
    expect(screen.queryByText("Give call access")).toBeNull();
  });

  it("draws in English on a phone that hears English", async () => {
    email = "xdrabbit@gmail.com";
    await renderPanel("en");
    expect(await screen.findByText("Give call access")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Give access" })).toBeTruthy();
  });
});

describe("granting", () => {
  it("offers 2 hours / 24 hours / 7 days with 24 hours chosen", async () => {
    await renderPanel("en");
    const two = await screen.findByRole("button", { name: "2 hours" });
    const day = screen.getByRole("button", { name: "24 hours" });
    const week = screen.getByRole("button", { name: "7 days" });
    expect(day.getAttribute("aria-pressed")).toBe("true");
    expect(two.getAttribute("aria-pressed")).toBe("false");
    expect(week.getAttribute("aria-pressed")).toBe("false");
  });

  it("posts the email, the label and the chosen duration", async () => {
    await renderPanel("en");
    fireEvent.change(await screen.findByLabelText("Client's email"), {
      target: { value: "Ana.Cliente@example.com" }
    });
    fireEvent.change(screen.getByLabelText("Name or note (optional)"), {
      target: { value: "Ana, Lisbon" }
    });
    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    fireEvent.click(screen.getByRole("button", { name: "Give access" }));

    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    const sent = calls.find((c) => c.method === "POST");
    expect(sent?.url).toBe("/api/call/grants");
    expect(sent?.body).toEqual({ email: "Ana.Cliente@example.com", label: "Ana, Lisbon", hours: 168 });

    // The new grant is on the list, with time left and a Revoke button.
    expect(await screen.findByText("ana.cliente@example.com")).toBeTruthy();
    expect(screen.getByText("Ana, Lisbon")).toBeTruthy();
    expect(screen.getByText(/^6 d 23 h left$/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revoke" })).toBeTruthy();
  });

  it("shows a message to send, in both languages, with the sign-up and /call links", async () => {
    hasAccount = false;
    await renderPanel("es");
    fireEvent.change(await screen.findByLabelText("Correo del cliente"), {
      target: { value: "nueva@example.com" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Dar acceso" }));

    expect(await screen.findByText("Acceso dado. Envíale este mensaje:")).toBeTruthy();
    // No account yet: the grant still went through, and the founder is told
    // it starts working when the client signs up.
    expect(screen.getByText(/Todavía nadie tiene una cuenta de TAOS con este correo/)).toBeTruthy();
    const message = document.querySelector("pre")?.textContent ?? "";
    expect(message).toContain("To talk with me on a translated call:");
    expect(message).toContain("Para hablar conmigo en una llamada traducida:");
    expect(message).toContain(`${window.location.origin}/call`);
    expect(message).toContain("nueva@example.com");
    expect(screen.getByRole("button", { name: "Copiar mensaje" })).toBeTruthy();
  });

  it("does not warn about a missing account when the client already has one", async () => {
    hasAccount = true;
    await renderPanel("en");
    fireEvent.change(await screen.findByLabelText("Client's email"), {
      target: { value: "has@example.com" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Give access" }));
    expect(await screen.findByText("Access given. Send them this message:")).toBeTruthy();
    expect(screen.queryByText(/Nobody has a TAOS account with this email yet/)).toBeNull();
  });

  it("says so when the server refuses the address", async () => {
    await renderPanel("en");
    const input = await screen.findByLabelText("Client's email");
    fireEvent.change(input, { target: { value: "not-an-address" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(
      "That is not one email address. Check it and try again."
    );
  });
});

describe("the list, and Revoke", () => {
  beforeEach(() => {
    grants = [
      {
        id: "g-live",
        email: "ana.cliente@example.com",
        label: "Ana",
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 90 * 60_000 + 30_000).toISOString()
      }
    ];
  });

  it("shows who has access and how long is left", async () => {
    await renderPanel("es");
    expect(await screen.findByText("ana.cliente@example.com")).toBeTruthy();
    expect(screen.getByText("Quedan 1 h 30 min")).toBeTruthy();
  });

  it("Revoke calls DELETE with the grant id and the line goes away", async () => {
    await renderPanel("es");
    fireEvent.click(await screen.findByRole("button", { name: "Revocar" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
    expect(calls.find((c) => c.method === "DELETE")?.url).toBe("/api/call/grants?id=g-live");
    await waitFor(() => expect(screen.queryByText("ana.cliente@example.com")).toBeNull());
    expect(screen.getByText("Ahora nadie fuera de los fundadores tiene acceso.")).toBeTruthy();
  });

  it("the Revoke button is a full-width, 48px-tall target", async () => {
    await renderPanel("en");
    const button = await screen.findByRole("button", { name: "Revoke" });
    expect(button.className).toContain("min-h-[48px]");
    expect(button.className).toContain("w-full");
  });

  it("says the server is not set up, instead of an empty list, before the migration", async () => {
    available = false;
    grants = [];
    await renderPanel("en");
    expect(
      await screen.findByText(
        "Call access is not set up on the server yet, so nothing can be given."
      )
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Give access" })).toBeNull();
    expect(screen.queryByText("Nobody outside the founders has access right now.")).toBeNull();
  });
});

describe("the countdown", () => {
  it("rounds down, and changes unit as it runs out", async () => {
    const { timeLeftLabel } = await import("@/components/call/CallAccessGrants");
    const en = copyFor("en");
    const at = (ms: number) => timeLeftLabel(new Date(1_000_000 + ms).toISOString(), 1_000_000, en);
    expect(at(7 * 86_400_000)).toBe("7 d 0 h left");
    expect(at(24 * 3_600_000 - 1)).toBe("23 h 59 min left");
    expect(at(59 * 60_000 + 59_000)).toBe("59 min left");
    expect(at(-5000)).toBe("0 min left");
  });
});
