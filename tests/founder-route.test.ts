import { describe, expect, it, vi } from "vitest";

let user: { email?: string } | null = null;
vi.mock("@/lib/authServer", () => ({ getUserFromRequest: async () => user }));
import { POST } from "@/app/api/founder/route";

const req = () => new Request("https://x/api/founder", { method: "POST" }) as never;

describe("POST /api/founder", () => {
  it("204 for a founder, never cached", async () => {
    user = { email: "LizMariett@gmail.com" };
    const res = await POST(req());
    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("404 for anyone else, and when signed out", async () => {
    user = { email: "someone@example.com" };
    expect((await POST(req())).status).toBe(404);
    user = null;
    expect((await POST(req())).status).toBe(404);
  });
});
