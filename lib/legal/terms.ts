import type { LegalDoc } from "./types";
import { OPERATOR } from "./types";
import { SUPPORT_EMAIL } from "@/lib/about";

// /terms (2026-12-08): the terms of use for the website and the TAOS apps.
// Written plainly on purpose. Anything in [[double brackets]] is a fact still
// to come from Tom, and tests/legal-pages.test.ts fails until none are left.
// Spanish pendiente de revisión por Liz.

export const TERMS_DOC: LegalDoc = {
  updated: "2026-12-08",
  en: {
    title: "Terms of Use",
    intro: [
      `These terms cover taoslite.com and the TAOS apps and keyboards for iPhone, iPad, Mac and Android ("TAOS"), run by ${OPERATOR} ("we"). By using TAOS you agree to them. If you don't agree, please don't use TAOS.`
    ],
    sections: [
      {
        heading: "Who can use TAOS",
        blocks: [
          "You must be at least [[13]] years old to use TAOS. Features that make a copy of your own voice require you to be 18 or older.",
          "You're responsible for your account and for what's done with it. Keep access to your email safe, because that's how you sign in."
        ]
      },
      {
        heading: "What TAOS does, and its limits",
        blocks: [
          "TAOS uses AI services to transcribe speech, clean it up, change its style and translate it. AI can be wrong: it can mishear a word, miss a tone or choose the wrong meaning. Read what TAOS writes before you send it, and don't rely on it alone where a mistake could hurt someone, such as medical, legal, financial or emergency matters.",
          "Some features are in testing and may change, pause or end."
        ]
      },
      {
        heading: "Your content",
        blocks: [
          "What you say, type and upload stays yours. You give us permission to process it only to run TAOS for you: to transcribe, rewrite, translate, read aloud, and keep the history you choose to keep. The privacy policy at https://taoslite.com/privacy says where it goes and how long it's kept.",
          "Don't use TAOS for content you don't have the right to use, and only copy a voice that is your own or that you have its owner's permission to use."
        ]
      },
      {
        heading: "Fair use",
        blocks: [
          "Please don't:",
          [
            "break the law, or harass, threaten or deceive anyone with TAOS;",
            "impersonate a real person, including with a copied voice;",
            "try to get into accounts or data that aren't yours, or disrupt the service;",
            "copy, resell or automate TAOS at scale, or use it to build a competing service."
          ],
          "We may limit or close an account that does these things."
        ]
      },
      {
        heading: "Paid features",
        blocks: [
          "Some features may cost money. The price and what you get are shown before you pay. Purchases made through the App Store or Google Play also follow that store's terms, including its refund rules."
        ]
      },
      {
        heading: "Other services",
        blocks: [
          "TAOS relies on other companies to work, such as AI, voice and hosting providers. Their services can change or go down, which can affect TAOS."
        ]
      },
      {
        heading: "Ending",
        blocks: [
          "You can stop using TAOS and delete your account at any time, in the app's Settings or at https://taoslite.com/delete-account. We may stop offering TAOS or a feature. If we close the service, we'll try to give notice first."
        ]
      },
      {
        heading: "No warranty, and limits on liability",
        blocks: [
          "TAOS is provided \"as is\" and \"as available\", without warranties of any kind, to the extent the law allows. We aren't liable for indirect or consequential losses, or for harm caused by a mistaken transcription or translation. Where the law allows us to limit our liability, it is limited to the amount you paid us in the 12 months before the claim, or US$50 if you paid nothing. Some places don't allow these limits, so they may not apply to you."
        ]
      },
      {
        heading: "Changes and law",
        blocks: [
          "We may update these terms. If a change matters, we'll say so in TAOS or by email before it takes effect. These terms are governed by the laws of the State of [[STATE]], USA.",
          `Questions: ${SUPPORT_EMAIL}.`
        ]
      }
    ]
  },
  es: {
    title: "Condiciones de uso",
    intro: [
      `Estas condiciones cubren taoslite.com y las apps y teclados de TAOS para iPhone, iPad, Mac y Android («TAOS»), operados por ${OPERATOR} («nosotros»). Al usar TAOS las aceptas. Si no estás de acuerdo, por favor no uses TAOS.`
    ],
    sections: [
      {
        heading: "Quién puede usar TAOS",
        blocks: [
          "Debes tener al menos [[13]] años para usar TAOS. Las funciones que crean una copia de tu propia voz requieren tener 18 años o más.",
          "Eres responsable de tu cuenta y de lo que se haga con ella. Cuida el acceso a tu correo, porque así es como inicias sesión."
        ]
      },
      {
        heading: "Qué hace TAOS y sus límites",
        blocks: [
          "TAOS usa servicios de inteligencia artificial para transcribir la voz, limpiarla, cambiar su estilo y traducirla. La IA puede equivocarse: puede oír mal una palabra, perder el tono o elegir el sentido equivocado. Lee lo que escribe TAOS antes de enviarlo, y no dependas solo de él cuando un error pueda hacer daño, como en temas médicos, legales, financieros o de emergencia.",
          "Algunas funciones están en prueba y pueden cambiar, pausarse o terminar."
        ]
      },
      {
        heading: "Tu contenido",
        blocks: [
          "Lo que dices, escribes y subes sigue siendo tuyo. Nos das permiso para procesarlo solo para que TAOS funcione para ti: transcribir, reescribir, traducir, leer en voz alta y guardar el historial que decidas guardar. La política de privacidad en https://taoslite.com/privacy explica a dónde va y cuánto tiempo se guarda.",
          "No uses TAOS con contenido que no tengas derecho a usar, y solo copia una voz que sea tuya o que su dueño te haya permitido usar."
        ]
      },
      {
        heading: "Uso justo",
        blocks: [
          "Por favor no:",
          [
            "violes la ley, ni acoses, amenaces o engañes a nadie con TAOS;",
            "te hagas pasar por una persona real, tampoco con una voz copiada;",
            "intentes entrar en cuentas o datos que no son tuyos, ni interrumpas el servicio;",
            "copies, revendas o automatices TAOS a gran escala, ni lo uses para crear un servicio competidor."
          ],
          "Podemos limitar o cerrar una cuenta que haga estas cosas."
        ]
      },
      {
        heading: "Funciones de pago",
        blocks: [
          "Algunas funciones pueden costar dinero. El precio y lo que recibes se muestran antes de pagar. Las compras hechas en App Store o Google Play también siguen las condiciones de esa tienda, incluidas sus reglas de reembolso."
        ]
      },
      {
        heading: "Otros servicios",
        blocks: [
          "TAOS depende de otras empresas para funcionar, como proveedores de IA, de voz y de alojamiento. Sus servicios pueden cambiar o fallar, y eso puede afectar a TAOS."
        ]
      },
      {
        heading: "Terminación",
        blocks: [
          "Puedes dejar de usar TAOS y eliminar tu cuenta cuando quieras, en los Ajustes de la app o en https://taoslite.com/delete-account. Podemos dejar de ofrecer TAOS o una función. Si cerramos el servicio, intentaremos avisar antes."
        ]
      },
      {
        heading: "Sin garantía y límites de responsabilidad",
        blocks: [
          "TAOS se ofrece «tal cual» y «según disponibilidad», sin garantías de ningún tipo, en la medida en que la ley lo permita. No somos responsables de pérdidas indirectas o derivadas, ni de daños causados por una transcripción o traducción equivocada. Donde la ley nos permita limitar nuestra responsabilidad, se limita a lo que nos pagaste en los 12 meses anteriores al reclamo, o a 50 dólares estadounidenses si no pagaste nada. Algunos lugares no permiten estos límites, así que puede que no se apliquen a ti."
        ]
      },
      {
        heading: "Cambios y ley aplicable",
        blocks: [
          "Podemos actualizar estas condiciones. Si un cambio es importante, lo diremos en TAOS o por correo antes de que entre en vigor. Estas condiciones se rigen por las leyes del Estado de [[STATE]], EE. UU.",
          `Preguntas: ${SUPPORT_EMAIL}.`
        ]
      }
    ]
  }
};
