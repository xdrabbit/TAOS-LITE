// Formats (lib/dictate/format.ts). Tom, 2026-11-28: a grocery list should come
// out as a list; a recording can come out as an email or Markdown. Pinned:
// format is separate from style; absent/unknown is "text" (no change for old
// callers); list shapes use "- " (the app's checklist reads those); an email
// may carry a greeting the speaker didn't say; the log names the format.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { buildDictateInstructions } from "@/lib/dictate/prompt";
import { formatLine, resolveDictateFormat } from "@/lib/dictate/format";

vi.mock("@/lib/authServer", () => ({
  getUserFromRequest: async () => ({ id: "u-tom", email: "xdrabbit@gmail.com" })
}));

describe("formats", () => {
  it("absent or unknown is text, and text adds nothing to the prompt", () => {
    expect(resolveDictateFormat(undefined)).toBe("text");
    expect(resolveDictateFormat("pdf")).toBe("text");
    expect(resolveDictateFormat("email")).toBe("email");
    expect(buildDictateInstructions("casual", "English")).toBe(buildDictateInstructions("casual", "English", null, { format: "text" }));
  });
  it("list and bullets use '- ' lines", () => {
    expect(formatLine("list")).toContain(`starting with "- "`);
    expect(formatLine("bullets")).toContain(`starting with "- "`);
  });
  it("an email gets a subject and may open with a greeting", () => {
    const p = buildDictateInstructions("professional", "English", null, { format: "email" });
    expect(p).toContain(`"Subject: "`);
    expect(p).not.toContain("greetings, sign-offs and details appear only where they were spoken");
    expect(buildDictateInstructions("professional", "English")).toContain(
      "greetings, sign-offs and details appear only where they were spoken"
    );
  });
  it("markdown asks for raw Markdown with a title", () => {
    expect(formatLine("markdown")).toContain(`"# "`);
  });
});

describe("/api/dictate format", () => {
  const CHAT = "https://api.openai.com/v1/chat/completions";
  let bodies: string[] = [];
  const ORIGINAL_FETCH = globalThis.fetch;
  let logSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    bodies = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === CHAT) {
        bodies.push(String(init?.body));
        return Response.json({ choices: [{ message: { content: "- eggs\n- milk" } }] });
      }
      return Response.json({ text: "eggs and milk" });
    }) as typeof fetch;
    process.env.OPENAI_API_KEY = "sk-test";
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH;
    logSpy.mockRestore();
  });
  const post = async (req: NextRequest) => (await import("@/app/api/dictate/route")).POST(req);
  const system = () => (JSON.parse(bodies[0]) as { messages: { content: string }[] }).messages[0].content;

  it("a recording as a list", async () => {
    const form = new FormData();
    form.append("audio", new File([new Uint8Array(2048)], "audio.m4a", { type: "audio/mp4" }));
    form.append("source", "en");
    form.append("format", "list");
    const res = await post(new NextRequest("http://localhost/api/dictate", { method: "POST", headers: { Authorization: "Bearer t" }, body: form }));
    expect(res.status).toBe(200);
    expect((await res.json()).format).toBe("list");
    expect(system()).toContain(formatLine("list"));
    const line = String(logSpy.mock.calls.map((a: unknown[]) => String(a[0])).find((l: string) => l.startsWith("[taos-dictate-timing]")));
    expect(line).toContain("format=list");
  });

  it("a re-style into an email", async () => {
    const res = await post(
      new NextRequest("http://localhost/api/dictate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
        body: JSON.stringify({ raw: "tell bob the meeting moved", style: "professional", source: "en", format: "email" })
      })
    );
    expect((await res.json()).format).toBe("email");
    expect(system()).toContain(formatLine("email"));
  });
});
