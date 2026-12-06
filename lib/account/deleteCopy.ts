// The words on /delete-account (2026-12-06), English then Spanish, like /guide.
// They say the same as the iPhone app's Delete account confirmation, and the
// same rule as lib/account/deleteAccount.ts: a shared chat stays with the other
// person, because their side of it is theirs (Tom, 2026-12-04).
// Spanish: pendiente de revisión por Liz.

export interface Bi {
  en: string;
  es: string;
}

export const DELETE_COPY = {
  title: { en: "Delete your account", es: "Eliminar tu cuenta" },
  intro: {
    en: "This deletes your TAOS account and what it holds. It can't be undone.",
    es: "Esto elimina tu cuenta de TAOS y lo que contiene. No se puede deshacer."
  },
  goneTitle: { en: "What is deleted", es: "Qué se elimina" },
  gone: [
    { en: "Your account and your sign-in.", es: "Tu cuenta y tu inicio de sesión." },
    {
      en: "Your history: translations, dictations and notes saved online.",
      es: "Tu historial: traducciones, dictados y notas guardadas en línea."
    },
    { en: "Your recordings and the files you uploaded.", es: "Tus grabaciones y los archivos que subiste." },
    {
      en: "An active subscription is cancelled, so you won't be charged again.",
      es: "Una suscripción activa se cancela, así que no se te volverá a cobrar."
    },
    { en: "Chats no one else joined.", es: "Los chats a los que nadie más se unió." }
  ] as Bi[],
  keptTitle: { en: "What stays", es: "Qué se queda" },
  kept: [
    {
      en: "A chat you shared with someone stays with them: their side of it is theirs. They see “Deleted account” instead of you.",
      es: "Un chat que compartiste con alguien se queda con esa persona: su parte es suya. Verá “Cuenta eliminada” en lugar de ti."
    },
    {
      en: "Notebooks kept on your iPhone by the TAOS app: delete them in the app (Settings › Delete account), or delete the app.",
      es: "Los cuadernos que la app TAOS guarda en tu iPhone: elimínalos en la app (Ajustes › Eliminar cuenta), o borra la app."
    }
  ] as Bi[],
  confirmLabel: { en: "Type DELETE to confirm", es: "Escribe DELETE para confirmar" },
  button: { en: "Delete my account", es: "Eliminar mi cuenta" },
  working: { en: "Deleting…", es: "Eliminando…" },
  signedOut: {
    en: "Sign in first, then come back to this page.",
    es: "Primero inicia sesión y luego vuelve a esta página."
  },
  signIn: { en: "Sign in", es: "Iniciar sesión" },
  done: { en: "Your account was deleted.", es: "Tu cuenta fue eliminada." },
  network: {
    en: "Couldn't reach TAOS. Nothing was deleted — check your connection and try again.",
    es: "No se pudo conectar con TAOS. No se eliminó nada: revisa tu conexión e inténtalo otra vez."
  },
  questions: {
    en: "Questions: privacy@taoslite.com",
    es: "Preguntas: privacy@taoslite.com"
  }
} as const;

/** The word the server wants (POST /api/delete-account, { confirm: "DELETE" }). */
export const CONFIRM_WORD = "DELETE";
