import { afterEach, describe, expect, it } from "vitest";
import { callVisibleTo, dictateVisibleTo, fastVisibleTo, isDictateTester, isFounder } from "@/lib/release";

// DICTATE_TESTER_EMAILS (Tom, 2026-11-28): named TestFlight testers reach
// /api/dictate and nothing else. Every case runs with the public flag off.
const saved = {
  testers: process.env.DICTATE_TESTER_EMAILS,
  flag: process.env.NEXT_PUBLIC_ENABLE_DICTATE,
  founders: process.env.NEXT_PUBLIC_FOUNDER_EMAILS,
  call: process.env.CALL_ALLOWLIST_EMAILS
};
function put(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
afterEach(() => {
  put("DICTATE_TESTER_EMAILS", saved.testers);
  put("NEXT_PUBLIC_ENABLE_DICTATE", saved.flag);
  put("NEXT_PUBLIC_FOUNDER_EMAILS", saved.founders);
  put("CALL_ALLOWLIST_EMAILS", saved.call);
});
function flagOff(): void {
  delete process.env.NEXT_PUBLIC_ENABLE_DICTATE;
  delete process.env.NEXT_PUBLIC_FOUNDER_EMAILS;
  delete process.env.CALL_ALLOWLIST_EMAILS;
}

describe("DICTATE_TESTER_EMAILS", () => {
  it("lets a listed tester reach dictate, case- and space-insensitively", () => {
    flagOff();
    process.env.DICTATE_TESTER_EMAILS = "ana@example.com, Ben@Example.com";
    expect(isDictateTester("ana@example.com")).toBe(true);
    expect(dictateVisibleTo("  BEN@example.com ")).toBe(true);
  });

  it("keeps everyone else out, near misses included", () => {
    flagOff();
    process.env.DICTATE_TESTER_EMAILS = "ana@example.com";
    for (const who of ["customer@example.com", "ana@example.co", "xana@example.com", "", null, undefined]) {
      expect(dictateVisibleTo(who)).toBe(false);
    }
  });

  it("opens dictate and nothing else", () => {
    flagOff();
    process.env.DICTATE_TESTER_EMAILS = "ana@example.com";
    expect(isFounder("ana@example.com")).toBe(false);
    expect(callVisibleTo("ana@example.com")).toBe(false);
    expect(fastVisibleTo("ana@example.com")).toBe(false);
  });

  it("FAILS CLOSED: unset, empty or malformed grants nobody", () => {
    flagOff();
    for (const value of [undefined, "", " , ", "*", "all", "1", "@example.com", "example.com", "*@example.com", "ana@"]) {
      put("DICTATE_TESTER_EMAILS", value);
      expect(dictateVisibleTo("customer@example.com")).toBe(false);
      expect(dictateVisibleTo(value ?? null)).toBe(false);
    }
  });

  it("the /call list does not open dictate", () => {
    flagOff();
    process.env.CALL_ALLOWLIST_EMAILS = "ana@example.com";
    expect(dictateVisibleTo("ana@example.com")).toBe(false);
  });

  it("the route asks dictateVisibleTo after the token check", async () => {
    const { readFileSync } = await import("node:fs");
    const route = readFileSync("app/api/dictate/route.ts", "utf8");
    expect(route.indexOf("dictateVisibleTo(email)")).toBeGreaterThan(route.indexOf("guardSpend(req)"));
  });
});
