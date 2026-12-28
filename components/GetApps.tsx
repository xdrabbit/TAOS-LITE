"use client";

import { useEffect, useState } from "react";
import { DICTATE_APP_STORE_URL, deviceFrom, type Device } from "@/lib/dictateApp";
import { ExitHome } from "./ExitHome";

// /apps: iPhone, Mac or Android. The visitor's own device comes first. Words
// follow the browser's language, as on /mac.

const WORDS = {
  en: {
    title: "Get TAOS Dictate",
    lead: "Talk instead of typing. TAOS Dictate writes up what you say, in your style and your language, in any app.",
    yours: "Your device",
    iphone: { name: "iPhone and iPad", body: "Free in the App Store. Needs iOS 17 or later.", action: "Get it in the App Store" },
    mac: { name: "Mac", body: "Hold a key, talk, and your words are typed where your cursor is.", action: "Get it for Mac" },
    android: { name: "Android", body: "We're working on it.", action: "Coming soon" },
    signIn: "Already use TAOS on this website? Sign in to TAOS Dictate with the same email. We'll send you a code.",
    liteTitle: "Looking for the translator?",
    lite: "That's TAOS Lite, and it's right here on the website. Nothing to download.",
    liteAction: "Open TAOS Lite"
  },
  // pendiente de revisión por Liz
  es: {
    title: "Descarga TAOS Dictate",
    lead: "Habla en vez de escribir. TAOS Dictate escribe lo que dices, en tu estilo y en tu idioma, en cualquier app.",
    yours: "Tu dispositivo",
    iphone: { name: "iPhone y iPad", body: "Gratis en el App Store. Necesita iOS 17 o posterior.", action: "Descargar en el App Store" },
    mac: { name: "Mac", body: "Mantén una tecla, habla y tus palabras se escriben donde está el cursor.", action: "Descargar para Mac" },
    android: { name: "Android", body: "Estamos trabajando en ella.", action: "Próximamente" },
    signIn: "¿Ya usas TAOS en este sitio web? Entra en TAOS Dictate con el mismo correo. Te enviaremos un código.",
    liteTitle: "¿Buscas el traductor?",
    lite: "Ese es TAOS Lite, y está aquí mismo, en el sitio web. No hay que descargar nada.",
    liteAction: "Abrir TAOS Lite"
  }
} as const;

const ORDER: Device[] = ["iphone", "mac", "android"];
const BUTTON = "mt-4 inline-block rounded-full bg-amber-300 px-6 py-3 text-base font-semibold text-black transition hover:bg-amber-200";

export function GetApps(): JSX.Element {
  const [lang, setLang] = useState<"en" | "es">("en");
  const [device, setDevice] = useState<Device | null>(null);
  const w = WORDS[lang];

  useEffect(() => {
    if (navigator.language.toLowerCase().startsWith("es")) setLang("es");
    setDevice(deviceFrom(navigator.userAgent, navigator.maxTouchPoints ?? 0));
  }, []);

  const cards = device ? [device, ...ORDER.filter((d) => d !== device)] : ORDER;

  return (
    <main lang={lang} className="min-h-screen px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 py-2">
          <ExitHome />
          <a href="/" className="text-lg font-semibold tracking-tight text-amber-200">TAOS·LITE</a>
        </header>
        <h1 className="mt-8 text-[clamp(1.8rem,6vw,2.6rem)] font-semibold leading-tight tracking-tight text-white">
          {w.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-amber-50/80">{w.lead}</p>

        <ul className="mt-8 space-y-3">
          {cards.map((d) => (
            <li
              key={d}
              data-device={d}
              className={`rounded-3xl border p-5 ${d === device ? "border-amber-300/50 bg-amber-400/10" : "border-white/10 bg-black/20"}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-white">{w[d].name}</h2>
                {d === device && (
                  <span className="rounded-full border border-amber-300/30 px-2 py-0.5 text-xs text-amber-200/90">{w.yours}</span>
                )}
              </div>
              <p className="mt-1 text-base text-amber-50/75">{w[d].body}</p>
              {d === "iphone" && <a href={DICTATE_APP_STORE_URL} className={BUTTON}>{w.iphone.action}</a>}
              {d === "mac" && <a href="/mac" className={BUTTON}>{w.mac.action}</a>}
              {d === "android" && (
                <span className="mt-4 inline-block rounded-full border border-white/15 px-6 py-3 text-base text-amber-100/60">
                  {w.android.action}
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-amber-100/60">{w.signIn}</p>

        <section className="mt-10 border-t border-white/10 pt-6">
          <h2 className="text-base font-semibold text-amber-200">{w.liteTitle}</h2>
          <p className="mt-1 text-base text-amber-50/75">{w.lite}</p>
          <a href="/" className="mt-2 inline-block text-base text-amber-200/90 underline underline-offset-2">{w.liteAction}</a>
        </section>
      </div>
    </main>
  );
}
