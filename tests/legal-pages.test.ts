import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { PRIVACY_DOC } from "@/lib/legal/privacy";
import { TERMS_DOC } from "@/lib/legal/terms";
import { SUPPORT_DOC } from "@/lib/legal/support";
import { OPERATOR, PRIVACY_EMAIL, type LegalDoc } from "@/lib/legal/types";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import SupportPage from "@/app/support/page";

// /privacy, /terms and /support (2026-12-08): the addresses the app stores and
// the apps point to. They must render, carry both languages, and never ship
// with a fact still to fill in ([[like this]]).

const DOCS: Record<string, [LegalDoc, () => JSX.Element]> = {
  privacy: [PRIVACY_DOC, PrivacyPage],
  terms: [TERMS_DOC, TermsPage],
  support: [SUPPORT_DOC, SupportPage]
};

// Every string on the page, joined: JSON.stringify would also show the nested lists' own
// "[[" and "]]", which look like a placeholder and aren't.
const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
const text = (doc: LegalDoc): string => strings(doc).join("\n");

describe("the legal pages", () => {
  for (const [name, [doc, Page]] of Object.entries(DOCS)) {
    describe(`/${name}`, () => {
      const html = renderToStaticMarkup(createElement(Page));

      it("renders the English and the Spanish document", () => {
        expect(html).toContain(doc.en.title);
        expect(html).toContain(doc.es.title);
        expect(html).toContain('lang="es"');
        expect(doc.en.sections.length).toBe(doc.es.sections.length);
      });

      it("has no facts left to fill in", () => {
        expect(text(doc)).not.toMatch(/\[\[[^\]]*\]\]/);
      });

      it("has a way home", () => {
        expect(html).toContain('href="/"');
      });
    });
  }

  it("names the operator and the privacy address, as a clickable link", () => {
    const html = renderToStaticMarkup(createElement(PrivacyPage));
    expect(html).toContain(OPERATOR);
    expect(html).toContain(`mailto:${PRIVACY_EMAIL}`);
    expect(html).toContain('href="https://taoslite.com/delete-account"');
  });

  it("is linked from the storefront footer and from About", () => {
    for (const file of ["components/Landing.tsx", "app/about/page.tsx"]) {
      const src = readFileSync(file, "utf8");
      for (const page of Object.keys(DOCS)) expect(src).toContain(`href="/${page}"`);
    }
  });
});
