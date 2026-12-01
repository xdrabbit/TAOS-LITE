"use client";

import { useCallback, useEffect, useState } from "react";
import { useGateEmail } from "@/components/FounderGate";
import { authHeaders, jsonAuthHeaders } from "@/lib/authClient";
import { grantInviteMessage } from "@/lib/call/grantInvite";
import { fill, type ChromeCopy } from "@/lib/chrome/copy";
import { isFounder } from "@/lib/release";

// "Give call access · Dar acceso a llamadas" — the founder's panel at the
// bottom of the /call lobby (Tom, 2026-12-01).
//
// A founder types a client's email, picks how long, and that account can use
// /call — and only /call — until the time runs out or the founder taps
// Revoke. The rules are in lib/call/grants.ts and the route is
// /api/call/grants; this file only draws them.
//
// Drawn for founders only. That is a courtesy, like every browser-side gate
// in this app (see components/FounderGate.tsx): the route re-asks isFounder()
// against a server-validated token, so a client who was granted /call and
// renders this by hand gets a 404 and an empty panel.
//
// Words follow the phone's owner (`c` is CallShell's copyFor(mine)), so Liz
// reads this in Spanish.

interface Grant {
  id: string;
  email: string;
  label: string | null;
  createdAt: string;
  expiresAt: string;
}

/** The three durations lib/call/grants.ts accepts, in hours. */
const DURATIONS = [2, 24, 168] as const;
const DEFAULT_HOURS = 24;

function durationLabel(hours: number, c: ChromeCopy): string {
  return hours >= 48
    ? fill(c.callGrantDays, { count: hours / 24 })
    : fill(c.callGrantHours, { count: hours });
}

/** "23 h 59 min left" — rounded DOWN, so it never promises a minute it lacks. */
export function timeLeftLabel(expiresAt: string, now: number, c: ChromeCopy): string {
  const ms = Math.max(0, Date.parse(expiresAt) - now);
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return fill(c.callGrantLeftDays, { days, hours });
  if (hours > 0) return fill(c.callGrantLeftHours, { hours, minutes });
  return fill(c.callGrantLeftMinutes, { minutes });
}

export function CallAccessGrants({ c }: { c: ChromeCopy }): JSX.Element | null {
  // Who is holding the phone, from the page gate that let them in.
  const founder = isFounder(useGateEmail());
  const [available, setAvailable] = useState(true);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [hours, setHours] = useState<number>(DEFAULT_HOURS);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [given, setGiven] = useState<{ email: string; hasAccount: boolean | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/call/grants", {
        headers: await authHeaders(),
        cache: "no-store"
      });
      if (!res.ok) return;
      const body = (await res.json()) as { available?: boolean; grants?: Grant[] };
      setAvailable(body.available !== false);
      setGrants(Array.isArray(body.grants) ? body.grants : []);
      setNow(Date.now());
    } catch {
      // The list is a convenience; the form below still says what happened.
    }
  }, []);

  useEffect(() => {
    if (!founder) return;
    void load();
    // The countdowns tick, and a grant that runs out drops off the list.
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [founder, load]);

  if (!founder) return null;

  async function give(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setGiven(null);
    setCopied(false);
    setSaving(true);
    try {
      const res = await fetch("/api/call/grants", {
        method: "POST",
        headers: await jsonAuthHeaders(),
        body: JSON.stringify({ email, label, hours })
      });
      if (res.status === 400) {
        setError(c.callGrantBadEmail);
        return;
      }
      if (res.status === 503) {
        setAvailable(false);
        return;
      }
      if (!res.ok) {
        setError(c.callGrantFailed);
        return;
      }
      const body = (await res.json()) as { grant: Grant; hasAccount: boolean | null };
      setGiven({ email: body.grant.email, hasAccount: body.hasAccount });
      setEmail("");
      setLabel("");
      await load();
    } catch {
      setError(c.callGrantFailed);
    } finally {
      setSaving(false);
    }
  }

  async function revoke(id: string): Promise<void> {
    if (revoking) return;
    setError(null);
    setRevoking(id);
    try {
      const res = await fetch(`/api/call/grants?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: await authHeaders()
      });
      // 404 is "already gone" — the list was stale. Either way, re-read it.
      if (!res.ok && res.status !== 404) setError(c.callGrantFailed);
      await load();
    } catch {
      setError(c.callGrantFailed);
    } finally {
      setRevoking(null);
    }
  }

  const invite = given ? grantInviteMessage(window.location.origin, given.email) : null;

  async function copyInvite(): Promise<void> {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.both);
      setCopied(true);
    } catch {
      // No clipboard (an old WebView, a denied permission): the message is on
      // screen in a selectable box, so it can still be copied by hand.
    }
  }

  const live = grants.filter((grant) => Date.parse(grant.expiresAt) > now);

  return (
    <section
      aria-label={c.callGrantTitle}
      className="rounded-2xl border border-white/10 bg-white/5 p-3"
    >
      <div className="text-xs uppercase tracking-[0.2em] text-amber-100/50">
        {c.callGrantTitle}
      </div>
      <p className="mt-1 text-xs text-amber-100/60">{c.callGrantBlurb}</p>

      {!available ? (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-2 text-sm text-amber-100">
          {c.callGrantUnavailable}
        </p>
      ) : (
        <form onSubmit={(event) => void give(event)} className="mt-3 flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-amber-100/60">
            {c.callGrantEmail}
            <input
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded-xl border border-white/10 bg-stone-950/60 px-3 py-2.5 text-base text-amber-50 outline-none focus:border-amber-300/60"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-amber-100/60">
            {c.callGrantLabel}
            <input
              type="text"
              maxLength={80}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className="rounded-xl border border-white/10 bg-stone-950/60 px-3 py-2.5 text-base text-amber-50 outline-none focus:border-amber-300/60"
            />
          </label>
          <div className="flex flex-col gap-1 text-xs text-amber-100/60">
            {c.callGrantDuration}
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={c.callGrantDuration}>
              {DURATIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={hours === option}
                  onClick={() => setHours(option)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-medium transition ${
                    hours === option
                      ? "border-amber-300 bg-amber-300 text-stone-950"
                      : "border-white/10 bg-white/5 text-amber-50"
                  }`}
                >
                  {durationLabel(option, c)}
                </button>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={saving || !email.trim()}
            className="mt-1 min-h-[44px] rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-stone-950 transition disabled:opacity-40"
          >
            {saving ? c.callGrantSaving : c.callGrantGive}
          </button>
        </form>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      {invite && given ? (
        <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3">
          <p className="text-sm text-emerald-100">{c.callGrantGiven}</p>
          {given.hasAccount === false ? (
            <p className="mt-1 text-xs text-amber-100/80">{c.callGrantNoAccount}</p>
          ) : null}
          <pre className="mt-2 select-all whitespace-pre-wrap break-words rounded-lg bg-stone-950/60 p-2 font-sans text-xs text-amber-50">
            {invite.both}
          </pre>
          <button
            type="button"
            onClick={() => void copyInvite()}
            className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-amber-50"
          >
            {copied ? c.callGrantCopied : c.callGrantCopy}
          </button>
        </div>
      ) : null}

      {available ? (
        <div className="mt-4">
          <div className="text-xs uppercase tracking-[0.2em] text-amber-100/50">
            {c.callGrantActive}
          </div>
          {live.length === 0 ? (
            <p className="mt-1 text-xs text-amber-100/50">{c.callGrantNone}</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {live.map((grant) => (
                <li
                  key={grant.id}
                  className="rounded-xl border border-white/10 bg-stone-950/40 p-3"
                >
                  <div className="break-all text-sm text-amber-50">{grant.email}</div>
                  {grant.label ? (
                    <div className="break-words text-xs text-amber-100/60">{grant.label}</div>
                  ) : null}
                  <div className="mt-1 text-xs text-amber-200">
                    {timeLeftLabel(grant.expiresAt, now, c)}
                  </div>
                  <button
                    type="button"
                    onClick={() => void revoke(grant.id)}
                    disabled={revoking !== null}
                    className="mt-2 min-h-[48px] w-full rounded-xl bg-red-500 px-4 py-3 text-base font-semibold text-white transition disabled:opacity-50"
                  >
                    {revoking === grant.id ? c.callGrantRevoking : c.callGrantRevoke}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
