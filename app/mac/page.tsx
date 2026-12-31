import type { Metadata } from "next";
import { MacDownload } from "@/components/MacDownload";

// /mac (2026-12-22): the TAOS Mac app download. Anyone can read the page; only
// a signed-in account gets the file (GET /api/mac-download).

export const metadata: Metadata = {
  title: "TAOS Dictate for Mac",
  description: "Hold a key, talk, and your words are typed wherever you are on your Mac."
};

export default function MacPage(): JSX.Element {
  return <MacDownload />;
}
