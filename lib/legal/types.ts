// The shape of /privacy, /terms and /support (2026-12-08): plain data, English
// then Spanish, rendered by components/LegalPage.tsx. Each page is the whole
// document in both languages, so a reader never has to switch anything.

export type Lang = "en" | "es";

/** A paragraph, or a bulleted list when it's an array. */
export type Block = string | string[];

export interface LegalSection {
  heading: string;
  blocks: Block[];
}

export interface LegalVersion {
  title: string;
  intro: Block[];
  sections: LegalSection[];
}

export interface LegalDoc {
  /** ISO date the text last changed; shown as "Last updated". */
  updated: string;
  en: LegalVersion;
  es: LegalVersion;
}

export const OPERATOR = "TAOS Technologies, LLC";
export const PRIVACY_EMAIL = "privacy@taoslite.com";
