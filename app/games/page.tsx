import type { Metadata } from "next";
import { FounderGate } from "@/components/FounderGate";
import { GamesShell } from "@/components/GamesShell";
import { gamesEnabled } from "@/lib/release";

// Dynamic because the metadata below reads a release flag, and a statically
// prerendered head would freeze whichever value was true at build time.
export const dynamic = "force-dynamic";

// A link preview should not announce a screen customers do not have yet.
export function generateMetadata(): Metadata {
  if (!gamesEnabled()) return {};
  return {
    title: "Games · TAOS",
    description: "Quick Spanish and English word games: Word Shot and See It, Say It."
  };
}

export default function GamesPage(): JSX.Element {
  // Founders only (lib/release.ts), bounced home like /fast and /dictate. The
  // games run entirely on the phone — no route spends anything — so unlike
  // those screens there is no server fence behind this gate, and none is
  // needed: rendering GamesShell by hand gets you a word game.
  return (
    <FounderGate publicRelease={gamesEnabled()} deny="home">
      <GamesShell />
    </FounderGate>
  );
}
