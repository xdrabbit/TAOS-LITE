// The browser's way to ask "am I a founder?" (2026-12-04).
//
// The founder emails used to be a constant in lib/release.ts, which every page
// imports, so both addresses shipped to every visitor. Now the list is
// server-only (TAOS_FOUNDER_EMAILS) and isFounder() is always false in the
// browser; screens ask POST /api/founder with the session token instead.
// Only a YES is remembered (per user id): a "no" or a network error is asked
// again next time, so a founder is never stuck outside after a blip.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

const confirmed = new Set<string>();

export async function askFounder(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) return false;
    if (confirmed.has(session.user.id)) return true;
    const res = await fetch("/api/founder", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store"
    });
    if (res.status !== 204) return false;
    confirmed.add(session.user.id);
    return true;
  } catch {
    return false;
  }
}

/** False until the server says yes; re-asks on sign-in and sign-out. */
export function useFounder(): boolean {
  const [founder, setFounder] = useState(false);
  useEffect(() => {
    let live = true;
    const check = () => {
      void askFounder().then((yes) => {
        if (live) setFounder(yes);
      });
    };
    check();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") check();
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return founder;
}
