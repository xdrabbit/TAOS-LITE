import { ExitHome } from "@/components/ExitHome";
import { OPERATOR, type Block, type LegalDoc, type LegalVersion, type Lang } from "@/lib/legal/types";

// One page for /privacy, /terms and /support: the English document, then the
// Spanish one, with a jump link at the top. Plain text with mailto/https
// links made clickable, nothing else, so the words are all in lib/legal.

// A link stops before a full stop or comma that ends the sentence.
const LINK = /(https?:\/\/[^\s)]*[^\s).,;:]|[a-z]+@taoslite\.com)/g;

function linked(text: string): Array<string | JSX.Element> {
  return text.split(LINK).map((part, i) => {
    if (i % 2 === 0) return part;
    const href = part.includes("@") ? `mailto:${part}` : part;
    return (
      <a key={i} href={href} className="text-amber-200/90 underline underline-offset-2">
        {part}
      </a>
    );
  });
}

function Blocks({ blocks }: { blocks: Block[] }): JSX.Element {
  return (
    <>
      {blocks.map((b, i) =>
        typeof b === "string" ? (
          <p key={i} className="mt-3 text-base leading-relaxed text-amber-50/80">
            {linked(b)}
          </p>
        ) : (
          <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-amber-50/80">
            {b.map((item, j) => (
              <li key={j}>{linked(item)}</li>
            ))}
          </ul>
        )
      )}
    </>
  );
}

const UPDATED: Record<Lang, string> = { en: "Last updated", es: "Última actualización" };

function Version({ v, lang, updated }: { v: LegalVersion; lang: Lang; updated: string }): JSX.Element {
  return (
    <article lang={lang} id={lang} className="mt-10 scroll-mt-6">
      <h1 className="text-[clamp(1.8rem,6vw,2.6rem)] font-semibold leading-tight tracking-tight text-white">
        {v.title}
      </h1>
      <p className="mt-1 text-sm text-amber-100/50">
        {UPDATED[lang]}: {updated}
      </p>
      <Blocks blocks={v.intro} />
      {v.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-200/70">{s.heading}</h2>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </article>
  );
}

export function LegalPage({ doc }: { doc: LegalDoc }): JSX.Element {
  return (
    <main className="min-h-screen px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 py-2">
          <ExitHome />
          <a href="/" className="text-lg font-semibold tracking-tight text-amber-200">
            TAOS·LITE
          </a>
          <a href="#es" lang="es" className="ml-auto text-sm text-amber-100/70 underline-offset-2 hover:underline">
            Español ↓
          </a>
        </header>
        <Version v={doc.en} lang="en" updated={doc.updated} />
        <hr className="mt-14 border-amber-100/10" />
        <Version v={doc.es} lang="es" updated={doc.updated} />
        {/* The company behind the app, on every legal page: Apple matches the
            developer account's organization against the website. */}
        <footer className="mt-14 text-center text-xs text-amber-100/40">
          © {new Date().getFullYear()} {OPERATOR}
        </footer>
      </div>
    </main>
  );
}
