// The 12 Days of TAOS — one spotlight a day on the signed-in home screen.
//
// THIS FILE IS THE COPY. Tom and Liz: edit the words here, nothing else needs
// to change. Each entry is keyed by its day IN TAOS (America/Denver), runs
// from midnight to midnight there, and has:
//
//   title  — a few words
//   line   — one sentence
//   links  — one or two features, each a path on taoslite.com and a label
//   video  — optional: a short how-to, played from the banner, from the
//            public watch page /12days/<day> and (as its poster) in the
//            emails. Both are files in public/holiday/video/, named by day:
//            <day>.mp4 (1080x1920 H.264) and <day>.jpg (its poster). A day
//            without `video` simply has no Watch button and no email image.
//
// Every link must be a screen EVERY signed-in account can open during the
// window (tests/holiday-banner.test.ts checks each path is a real app/ route
// and not one of the founder-only ones). Spanish: pendiente de revisión por
// Liz — every `es` string below was written by an agent on 2026-12-22.
//
// Dec 24 is the welcome (the Ghost of TAOS Past); Dec 25 – Jan 5 are the
// twelve days themselves.

export interface SpotlightText {
  en: string;
  es: string;
}

export interface SpotlightLink {
  /** A path on the site, like "/live". */
  href: string;
  label: SpotlightText;
}

export interface SpotlightVideo {
  /** Site path of the MP4, like "/holiday/video/2026-12-25.mp4". */
  src: string;
  /** Site path of its JPEG poster, like "/holiday/video/2026-12-25.jpg". */
  poster: string;
}

export interface Spotlight {
  /** The day in Taos, YYYY-MM-DD. */
  day: string;
  title: SpotlightText;
  line: SpotlightText;
  links: SpotlightLink[];
  /** A how-to video for the day, if one has been made. */
  video?: SpotlightVideo;
}

/** The words around a spotlight's video, the same on every day. */
export const SPOTLIGHT_VIDEO_COPY = {
  watch: { en: "Watch", es: "Ver" }, // pendiente de revisión por Liz
  watchVideo: { en: "Watch the video", es: "Ver el video" }, // pendiente de revisión por Liz
  close: { en: "Close", es: "Cerrar" }, // pendiente de revisión por Liz
  openTaos: { en: "Open TAOS", es: "Abrir TAOS" } // pendiente de revisión por Liz
} as const;

export const SPOTLIGHTS: Spotlight[] = [
  {
    day: "2026-12-24",
    title: { en: "The 12 Days of TAOS start now", es: "Empiezan los 12 Días de TAOS" }, // pendiente de revisión por Liz
    line: {
      en: "Everything in TAOS is free for your account through January 5. Our gift, from Taos.",
      es: "Todo TAOS es gratis para tu cuenta hasta el 5 de enero. Nuestro regalo, desde Taos." // pendiente de revisión por Liz
    },
    links: [{ href: "/guide", label: { en: "See what's inside", es: "Mira todo lo que hay" } }] // pendiente de revisión por Liz
  },
  {
    day: "2026-12-25",
    title: { en: "Day 1 · Live and Photo translate", es: "Día 1 · En vivo y traducir fotos" }, // pendiente de revisión por Liz
    line: {
      en: "Put one phone between you and just talk. Or point the camera at a menu, a sign, a card, and read it in your language.",
      es: "Pon un teléfono entre los dos y hablen. O apunta la cámara a un menú, un letrero o una tarjeta y léelo en tu idioma." // pendiente de revisión por Liz
    },
    links: [
      { href: "/live", label: { en: "Open Live", es: "Abrir En vivo" } }, // pendiente de revisión por Liz
      { href: "/vision", label: { en: "Translate a photo", es: "Traducir una foto" } } // pendiente de revisión por Liz
    ],
    video: { src: "/holiday/video/2026-12-25.mp4", poster: "/holiday/video/2026-12-25.jpg" }
  },
  {
    day: "2026-12-26",
    title: { en: "Day 2 · Chat and TAOS for Mac", es: "Día 2 · Chat y TAOS para Mac" }, // pendiente de revisión por Liz
    line: {
      en: "Write to each other, each in your own language. And on a Mac: hold a key, talk, and your words appear wherever you type.",
      es: "Escríbanse, cada uno en su idioma. Y en una Mac: mantén una tecla, habla y tus palabras aparecen donde escribas." // pendiente de revisión por Liz
    },
    links: [
      { href: "/chat", label: { en: "Open Chat", es: "Abrir Chat" } }, // pendiente de revisión por Liz
      { href: "/mac", label: { en: "Get TAOS for Mac", es: "Descargar TAOS para Mac" } } // pendiente de revisión por Liz
    ],
    video: { src: "/holiday/video/2026-12-26.mp4", poster: "/holiday/video/2026-12-26.jpg" }
  },
  {
    day: "2026-12-27",
    title: { en: "Day 3 · Taokie and Table", es: "Día 3 · Taokie y Mesa" }, // pendiente de revisión por Liz
    line: {
      en: "Tap, talk, send: a walkie-talkie that speaks their language. And around a table, everyone hears everyone.",
      es: "Toca, habla, envía: un walkie-talkie que habla su idioma. Y alrededor de una mesa, todos se entienden." // pendiente de revisión por Liz
    },
    links: [
      { href: "/taokie", label: { en: "Try Taokie", es: "Probar Taokie" } }, // pendiente de revisión por Liz
      { href: "/tabletop", label: { en: "Open Table", es: "Abrir Mesa" } } // pendiente de revisión por Liz
      ],
    video: { src: "/holiday/video/2026-12-27.mp4", poster: "/holiday/video/2026-12-27.jpg" }
  },
  {
    day: "2026-12-28",
    title: { en: "Day 4 · Type it, hear it", es: "Día 4 · Escríbelo, escúchalo" }, // pendiente de revisión por Liz
    line: {
      en: "Type a message and hear it back in a warm, natural voice. The best voices are yours all twelve days.",
      es: "Escribe un mensaje y escúchalo en una voz cálida y natural. Las mejores voces son tuyas los doce días." // pendiente de revisión por Liz
    },
    links: [{ href: "/translate", label: { en: "Type & translate", es: "Escribir y traducir" } }], // pendiente de revisión por Liz
    video: { src: "/holiday/video/2026-12-28.mp4", poster: "/holiday/video/2026-12-28.jpg" }
  },
  {
    day: "2026-12-29",
    title: { en: "Day 5 · Tutor and Study", es: "Día 5 · Tutor y Estudio" }, // pendiente de revisión por Liz
    line: {
      en: "Practice out loud with a patient tutor, or study the words from your own conversations.",
      es: "Practica en voz alta con un tutor paciente, o estudia las palabras de tus propias conversaciones." // pendiente de revisión por Liz
    },
    links: [
      { href: "/tutor", label: { en: "Open Tutor", es: "Abrir Tutor" } }, // pendiente de revisión por Liz
      { href: "/study", label: { en: "Open Study", es: "Abrir Estudio" } } // pendiente de revisión por Liz
    ],
    video: { src: "/holiday/video/2026-12-29.mp4", poster: "/holiday/video/2026-12-29.jpg" }
  },
  {
    day: "2026-12-30",
    title: { en: "Day 6 · Your own voice", es: "Día 6 · Tu propia voz" }, // pendiente de revisión por Liz
    line: {
      en: "Record half a minute and hear yourself speak another language, in your own voice.",
      es: "Graba medio minuto y escúchate hablar otro idioma, con tu propia voz." // pendiente de revisión por Liz
    },
    links: [{ href: "/voz", label: { en: "Hear your voice", es: "Escuchar tu voz" } }], // pendiente de revisión por Liz
    video: { src: "/holiday/video/2026-12-30.mp4", poster: "/holiday/video/2026-12-30.jpg" }
  },
  {
    day: "2026-12-31",
    title: { en: "Day 7 · Love in Translation", es: "Día 7 · Amor en traducción" }, // pendiente de revisión por Liz
    line: {
      en: "You don't fall in love in sentences, you fall in love in stories. Here is ours, for the last night of the year.",
      es: "Uno no se enamora en frases, se enamora en historias. Aquí está la nuestra, para la última noche del año." // pendiente de revisión por Liz
    },
    links: [{ href: "/love-in-translation", label: { en: "Read the story", es: "Leer la historia" } }], // pendiente de revisión por Liz
    video: { src: "/holiday/video/2026-12-31.mp4", poster: "/holiday/video/2026-12-31.jpg" }
  },
  {
    day: "2027-01-01",
    title: { en: "Day 8 · Say the long thing", es: "Día 8 · Di lo que tengas que decir" }, // pendiente de revisión por Liz
    line: {
      en: "A new year deserves more than a sentence. On the home screen, one turn can run up to ten minutes.",
      es: "Un año nuevo merece más que una frase. En la pantalla principal, un turno puede durar hasta diez minutos." // pendiente de revisión por Liz
    },
    links: [{ href: "/", label: { en: "Start talking", es: "Empezar a hablar" } }], // pendiente de revisión por Liz
    video: { src: "/holiday/video/2027-01-01.mp4", poster: "/holiday/video/2027-01-01.jpg" }
  },
  {
    day: "2027-01-02",
    title: { en: "Day 9 · Live, hands-free", es: "Día 9 · En vivo, sin tocar" }, // pendiente de revisión por Liz
    line: {
      en: "Turn on Auto-detect in Live and TAOS works out who is speaking, so nobody has to touch the phone.",
      es: "Activa Detección automática en En vivo y TAOS sabe quién está hablando, sin que nadie toque el teléfono." // pendiente de revisión por Liz
    },
    links: [{ href: "/live", label: { en: "Open Live", es: "Abrir En vivo" } }] // pendiente de revisión por Liz
  },
  {
    day: "2027-01-03",
    title: { en: "Day 10 · More than two languages", es: "Día 10 · Más de dos idiomas" }, // pendiente de revisión por Liz
    line: {
      en: "Tap + beside the language pills: TAOS speaks far more than English and Spanish. Bring the whole family in.",
      es: "Toca + junto a los idiomas: TAOS habla mucho más que inglés y español. Que entre toda la familia." // pendiente de revisión por Liz
    },
    links: [{ href: "/", label: { en: "Pick a language", es: "Elegir un idioma" } }] // pendiente de revisión por Liz
  },
  {
    day: "2027-01-04",
    title: { en: "Day 11 · Give TAOS to someone", es: "Día 11 · Regala TAOS" }, // pendiente de revisión por Liz
    line: {
      en: "The Share button on the home screen shows a QR code that opens TAOS on their phone. The guide shows them the rest.",
      es: "El botón Compartir en la pantalla principal muestra un código QR que abre TAOS en su teléfono. La guía les muestra el resto." // pendiente de revisión por Liz
    },
    links: [{ href: "/guide", label: { en: "Open the guide", es: "Abrir la guía" } }] // pendiente de revisión por Liz
  },
  {
    day: "2027-01-05",
    title: { en: "Day 12 · The last day of the gift", es: "Día 12 · El último día del regalo" }, // pendiente de revisión por Liz
    line: {
      en: "Everything stays free until midnight in Taos tonight. Subscribe and nothing changes tomorrow.",
      es: "Todo sigue gratis hasta la medianoche de hoy en Taos. Suscríbete y mañana nada cambia." // pendiente de revisión por Liz
    },
    links: [{ href: "/?subscribe=1", label: { en: "See the plans", es: "Ver los planes" } }] // pendiente de revisión por Liz
  }
];

/** The spotlight for a Taos day, or null outside the 12 Days. */
export function spotlightFor(day: string): Spotlight | null {
  return SPOTLIGHTS.find((s) => s.day === day) ?? null;
}

/** The public page that plays a day's video: /12days/<day>. */
export function spotlightVideoPath(day: string): string {
  return `/12days/${day}`;
}

/** The spotlight for a day, only if it has a video (else null). */
export function spotlightWithVideo(day: string): (Spotlight & { video: SpotlightVideo }) | null {
  const spot = spotlightFor(day);
  return spot?.video ? (spot as Spotlight & { video: SpotlightVideo }) : null;
}
