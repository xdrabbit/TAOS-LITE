// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GetApps } from "@/components/GetApps";
import { deviceFrom } from "@/lib/dictateApp";

const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; SM-S916U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function show(ua: string, language = "en-US"): string[] {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  vi.spyOn(navigator, "language", "get").mockReturnValue(language);
  render(<GetApps />);
  return [...document.querySelectorAll("[data-device]")].map((e) => e.getAttribute("data-device") ?? "");
}

describe("deviceFrom", () => {
  it("tells the devices apart, including an iPad that says it is a Mac", () => {
    expect(deviceFrom(IPHONE_CHROME, 5)).toBe("iphone");
    expect(deviceFrom(MAC, 0)).toBe("mac");
    expect(deviceFrom(MAC, 5)).toBe("iphone");
    expect(deviceFrom(ANDROID, 5)).toBe("android");
    expect(deviceFrom(WINDOWS, 0)).toBeNull();
  });
});

describe("/apps", () => {
  it("puts the visitor's own device first and still offers the others", () => {
    expect(show(ANDROID)).toEqual(["android", "iphone", "mac"]);
    cleanup();
    expect(show(WINDOWS)).toEqual(["iphone", "mac", "android"]);
  });

  it("sends iPhone to the App Store and Mac to /mac, with no Android link", () => {
    show(IPHONE_CHROME);
    expect(screen.getByRole("link", { name: "Get it in the App Store" }).getAttribute("href")).toBe("https://apps.apple.com/app/id6840450379");
    expect(screen.getByRole("link", { name: "Get it for Mac" }).getAttribute("href")).toBe("/mac");
    expect(document.querySelector('[data-device="android"] a')).toBeNull();
  });

  it("speaks Spanish to a Spanish browser", () => {
    show(IPHONE_CHROME, "es-VE");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Descarga TAOS Dictate");
  });
});
