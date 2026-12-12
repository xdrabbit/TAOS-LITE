import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SUPPORT_DOC } from "@/lib/legal/support";

// /support (2026-12-08): public, signed in or not. The words are in lib/legal/support.ts.

export const metadata: Metadata = {
  title: `${SUPPORT_DOC.en.title} · TAOS`
};

export default function SupportPage(): JSX.Element {
  return <LegalPage doc={SUPPORT_DOC} />;
}
