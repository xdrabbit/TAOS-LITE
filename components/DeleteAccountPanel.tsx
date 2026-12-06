"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CONFIRM_WORD, DELETE_COPY, type Bi } from "@/lib/account/deleteCopy";

// The working half of /delete-account. It asks the server
// (POST /api/account/delete) and only clears this browser after the server says
// the account is gone. On any refusal or failure the account still exists, so
// nothing here is touched and the server's reason is shown.

type Phase = "checking" | "signedOut" | "ready" | "deleting" | "done";

function Both({ copy, className = "" }: { copy: Bi; className?: string }): JSX.Element {
  return (
    <p className={className}>
      <span lang="en" className="block">{copy.en}</span>
      <span lang="es" className="mt-1 block text-amber-100/45">{copy.es}</span>
    </p>
  );
}

function List({ items }: { items: readonly Bi[] }): JSX.Element {
  return (
    <ul className="mt-3 flex list-disc flex-col gap-3 pl-5 text-sm leading-relaxed text-amber-50/80">
      {items.map((item) => (
        <li key={item.en}>
          <span lang="en" className="block">{item.en}</span>
          <span lang="es" className="mt-0.5 block text-amber-100/45">{item.es}</span>
        </li>
      ))}
    </ul>
  );
}

export function DeleteAccountPanel(): JSX.Element {
  const [phase, setPhase] = useState<Phase>("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | Bi | null>(null);

  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!live) return;
      setEmail(data.session?.user.email ?? null);
      setPhase(data.session ? "ready" : "signedOut");
    });
    return () => {
      live = false;
    };
  }, []);

  async function remove(): Promise<void> {
    if (typed.trim().toUpperCase() !== CONFIRM_WORD) return;
    setPhase("deleting");
    setError(null);
    let res: Response;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setPhase("signedOut");
        return;
      }
      res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirm: CONFIRM_WORD }),
        cache: "no-store"
      });
    } catch {
      setError(DELETE_COPY.network);
      setPhase("ready");
      return;
    }
    const payload = (await res.json().catch(() => ({}))) as { deleted?: boolean; error?: string };
    if (!res.ok || payload.deleted !== true) {
      if (res.status === 401) {
        setPhase("signedOut");
        return;
      }
      setError(payload.error ?? DELETE_COPY.network);
      setPhase("ready");
      return;
    }
    // Gone on the server: now this browser. The session is already dead, so
    // signOut only clears it locally; the settings this site kept go with it.
    await supabase.auth.signOut().catch(() => {});
    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
    } catch {
      // private mode can refuse storage; nothing was kept there anyway
    }
    setPhase("done");
  }

  if (phase === "checking") return <div className="mt-8" aria-busy="true" />;

  if (phase === "done") {
    return (
      <section data-delete-done="" className="mt-8 rounded-3xl border border-white/10 bg-black/20 p-5 sm:p-7">
        <Both copy={DELETE_COPY.done} className="text-base font-semibold text-white" />
        <p className="mt-5">
          <a href="/" className="text-amber-200 underline-offset-2 hover:underline">TAOS·LITE</a>
        </p>
      </section>
    );
  }

  if (phase === "signedOut") {
    return (
      <section data-delete-signed-out="" className="mt-8 rounded-3xl border border-white/10 bg-black/20 p-5 sm:p-7">
        <Both copy={DELETE_COPY.signedOut} className="text-base text-amber-50/80" />
        <p className="mt-5">
          <a
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-full bg-amber-300 px-5 text-sm font-semibold text-stone-950"
          >
            {DELETE_COPY.signIn.en} · <span lang="es">{DELETE_COPY.signIn.es}</span>
          </a>
        </p>
      </section>
    );
  }

  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;
  const deleting = phase === "deleting";
  return (
    <div className="mt-8 flex flex-col gap-4">
      <section className="rounded-3xl border border-white/10 bg-black/20 p-5 sm:p-7">
        {email ? <p className="mb-4 truncate text-sm text-amber-100/60">{email}</p> : null}
        <Both copy={DELETE_COPY.intro} className="text-base text-amber-50/90" />
        <h2 className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-amber-200/70">
          {DELETE_COPY.goneTitle.en} <span aria-hidden="true" className="px-1 text-amber-100/25">·</span>
          <span lang="es" className="text-amber-100/45">{DELETE_COPY.goneTitle.es}</span>
        </h2>
        <List items={DELETE_COPY.gone} />
        <h2 className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-amber-200/70">
          {DELETE_COPY.keptTitle.en} <span aria-hidden="true" className="px-1 text-amber-100/25">·</span>
          <span lang="es" className="text-amber-100/45">{DELETE_COPY.keptTitle.es}</span>
        </h2>
        <List items={DELETE_COPY.kept} />
      </section>

      <section className="rounded-3xl border border-red-400/30 bg-red-950/20 p-5 sm:p-7">
        <label htmlFor="delete-confirm" className="block text-sm text-amber-50/80">
          {DELETE_COPY.confirmLabel.en}
          <span lang="es" className="mt-0.5 block text-amber-100/45">{DELETE_COPY.confirmLabel.es}</span>
        </label>
        <input
          id="delete-confirm"
          data-delete-confirm=""
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={deleting}
          className="mt-3 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-base text-white outline-none focus:border-red-300/60"
        />
        <button
          type="button"
          data-delete-button=""
          onClick={() => void remove()}
          disabled={!ready || deleting}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-red-500 px-5 text-sm font-semibold text-white transition disabled:opacity-40"
        >
          {deleting ? (
            <>{DELETE_COPY.working.en} · <span lang="es">{DELETE_COPY.working.es}</span></>
          ) : (
            <>{DELETE_COPY.button.en} · <span lang="es">{DELETE_COPY.button.es}</span></>
          )}
        </button>
        {error ? (
          <p role="alert" data-delete-error="" className="mt-4 text-sm text-red-300">
            {typeof error === "string" ? error : <><span className="block">{error.en}</span><span lang="es" className="mt-1 block">{error.es}</span></>}
          </p>
        ) : null}
      </section>

      <Both copy={DELETE_COPY.questions} className="text-center text-[13px] text-amber-100/50" />
    </div>
  );
}
