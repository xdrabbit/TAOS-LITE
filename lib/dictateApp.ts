// TAOS Dictate in the App Store (live since 2026-12-19). The Mac app isn't in a
// store (lib/macApp.ts), and Android has no public download yet.

export const DICTATE_APP_STORE_ID = "6840450379";
export const DICTATE_APP_STORE_URL = `https://apps.apple.com/app/id${DICTATE_APP_STORE_ID}`;

export type Device = "iphone" | "mac" | "android";

/** Which card to put first. An iPad calls itself a Mac, but it has a touch screen. */
export function deviceFrom(userAgent: string, touchPoints: number): Device | null {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "iphone";
  if (/macintosh/i.test(userAgent)) return touchPoints > 1 ? "iphone" : "mac";
  return null;
}
