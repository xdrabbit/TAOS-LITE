import type { Metadata } from "next";
import { ExitHome } from "@/components/ExitHome";
import { DeleteAccountPanel } from "@/components/DeleteAccountPanel";
import { DELETE_COPY } from "@/lib/account/deleteCopy";

// /delete-account — the web way to delete a TAOS account (2026-12-06). The
// iPhone app has its own button in Settings; this page is for everyone else,
// and is the address the privacy policy and the app stores can point to.
//
// Not behind SessionGate: a signed-out visitor is told to sign in first
// instead of being bounced to a page that doesn't say why.

export const metadata: Metadata = {
  title: "Delete your account · TAOS",
  robots: { index: false }
};

export default function DeleteAccountPage(): JSX.Element {
  return (
    <main className="min-h-screen px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 py-2">
          <ExitHome />
          <a href="/" className="text-lg font-semibold tracking-tight text-amber-200">
            TAOS·LITE
          </a>
        </header>
        <div className="mt-8">
          <h1 className="text-[clamp(1.8rem,6vw,2.6rem)] font-semibold leading-tight tracking-tight text-white">
            {DELETE_COPY.title.en}
          </h1>
          <p lang="es" className="mt-1 text-[clamp(1.1rem,4vw,1.4rem)] text-amber-200/60">
            {DELETE_COPY.title.es}
          </p>
        </div>
        <DeleteAccountPanel />
      </div>
    </main>
  );
}
