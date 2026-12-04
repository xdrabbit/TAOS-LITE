// The message a founder copies and sends to a client they have just granted
// /call to. Browser-safe: no server imports.
//
// ALWAYS in both languages, English first and Spanish under it. This is not
// chrome — it is read on somebody else's phone, by a person whose language
// the founder may be about to find out — so it does not follow the owner's
// language the way the panel around it does (lib/chrome/copy.ts).
//
// It says "Continue with Google" because that is the only way a new person
// makes an account today (components/SignIn.tsx): the grant is matched on the
// address Google hands back, so the client has to sign in with THAT address.
//
// Spanish: pendiente de revisión por Liz.

export interface GrantInvite {
  en: string;
  es: string;
  /** Both, as one block to paste into a message. */
  both: string;
}

export function grantInviteMessage(origin: string, email: string): GrantInvite {
  const base = origin.replace(/\/+$/, "");
  const en = [
    "To talk with me on a translated call:",
    `1. Open ${base} and tap "Continue with Google". Use this email: ${email}`,
    `2. Then open ${base}/call`,
    "It is free. I will send you the call link when we are ready."
  ].join("\n");
  const es = [
    "Para hablar conmigo en una llamada traducida:",
    `1. Abre ${base} y toca "Continue with Google". Usa este correo: ${email}`,
    `2. Luego abre ${base}/call`,
    "Es gratis. Te envío el enlace de la llamada cuando estemos listos."
  ].join("\n");
  return { en, es, both: `${en}\n\n${es}` };
}
