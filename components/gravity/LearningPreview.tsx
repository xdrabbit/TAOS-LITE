"use client";

import { useEffect, useState, type ReactNode } from "react";
import { gravityEnabled } from "@/lib/release";
import { authHeaders } from "@/lib/authClient";
import { GravityHub } from "./GravityHub";

/** Mounted only with the preview flag on. Uses the existing server-validated founder fence. */
type PreviewProps = { userId: string; children?: ReactNode };
export function LearningPreview(props: PreviewProps): JSX.Element {
  return gravityEnabled() ? (
    <FounderLearningPreview {...props} />
  ) : (
    <>{props.children}</>
  );
}

function FounderLearningPreview({
  userId,
  children,
}: PreviewProps): JSX.Element {
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(
    () => new URLSearchParams(window.location.search).get("gravity") === "1",
  );
  useEffect(() => {
    let active = true;
    setAllowed(false);
    void (async () => {
      try {
        const response = await fetch("/api/founder", {
          method: "POST",
          headers: await authHeaders(),
          cache: "no-store",
        });
        if (active) setAllowed(response.status === 204);
      } catch {
        if (active) setAllowed(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);
  if (allowed && open)
    return (
      <GravityHub key={userId} userId={userId} onClose={() => setOpen(false)} />
    );
  return (
    <>
      {allowed ? (
        <div className="mx-auto max-w-md px-4 pt-4">
          <button
            type="button"
            className="min-h-[44px] w-full rounded-2xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-amber-100"
            onClick={() => setOpen(true)}
          >
            Learning hub · Today / Sessions / Arcade
          </button>
        </div>
      ) : null}
      {children}
    </>
  );
}
