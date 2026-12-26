"use client";

import { useEffect, useState } from "react";
import { authHeaders, sessionEmail } from "@/lib/authClient";
import { MAC_APP_VERSION } from "@/lib/macApp";
import { ExitHome } from "./ExitHome";

// /mac: the TAOS Mac app download, for signed-in people only. The fence is
// GET /api/mac-download (a signed-in token gets a short-lived link); this
// screen only decides what to show. Words follow the browser's language.

const WORDS = {
  en: {
    title: "TAOS Dictate for Mac",
    lead: "Talk anywhere on your Mac. Hold the Right Option key, speak, let go — your words are typed where your cursor is, cleaned up, in your style.",
    needs: `Version ${MAC_APP_VERSION} · macOS 14 or later · Apple silicon or Intel`,
    download: "Download TAOS Dictate for Mac",
    working: "Getting your download…",
    signIn: "Sign in to TAOS to download the Mac app.",
    signInLink: "Sign in",
    failed: "The download isn't available right now. Try again in a minute.",
    stepsTitle: "Install",
    steps: [
      "Open the downloaded file. It unzips to TAOS Dictate.",
      "Drag TAOS Dictate into your Applications folder, then open it. If you have an older one called TAOS, quit it and move it to the Trash.",
      "Sign in with the same email you use here.",
      "Follow the setup window. It asks for the microphone, then shows you how to let TAOS Dictate type for you.",
      "Click in any text box, hold Right Option and talk. Let go when you're done."
    ]
  },
  es: {
    title: "TAOS Dictate para Mac",
    lead: "Habla en cualquier lugar de tu Mac. Mantén la tecla Opción derecha, habla y suelta: tus palabras se escriben donde está el cursor, limpias y en tu estilo.",
    needs: `Versión ${MAC_APP_VERSION} · macOS 14 o posterior · Apple silicon o Intel`,
    download: "Descargar TAOS Dictate para Mac",
    working: "Preparando tu descarga…",
    signIn: "Inicia sesión en TAOS para descargar la app de Mac.",
    signInLink: "Iniciar sesión",
    failed: "La descarga no está disponible ahora. Inténtalo en un minuto.",
    stepsTitle: "Instalar",
    steps: [
      "Abre el archivo descargado. Se descomprime como TAOS Dictate.",
      "Arrastra TAOS Dictate a tu carpeta Aplicaciones y ábrelo. Si tienes una versión anterior llamada TAOS, ciérrala y muévela a la Papelera.",
      "Inicia sesión con el mismo correo que usas aquí.",
      "Sigue la ventana de configuración. Pide el micrófono y luego te muestra cómo dejar que TAOS Dictate escriba por ti.",
      "Haz clic en cualquier cuadro de texto, mantén Opción derecha y habla. Suelta cuando termines."
    ]
  }
} as const;

type State = "checking" | "signedOut" | "ready" | "working" | "failed";

export function MacDownload(): JSX.Element {
  const [lang, setLang] = useState<"en" | "es">("en");
  const [state, setState] = useState<State>("checking");
  const w = WORDS[lang];

  useEffect(() => {
    if (navigator.language.toLowerCase().startsWith("es")) setLang("es");
    sessionEmail().then((email) => setState(email ? "ready" : "signedOut"));
  }, []);

  async function download(): Promise<void> {
    setState("working");
    try {
      const res = await fetch("/api/mac-download", { headers: await authHeaders(), cache: "no-store" });
      if (res.status === 401) return setState("signedOut");
      const body = (await res.json()) as { url?: string };
      if (!res.ok || !body.url) return setState("failed");
      window.location.href = body.url;
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  return (
    <main lang={lang} className="min-h-screen px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 py-2">
          <ExitHome />
          <a href="/" className="text-lg font-semibold tracking-tight text-amber-200">TAOS·LITE</a>
        </header>
        <h1 className="mt-10 text-[clamp(1.8rem,6vw,2.6rem)] font-semibold leading-tight tracking-tight text-white">
          {w.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-amber-50/80">{w.lead}</p>
        <p className="mt-1 text-sm text-amber-100/50">{w.needs}</p>

        <div className="mt-8">
          {state === "signedOut" ? (
            <p className="text-base text-amber-50/80">
              {w.signIn}{" "}
              <a href="/" className="text-amber-200/90 underline underline-offset-2">{w.signInLink}</a>
            </p>
          ) : (
            <button
              type="button"
              onClick={download}
              disabled={state === "checking" || state === "working"}
              className="rounded-full bg-amber-300 px-6 py-3 text-base font-semibold text-black disabled:opacity-50"
            >
              {state === "working" ? w.working : w.download}
            </button>
          )}
          {state === "failed" && <p className="mt-3 text-sm text-red-300">{w.failed}</p>}
        </div>

        <section className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-200/70">{w.stepsTitle}</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-base leading-relaxed text-amber-50/80">
            {w.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </section>
      </div>
    </main>
  );
}
