import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PRIVACY_DOC } from "@/lib/legal/privacy";

// /privacy (2026-12-08): public, signed in or not. The words are in lib/legal/privacy.ts.

export const metadata: Metadata = {
  title: `${PRIVACY_DOC.en.title} · TAOS`
};

export default function PrivacyPage(): JSX.Element {
  return <LegalPage doc={PRIVACY_DOC} />;
}
