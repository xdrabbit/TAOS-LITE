import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { TERMS_DOC } from "@/lib/legal/terms";

// /terms (2026-12-08): public, signed in or not. The words are in lib/legal/terms.ts.

export const metadata: Metadata = {
  title: `${TERMS_DOC.en.title} · TAOS`
};

export default function TermsPage(): JSX.Element {
  return <LegalPage doc={TERMS_DOC} />;
}
