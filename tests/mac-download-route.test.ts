import { beforeEach, describe, expect, it, vi } from "vitest";

let user: { email?: string } | null = null;
let signed: { data: { signedUrl: string } | null; error: unknown } = { data: null, error: null };
const createSignedUrl = vi.fn(async () => signed);
vi.mock("@/lib/authServer", () => ({ getUserFromRequest: async () => user }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: { storage: { from: () => ({ createSignedUrl }) } }
}));
import { GET } from "@/app/api/mac-download/route";
import { MAC_APP_FILE } from "@/lib/macApp";

const req = () => new Request("https://x/api/mac-download") as never;

describe("GET /api/mac-download", () => {
  beforeEach(() => createSignedUrl.mockClear());

  it("401 when signed out, without touching Storage", async () => {
    user = null;
    const res = await GET(req());
    expect(res.status).toBe(401);
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("a short-lived link for any signed-in account, never cached", async () => {
    user = { email: "someone@example.com" };
    signed = { data: { signedUrl: "https://storage/link" }, error: null };
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ url: "https://storage/link" });
    expect(createSignedUrl).toHaveBeenCalledWith(MAC_APP_FILE, 300, { download: MAC_APP_FILE });
  });

  it("503 when the zip is missing", async () => {
    user = { email: "someone@example.com" };
    signed = { data: null, error: new Error("Object not found") };
    expect((await GET(req())).status).toBe(503);
  });
});
