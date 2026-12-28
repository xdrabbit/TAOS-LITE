import type { LegalDoc } from "./types";
import { PRIVACY_EMAIL } from "./types";
import { SUPPORT_EMAIL } from "@/lib/about";

// /support (2026-12-08): the address App Store Connect and Google Play ask
// for. How to reach us, then the questions people actually ask.
// Spanish pendiente de revisión por Liz.

export const SUPPORT_DOC: LegalDoc = {
  updated: "2026-12-25",
  en: {
    title: "Support",
    intro: [
      `Questions, problems or ideas: write to ${SUPPORT_EMAIL}. A person reads every message, and we answer in English or Spanish.`,
      "It helps to say which device you're on (iPhone, iPad, Mac, Android or the website) and what you were doing when it went wrong."
    ],
    sections: [
      {
        heading: "Signing in",
        blocks: [
          "On the website, sign in with Google.",
          "In the TAOS Dictate app, sign in with a code sent to your email: no password. Enter your email, then the code from the message. If it doesn't arrive within a minute or two, check your spam folder.",
          "TAOS Dictate is open to everyone. If you're new, entering your email creates your account. If you already use TAOS on the website, use the same email."
        ]
      },
      {
        heading: "The TAOS keyboard on iPhone and iPad",
        blocks: [
          [
            "Add it: Settings › General › Keyboard › Keyboards › Add New Keyboard › TAOS.",
            "To dictate from the keyboard, turn on Allow Full Access for TAOS in the same place. iOS asks for it before any keyboard can use the network or the microphone. Without it, the letter keys still work.",
            "Switch keyboards with the globe key.",
            "If the keyboard sits in the middle of the iPad screen, it is undocked. Switch to Apple's keyboard, touch and hold its keyboard key, and choose Dock."
          ],
          "The TAOS keyboard sends only what you dictate, never what you type."
        ]
      },
      {
        heading: "The TAOS keyboard on Android",
        blocks: [
          "Turn it on in Settings › General management › Keyboard list and default (the path varies by phone), then choose TAOS. Allow the microphone when TAOS asks."
        ]
      },
      {
        heading: "TAOS on Mac",
        blocks: [
          "The first time, macOS asks for the microphone and for Accessibility. Accessibility lets TAOS type the text into the app you're using. You can change both in System Settings › Privacy & Security."
        ]
      },
      {
        heading: "\"Nothing was heard\"",
        blocks: [
          "TAOS didn't find any speech in the recording. Check that the right microphone is allowed and not muted, then try again a little closer to the phone."
        ]
      },
      {
        heading: "Deleting your account",
        blocks: [
          "In the app: Settings › Delete account. On the web: https://taoslite.com/delete-account. Deleting removes your account and what it holds, on TAOS and on that device. Conversations you shared stay with the other person.",
          `Questions about your data: ${PRIVACY_EMAIL}, or read the privacy policy at https://taoslite.com/privacy.`
        ]
      }
    ]
  },
  es: {
    title: "Ayuda",
    intro: [
      `Preguntas, problemas o ideas: escríbenos a ${SUPPORT_EMAIL}. Una persona lee cada mensaje, y respondemos en español o en inglés.`,
      "Ayuda mucho que nos digas en qué dispositivo estás (iPhone, iPad, Mac, Android o la web) y qué hacías cuando falló."
    ],
    sections: [
      {
        heading: "Iniciar sesión",
        blocks: [
          "En la web, inicia sesión con Google.",
          "En la app TAOS Dictate, inicia sesión con un código que llega a tu correo, sin contraseña. Escribe tu correo y luego el código del mensaje. Si no llega en uno o dos minutos, revisa la carpeta de spam.",
          "TAOS Dictate está abierta para todos. Si es tu primera vez, al escribir tu correo se crea tu cuenta. Si ya usas TAOS en el sitio web, usa el mismo correo." // pendiente de revisión por Liz
        ]
      },
      {
        heading: "El teclado TAOS en iPhone y iPad",
        blocks: [
          [
            "Agrégalo: Ajustes › General › Teclado › Teclados › Agregar teclado nuevo › TAOS.",
            "Para dictar desde el teclado, activa Permitir acceso completo para TAOS en el mismo lugar. iOS lo pide antes de que cualquier teclado use la red o el micrófono. Sin él, las letras siguen funcionando.",
            "Cambia de teclado con la tecla del globo.",
            "Si el teclado queda en medio de la pantalla del iPad, está desacoplado. Cambia al teclado de Apple, mantén presionada su tecla de teclado y elige Acoplar."
          ],
          "El teclado TAOS solo envía lo que dictas, nunca lo que escribes."
        ]
      },
      {
        heading: "El teclado TAOS en Android",
        blocks: [
          "Actívalo en Ajustes › Administración general › Lista de teclados y predeterminado (la ruta cambia según el teléfono) y elige TAOS. Permite el micrófono cuando TAOS lo pida."
        ]
      },
      {
        heading: "TAOS en Mac",
        blocks: [
          "La primera vez, macOS pide el micrófono y Accesibilidad. Accesibilidad deja que TAOS escriba el texto en la app que estás usando. Puedes cambiar ambos en Ajustes del Sistema › Privacidad y seguridad."
        ]
      },
      {
        heading: "«No se escuchó nada»",
        blocks: [
          "TAOS no encontró voz en la grabación. Revisa que el micrófono correcto tenga permiso y no esté silenciado, y vuelve a intentarlo un poco más cerca del teléfono."
        ]
      },
      {
        heading: "Eliminar tu cuenta",
        blocks: [
          "En la app: Ajustes › Eliminar cuenta. En la web: https://taoslite.com/delete-account. Se eliminan tu cuenta y lo que contiene, en TAOS y en ese dispositivo. Las conversaciones que compartiste se quedan con la otra persona.",
          `Preguntas sobre tus datos: ${PRIVACY_EMAIL}, o lee la política de privacidad en https://taoslite.com/privacy.`
        ]
      }
    ]
  }
};
