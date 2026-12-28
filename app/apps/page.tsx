import type { Metadata } from "next";
import { GetApps } from "@/components/GetApps";
import { DICTATE_APP_STORE_ID } from "@/lib/dictateApp";

// /apps (2026-12-25): one place to get TAOS Dictate, on iPhone, Mac or Android.
// It also says what TAOS Dictate is NOT: the translator on this website is TAOS Lite.

export const metadata: Metadata = {
  title: "Get TAOS Dictate",
  description: "Talk instead of typing. TAOS Dictate for iPhone, iPad and Mac.",
  // Safari on iPhone shows Apple's own "open in the App Store" banner.
  itunes: { appId: DICTATE_APP_STORE_ID }
};

export default function AppsPage(): JSX.Element {
  return <GetApps />;
}
