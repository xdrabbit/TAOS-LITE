// The Three Ghosts of TAOS — the four 12 Days emails. THIS FILE IS THE COPY.
//
// Tom and Liz: edit the words here. Each email goes to every account holder,
// in English and then in Spanish in the same message. The sender is
// lib/email/holiday.ts; the layout is lib/email/holidayRender.ts. Nothing in
// an email is about the person reading it — no name, no usage, nothing they
// said (the rule from the daily email: no user text in email, ever).
//
// Paragraphs are plain text. A blank-free, short, warm voice; no exclamation
// marks that sound like they want something.
//
// EVERY SPANISH STRING: pendiente de revisión por Liz (written by an agent,
// 2026-12-22).

export type HolidayEmailKind = "past" | "present" | "future" | "last";

export interface HolidayEmailSide {
  subject: string;
  preheader: string;
  title: string;
  paragraphs: string[];
  button: string;
}

export interface HolidayEmailCopy {
  /** The Taos day (America/Denver) it is sent on. */
  day: string;
  /** Where the button goes, a path on taoslite.com. */
  path: string;
  /** Carry the "Don't be a Scrooge" offer (Tom, 2026-12-22: Past and Present only). */
  scrooge: boolean;
  /** Show this day's 12 Days spotlight (content/holiday/spotlights.ts). */
  spotlightDay?: string;
  en: HolidayEmailSide;
  es: HolidayEmailSide;
}

/** The path that opens the plans (components/TranslatorShell.tsx, ?subscribe=1). */
export const SUBSCRIBE_PATH = "/?subscribe=1";

export const HOLIDAY_EMAILS: Record<HolidayEmailKind, HolidayEmailCopy> = {
  past: {
    day: "2026-12-24",
    path: "/",
    scrooge: true,
    en: {
      subject: "The Ghost of TAOS Past",
      preheader: "Two people, two languages, and the year TAOS grew up.",
      title: "The Ghost of TAOS Past",
      paragraphs: [
        "TAOS started this year as something small. Tom speaks English. Liz speaks Spanish. We wanted to talk to each other, not in phrasebook sentences but in our own words, about everything, so that a \"good morning\" or an \"I love you\" would land exactly the way it was meant.",
        "Then it grew. Today TAOS translates a conversation as it happens, on one phone or two. It reads a photo of a menu or a sign. It sits in the middle of a table so a whole family can talk. It has a chat, a tutor, a walkie-talkie, an app for the Mac, and voices that sound like people. And it speaks far more than English and Spanish.",
        "We still use it every day. You don't fall in love in sentences, you fall in love in stories, and TAOS is how ours gets told.",
        "Starting today and through January 5, everything in TAOS is free for your account. These are the 12 Days of TAOS. Tomorrow, the Ghost of TAOS Present will tell you more."
      ],
      button: "Open TAOS"
    },
    es: {
      subject: "El Fantasma de TAOS Pasado",
      preheader: "Dos personas, dos idiomas, y el año en que TAOS creció.",
      title: "El Fantasma de TAOS Pasado",
      paragraphs: [
        "TAOS empezó este año como algo pequeño. Tom habla inglés. Liz habla español. Queríamos hablar entre nosotros, no con frases de diccionario sino con nuestras propias palabras, de todo, para que un \"buenos días\" o un \"te amo\" llegara tal como se quería decir.",
        "Y creció. Hoy TAOS traduce una conversación mientras sucede, en un teléfono o en dos. Lee la foto de un menú o de un letrero. Se pone en medio de la mesa para que toda una familia pueda hablar. Tiene chat, tutor, walkie-talkie, una app para Mac y voces que suenan como personas. Y habla muchos más idiomas que inglés y español.",
        "Todavía lo usamos todos los días. Uno no se enamora en frases, se enamora en historias, y TAOS es como contamos la nuestra.",
        "Desde hoy y hasta el 5 de enero, todo TAOS es gratis para tu cuenta. Son los 12 Días de TAOS. Mañana, el Fantasma de TAOS Presente te contará más."
      ],
      button: "Abrir TAOS"
    }
  },

  present: {
    day: "2026-12-25",
    path: "/",
    scrooge: true,
    spotlightDay: "2026-12-25",
    en: {
      subject: "The Ghost of TAOS Present: everything is free through January 5",
      preheader: "Our gift to you, and the first of the 12 Days.",
      title: "The Ghost of TAOS Present",
      paragraphs: [
        "Merry Christmas. Here is our gift: through January 5, your TAOS account gets everything TAOS does, free. Unlimited translation, the best voices, ten-minute turns, more time with the tutor, Taokie, all of it. You don't have to do anything. It's already on.",
        "These are the 12 Days of TAOS. Every day until January 5, the TAOS home screen shows you one thing worth trying. Here is Day 1:"
      ],
      button: "Open TAOS"
    },
    es: {
      subject: "El Fantasma de TAOS Presente: todo es gratis hasta el 5 de enero",
      preheader: "Nuestro regalo para ti, y el primero de los 12 Días.",
      title: "El Fantasma de TAOS Presente",
      paragraphs: [
        "Feliz Navidad. Este es nuestro regalo: hasta el 5 de enero, tu cuenta de TAOS tiene todo lo que TAOS hace, gratis. Traducción ilimitada, las mejores voces, turnos de diez minutos, más tiempo con el tutor, Taokie, todo. No tienes que hacer nada. Ya está activado.",
        "Son los 12 Días de TAOS. Cada día hasta el 5 de enero, la pantalla principal de TAOS te muestra algo que vale la pena probar. Este es el Día 1:"
      ],
      button: "Abrir TAOS"
    }
  },

  future: {
    day: "2026-12-26",
    path: "/mac",
    scrooge: false,
    spotlightDay: "2026-12-26",
    en: {
      subject: "The Ghost of TAOS Future",
      preheader: "A small leak about what's coming.",
      title: "The Ghost of TAOS Future",
      paragraphs: [
        "The last ghost shows what's coming, so here is a leak.",
        "TAOS Lite, the TAOS you use today in your browser, is becoming a native app for iPhone and Android.",
        "It follows TAOS Dictate, our new dictation app and keyboard: say it however it comes out and get clean text back, in the style and the language you choose, right where you're typing. The iPhone version is in App Store review now. Coming soon.",
        "If you have a Mac, you don't have to wait. TAOS for Mac is ready today at taoslite.com/mac: hold a key, talk, and your words are typed wherever you are.",
        "Coming in 2027: TAOS answers your phone, in your language and theirs.",
        "Everything in TAOS is still free for you through January 5. Today's spotlight:"
      ],
      button: "Get TAOS for Mac"
    },
    es: {
      subject: "El Fantasma de TAOS Futuro",
      preheader: "Un pequeño adelanto de lo que viene.",
      title: "El Fantasma de TAOS Futuro",
      paragraphs: [
        "El último fantasma muestra lo que viene, así que aquí va un adelanto.",
        "TAOS Lite, el TAOS que hoy usas en el navegador, se está convirtiendo en una app para iPhone y Android.",
        "Llega después de TAOS Dictate, nuestra nueva app y teclado de dictado: dilo como te salga y recibe un texto limpio, en el estilo y el idioma que elijas, justo donde estás escribiendo. La versión para iPhone está en revisión en la App Store. Muy pronto.",
        "Si tienes una Mac, no tienes que esperar. TAOS para Mac ya está disponible en taoslite.com/mac: mantén una tecla, habla y tus palabras se escriben donde estés.",
        "Llega en 2027: TAOS contesta tu teléfono, en tu idioma y en el suyo.",
        "Todo TAOS sigue gratis para ti hasta el 5 de enero. Lo de hoy:"
      ],
      button: "Descargar TAOS para Mac"
    }
  },

  last: {
    day: "2027-01-05",
    path: SUBSCRIBE_PATH,
    scrooge: false,
    en: {
      subject: "The last day of the gift",
      preheader: "Everything in TAOS is free until midnight tonight, Taos time.",
      title: "The last day of the gift",
      paragraphs: [
        "Today is the twelfth day. Everything in TAOS stays free for your account until midnight tonight, Taos time.",
        "Tomorrow a free account goes back to the free plan: 25 translations a month, five-minute turns and 15 tutor minutes. Nothing you made is lost, and what you translated during the 12 Days doesn't count against your free translations.",
        "If TAOS became part of your days, keep it. Basic is $5.99 a month for unlimited translation. Premium is $19.99 a month with 200 tutor minutes. Subscribe today and nothing changes tomorrow.",
        "Thanks to everyone who subscribed during the 12 Days, and to everyone who tried something new with someone they love."
      ],
      button: "See the plans"
    },
    es: {
      subject: "El último día del regalo",
      preheader: "Todo TAOS es gratis hasta la medianoche de hoy, hora de Taos.",
      title: "El último día del regalo",
      paragraphs: [
        "Hoy es el día doce. Todo TAOS sigue gratis para tu cuenta hasta la medianoche de hoy, hora de Taos.",
        "Mañana una cuenta gratuita vuelve al plan gratis: 25 traducciones al mes, turnos de cinco minutos y 15 minutos de tutor. No se pierde nada de lo que hiciste, y lo que tradujiste durante los 12 Días no cuenta para tus traducciones gratis.",
        "Si TAOS se volvió parte de tus días, quédate con él. Basic cuesta $5.99 al mes con traducción ilimitada. Premium cuesta $19.99 al mes con 200 minutos de tutor. Suscríbete hoy y mañana nada cambia.",
        "Gracias a todos los que se suscribieron durante los 12 Días, y a todos los que probaron algo nuevo con alguien a quien quieren."
      ],
      button: "Ver los planes"
    }
  }
};

/**
 * "Don't be a Scrooge" (Tom, 2026-12-22). A GIFT CARD, not tickets to a
 * showing. Winners are not tracked in code: Tom pulls the first five
 * subscriptions of the window from Stripe by hand.
 */
export const SCROOGE = {
  en: {
    title: "Don't be a Scrooge",
    body: "The first 5 people to subscribe to TAOS during the 12 Days get a movie gift card for two tickets to see Johnny Depp as Scrooge in Ebenezer: A Christmas Carol, on us. We'll email you about your gift card.",
    link: "Subscribe to TAOS"
  },
  es: {
    title: "No seas un Scrooge",
    body: "Las primeras 5 personas que se suscriban a TAOS durante los 12 Días reciben, de nuestra parte, una tarjeta de regalo de cine para dos entradas para ver a Johnny Depp como Scrooge en Ebenezer: A Christmas Carol. Te escribiremos por correo sobre tu tarjeta de regalo.",
    link: "Suscribirme a TAOS"
  }
} as const;

/** The shared lines of every 12 Days email. */
export const HOLIDAY_EMAIL_CHROME = {
  en: {
    signoff: "Tom and Liz",
    why: "You're getting this because you have a TAOS account. Unsubscribing stops all email from TAOS.",
    unsubscribe: "Unsubscribe"
  },
  es: {
    signoff: "Tom y Liz",
    why: "Recibes esto porque tienes una cuenta de TAOS. Si cancelas la suscripción, TAOS no te enviará más correos.",
    unsubscribe: "Cancelar suscripción"
  }
} as const;
