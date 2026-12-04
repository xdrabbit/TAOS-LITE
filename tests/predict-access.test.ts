import { describe, expect, it } from "vitest";
import { founderUserIds, mayUsePredict, PREDICT_PRIVATE_HEADERS } from "@/lib/predict/access";

describe("predict model access (founders only)", () => {
  it("refuses signed-out callers and non-founders", () => {
    expect(mayUsePredict(null)).toBe(false);
    expect(mayUsePredict({ email: "someone@example.com" })).toBe(false);
    expect(mayUsePredict({ email: undefined })).toBe(false);
  });

  it("allows founders, case-insensitively", () => {
    expect(mayUsePredict({ email: "XDRABBIT@gmail.com" })).toBe(true);
  });

  it("is never publicly cacheable", () => {
    expect(PREDICT_PRIVATE_HEADERS["Cache-Control"]).toBe("private, no-store");
  });

  it("builds only from founders' accounts, across pages", async () => {
    const pages = [
      { users: [{ id: "a", email: "stranger@example.com" }, { id: "t", email: "xdrabbit@gmail.com" }], more: true },
      { users: [{ id: "l", email: "lizmariett@gmail.com" }, { id: "b", email: undefined }], more: false }
    ];
    const ids = await founderUserIds(async (p) => pages[p - 1]);
    expect(ids).toEqual(["t", "l"]);
  });

  it("returns nobody when there are no founders, so nothing is read", async () => {
    expect(await founderUserIds(async () => ({ users: [{ id: "x", email: "a@b.c" }], more: false }))).toEqual([]);
  });
});
