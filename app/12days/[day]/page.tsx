import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExitHome } from "@/components/ExitHome";
import {
  SPOTLIGHTS,
  SPOTLIGHT_VIDEO_COPY as V,
  spotlightVideoPath,
  spotlightWithVideo
} from "@/content/holiday/spotlights";

// The 12 Days of TAOS watch page: one day's how-to video, its title and line
// in English and Spanish, and a way into TAOS. PUBLIC on purpose — the emails
// link here and their readers may be signed out — so no SessionGate and
// nothing about the visitor. Only days with a `video` in
// content/holiday/spotlights.ts exist; every other day is a 404.

interface Props {
  params: { day: string };
}

export function generateStaticParams(): Array<{ day: string }> {
  return SPOTLIGHTS.filter((s) => s.video).map((s) => ({ day: s.day }));
}

// A day that gets a video later is picked up by the next deploy; anything
// not listed above is a 404 rather than a render.
export const dynamicParams = false;

export function generateMetadata({ params }: Props): Metadata {
  const spot = spotlightWithVideo(params.day);
  if (!spot) return {};
  const title = `${spot.title.en} · ${spot.title.es}`;
  const description = `${spot.line.en} · ${spot.line.es}`;
  return {
    title,
    description,
    alternates: { canonical: spotlightVideoPath(spot.day) },
    openGraph: { title, description, url: spotlightVideoPath(spot.day), type: "video.other", images: [spot.video.poster] }
  };
}

export default function TwelveDaysWatchPage({ params }: Props): JSX.Element {
  const spot = spotlightWithVideo(params.day);
  if (!spot) notFound();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center gap-5 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1.5rem)] text-center">
      <header className="flex w-full items-center gap-3 py-2 text-left">
        <ExitHome />
        <p className="text-[11px] uppercase tracking-wide text-amber-300/80">
          The 12 Days of TAOS · <span lang="es">Los 12 Días de TAOS</span>
        </p>
      </header>
      <div>
        <h1 className="text-xl font-semibold text-amber-100">{spot.title.en}</h1>
        <p lang="es" className="mt-1 text-lg italic text-amber-100/80">
          {spot.title.es}
        </p>
      </div>
      <video
        src={spot.video.src}
        poster={spot.video.poster}
        controls
        playsInline
        preload="none"
        className="aspect-[9/16] max-h-[70dvh] w-auto max-w-full rounded-2xl bg-black"
      />
      <div className="space-y-2 text-sm text-amber-100/75">
        <p>{spot.line.en}</p>
        <p lang="es">{spot.line.es}</p>
      </div>
      <a
        href="/"
        className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-stone-950"
      >
        {V.openTaos.en} · {V.openTaos.es}
      </a>
    </main>
  );
}
