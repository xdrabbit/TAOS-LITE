import type { LegalDoc } from "./types";
import { OPERATOR, PRIVACY_EMAIL } from "./types";

// /privacy (2026-12-08): the privacy policy for the website and every TAOS
// app, written from what the code does (taos-lite e2c1554, taos-dictate
// 780b838, taos-android 85fb646). If a feature starts storing, sending or
// keeping something new, this page changes with it.
// Anything in [[double brackets]] is still to come from Tom, and
// tests/legal-pages.test.ts fails until none are left.
// Spanish pendiente de revisión por Liz.

export const PRIVACY_DOC: LegalDoc = {
  updated: "2026-12-26",
  en: {
    title: "Privacy Policy",
    intro: [
      `TAOS is run by ${OPERATOR} ("we"). This policy covers taoslite.com and the TAOS apps and keyboards for iPhone, iPad, Mac and Android. It says what we collect, where it goes, how long we keep it, and what you can do about it.`,
      "The short version: we use your words to transcribe, translate and read them aloud for you. We don't sell your data, we don't show ads, and we don't use analytics or tracking tools."
    ],
    sections: [
      {
        heading: "What we collect",
        blocks: [
          [
            "Your account: your email address, and your name and photo if you sign in with Google.",
            "What you say and type into TAOS: recordings, text, and photos you choose to translate.",
            "Your history: on the website, each translation you make while signed in (what was said, the translation and the languages) is saved so you can see it again. Conversations in Chat, including voice messages, are saved for you and the other person.",
            "Payments: if you buy something, our payment processor, Stripe, handles your card. We keep your subscription status and what you bought, never your card number.",
            "Basic service records: when you use Read aloud, we log which voice and engine were used, how long the text was, and the kind of device and browser. We don't log the text itself.",
            "Daily use of TAOS Dictate: how many seconds you dictated and how many requests you made each day, so we can give everyone a free daily amount. Never what you said."
          ],
          "TAOS Dictate (the app) doesn't keep your dictations on our server. The audio and text pass through to be transcribed, cleaned up and translated, and the result comes back to your device.",
          "There are two exceptions, both your choice. If \"Also save at taoslite.com\" is on when you use Live in the app, the text of that conversation (never the audio) is saved to your account on the website. And if you tap \"Report this result\", the text you report and your reason are sent to us so we can look into it."
        ]
      },
      {
        heading: "Other people's words",
        blocks: [
          "TAOS translates conversations, so it also hears the people you talk with. When you translate a conversation on the website while signed in, their side is saved in your history along with yours. Please let people know when you're using TAOS with them."
        ]
      },
      {
        heading: "Where your words go",
        blocks: [
          "We use these companies to run TAOS. Each receives only what it needs for its part:",
          [
            "OpenAI: recordings, text and photos, to transcribe, clean up, translate and describe them.",
            "ElevenLabs, OpenAI, Google or Fish Audio: the text you ask TAOS to read aloud, to make the speech.",
            "Microsoft Azure: speech and text in some features, such as pronunciation practice, where they're turned on.",
            "Supabase: our database and file storage, where your account and history are kept.",
            "Vercel: hosting for the website and server.",
            "Cloudflare: relays the connection for calls.",
            "Stripe: payments.",
            "Resend: sends email, only if you sign up for reminder emails.",
            "Google: sign-in, if you choose Sign in with Google."
          ],
          "Your data may be processed in the United States and other countries where these companies operate."
        ]
      },
      {
        heading: "Copies of your voice",
        blocks: [
          "Some features can make a temporary copy of your voice so a translation can be spoken in it. The sample you record goes to ElevenLabs to create the voice. We delete the copied voice when you finish, or after 10 minutes at most. These features are for people 18 and older, and only for your own voice."
        ]
      },
      {
        heading: "On your device",
        blocks: [
          [
            "The website keeps your sign-in and your settings in your browser's storage. One feature that lets you try a copied voice without an account sets a cookie to count tries.",
            "The apps keep your settings, and your notebooks, on your device. On iPhone and iPad, notebooks are also backed up to your own iCloud Drive. On Android they aren't backed up.",
            "The TAOS keyboard sends only what you dictate, never what you type."
          ]
        ]
      },
      {
        heading: "How long we keep it",
        blocks: [
          [
            "Translation history and Chat: until you clear them or delete your account. When you delete your account, conversations you shared stay with the other person, shown as from a deleted account.",
            "Live conversations saved from the app: until you delete them on the website or delete your account.",
            "Results you report: until you delete your account, or ask us to delete them.",
            "Dictations in the app: not kept on our server. The daily count of seconds and requests is kept until you delete your account.",
            "Read-aloud records: 90 days.",
            "Uploaded videos: deleted once they've been processed.",
            "Copied voices: deleted when you finish, or within 10 minutes.",
            "Payment records: kept as long as the law requires for tax and accounting."
          ],
          "After deletion, copies may remain in our providers' backups for a short time until they're replaced."
        ]
      },
      {
        heading: "Your choices",
        blocks: [
          [
            "Delete your account and what it holds: in the app's Settings, or at https://taoslite.com/delete-account.",
            "Clear your translation history at any time on the website.",
            `Ask for a copy of your data, or to correct or delete it: write to ${PRIVACY_EMAIL}. We'll answer within 30 days.`
          ]
        ]
      },
      {
        heading: "Children",
        blocks: [
          `TAOS isn't meant for children under 13, and we don't knowingly collect their data. If you think a child has given us data, write to ${PRIVACY_EMAIL} and we'll delete it.`
        ]
      },
      {
        heading: "Changes and contact",
        blocks: [
          "If we change this policy in a way that matters, we'll say so in TAOS or by email before it takes effect.",
          `Questions or requests: ${PRIVACY_EMAIL}. ${OPERATOR}, 7533 S Center View Ct #4317, West Jordan, UT 84084, USA.`
        ]
      }
    ]
  },
  es: {
    title: "Política de privacidad",
    intro: [
      `TAOS es operado por ${OPERATOR} («nosotros»). Esta política cubre taoslite.com y las apps y teclados de TAOS para iPhone, iPad, Mac y Android. Explica qué recopilamos, a dónde va, cuánto tiempo lo guardamos y qué puedes hacer al respecto.`,
      "En pocas palabras: usamos tus palabras para transcribirlas, traducirlas y leerlas en voz alta para ti. No vendemos tus datos, no mostramos anuncios y no usamos herramientas de análisis ni de rastreo."
    ],
    sections: [
      {
        heading: "Qué recopilamos",
        blocks: [
          [
            "Tu cuenta: tu correo electrónico, y tu nombre y foto si inicias sesión con Google.",
            "Lo que dices y escribes en TAOS: grabaciones, texto y las fotos que decidas traducir.",
            "Tu historial: en la web, cada traducción que haces con la sesión iniciada (lo que se dijo, la traducción y los idiomas) se guarda para que puedas volver a verla. Las conversaciones en Chat, incluidos los mensajes de voz, se guardan para ti y para la otra persona.",
            "Pagos: si compras algo, nuestro procesador de pagos, Stripe, maneja tu tarjeta. Guardamos el estado de tu suscripción y lo que compraste, nunca el número de tu tarjeta.",
            "Registros básicos del servicio: cuando usas Leer en voz alta, registramos qué voz y qué motor se usaron, el largo del texto y el tipo de dispositivo y navegador. No registramos el texto.",
            "Uso diario de TAOS Dictate: cuántos segundos dictaste y cuántas solicitudes hiciste cada día, para dar a todos una cantidad gratis diaria. Nunca lo que dijiste."
          ],
          "TAOS Dictate (la app) no guarda tus dictados en nuestro servidor. El audio y el texto pasan para ser transcritos, limpiados y traducidos, y el resultado vuelve a tu dispositivo.",
          "Hay dos excepciones, y las dos las decides tú. Si «Guardar también en taoslite.com» está activado cuando usas En vivo en la app, el texto de esa conversación (nunca el audio) se guarda en tu cuenta en la web. Y si tocas «Reportar este resultado», el texto que reportas y el motivo se nos envían para que podamos revisarlo."
        ]
      },
      {
        heading: "Las palabras de otras personas",
        blocks: [
          "TAOS traduce conversaciones, así que también escucha a las personas con quienes hablas. Cuando traduces una conversación en la web con la sesión iniciada, su parte se guarda en tu historial junto con la tuya. Por favor avisa a las personas cuando uses TAOS con ellas."
        ]
      },
      {
        heading: "A dónde van tus palabras",
        blocks: [
          "Usamos estas empresas para que TAOS funcione. Cada una recibe solo lo que necesita para su parte:",
          [
            "OpenAI: grabaciones, texto y fotos, para transcribirlos, limpiarlos, traducirlos y describirlos.",
            "ElevenLabs, OpenAI, Google o Fish Audio: el texto que pides que TAOS lea en voz alta, para crear el audio.",
            "Microsoft Azure: voz y texto en algunas funciones, como la práctica de pronunciación, donde están activadas.",
            "Supabase: nuestra base de datos y almacenamiento de archivos, donde se guardan tu cuenta y tu historial.",
            "Vercel: alojamiento del sitio web y del servidor.",
            "Cloudflare: retransmite la conexión de las llamadas.",
            "Stripe: pagos.",
            "Resend: envía correos, solo si te suscribes a los recordatorios.",
            "Google: inicio de sesión, si eliges Iniciar sesión con Google."
          ],
          "Tus datos pueden procesarse en Estados Unidos y en otros países donde operan estas empresas."
        ]
      },
      {
        heading: "Copias de tu voz",
        blocks: [
          "Algunas funciones pueden crear una copia temporal de tu voz para que una traducción se diga con ella. La muestra que grabas va a ElevenLabs para crear la voz. Eliminamos la voz copiada cuando terminas, o a más tardar después de 10 minutos. Estas funciones son para mayores de 18 años, y solo para tu propia voz."
        ]
      },
      {
        heading: "En tu dispositivo",
        blocks: [
          [
            "La web guarda tu sesión y tus ajustes en el almacenamiento de tu navegador. Una función que deja probar una voz copiada sin cuenta usa una cookie para contar los intentos.",
            "Las apps guardan tus ajustes y tus cuadernos en tu dispositivo. En iPhone y iPad, los cuadernos también se respaldan en tu propio iCloud Drive. En Android no se respaldan.",
            "El teclado TAOS solo envía lo que dictas, nunca lo que escribes."
          ]
        ]
      },
      {
        heading: "Cuánto tiempo lo guardamos",
        blocks: [
          [
            "Historial de traducciones y Chat: hasta que los borres o elimines tu cuenta. Cuando eliminas tu cuenta, las conversaciones que compartiste se quedan con la otra persona, como de una cuenta eliminada.",
            "Conversaciones de En vivo guardadas desde la app: hasta que las borres en la web o elimines tu cuenta.",
            "Resultados que reportas: hasta que elimines tu cuenta o nos pidas borrarlos.",
            "Dictados en la app: no se guardan en nuestro servidor. El conteo diario de segundos y solicitudes se guarda hasta que elimines tu cuenta.",
            "Registros de Leer en voz alta: 90 días.",
            "Videos subidos: se eliminan una vez procesados.",
            "Voces copiadas: se eliminan cuando terminas, o en 10 minutos.",
            "Registros de pago: se guardan el tiempo que exige la ley para impuestos y contabilidad."
          ],
          "Después de eliminarlos, pueden quedar copias en los respaldos de nuestros proveedores por poco tiempo, hasta que se reemplacen."
        ]
      },
      {
        heading: "Tus opciones",
        blocks: [
          [
            "Elimina tu cuenta y lo que contiene: en los Ajustes de la app, o en https://taoslite.com/delete-account.",
            "Borra tu historial de traducciones cuando quieras en la web.",
            `Pide una copia de tus datos, o que los corrijamos o eliminemos: escribe a ${PRIVACY_EMAIL}. Respondemos en un plazo de 30 días.`
          ]
        ]
      },
      {
        heading: "Menores",
        blocks: [
          `TAOS no está pensado para menores de 13 años, y no recopilamos sus datos a sabiendas. Si crees que un menor nos dio datos, escribe a ${PRIVACY_EMAIL} y los eliminaremos.`
        ]
      },
      {
        heading: "Cambios y contacto",
        blocks: [
          "Si cambiamos esta política de una forma importante, lo diremos en TAOS o por correo antes de que entre en vigor.",
          `Preguntas o solicitudes: ${PRIVACY_EMAIL}. ${OPERATOR}, 7533 S Center View Ct #4317, West Jordan, UT 84084, USA.`
        ]
      }
    ]
  }
};
