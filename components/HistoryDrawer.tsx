"use client";

import { useEffect, useState } from "react";
import {
  clearHistory,
  deleteHistoryItem,
  listHistory,
  type HistoryRow
} from "@/lib/supabase";
import { languageNative } from "@/lib/languages/catalog";

// The row header used to read out of a private
// `{ en: "English", es: "Español" }` with a fall-through to the raw code, so
// every turn that was not one of those two showed up as "bs → en" (8/19). It
// is the same two-language table the chat routes and the typing surface each
// kept privately; the catalog has held the answer for a hundred languages
// since 8/17. languageNative() is the one used in the picker rows, so a
// language reads the same here as it does on the pill that produced it.

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  } catch {
    return iso;
  }
}

export function HistoryDrawer({
  open,
  onClose,
  onReload
}: {
  open: boolean;
  onClose: () => void;
  /**
   * Reload · Recargar (Tom, 2026-12-05): put this row back on the home card to
   * hear it again, flip it or redo it. Given only the row's ID — the home
   * screen reads the row again itself, under row-level security, rather than
   * take this list's word for whose it is. Resolves to a message to show here
   * when it could not, or null once the card holds the turn (the home screen
   * closes the drawer). Without it there is no Reload button.
   */
  onReload?: (id: string) => Promise<string | null>;
}): JSX.Element | null {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The row being reloaded, and what went wrong with the last one — beside
  // its own button, not in place of the whole list.
  const [reloadingId, setReloadingId] = useState<string | null>(null);
  const [reloadError, setReloadError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    listHistory()
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load history · No se pudo cargar el historial.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  async function reload(id: string) {
    if (!onReload || reloadingId) return;
    setReloadingId(id);
    setReloadError(null);
    try {
      const message = await onReload(id);
      if (message) setReloadError({ id, message });
    } catch (e) {
      setReloadError({
        id,
        message: e instanceof Error ? e.message : "Could not reload · No se pudo recargar."
      });
    } finally {
      setReloadingId(null);
    }
  }

  async function remove(id: string) {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== id));
    try {
      await deleteHistoryItem(id);
    } catch (e) {
      setRows(prev);
      setError(e instanceof Error ? e.message : "Delete failed.");
    }
  }

  async function clearAll() {
    if (
      !window.confirm(
        "Delete your entire history? This can't be undone.\n¿Borrar todo el historial? No se puede deshacer."
      )
    ) {
      return;
    }
    const prev = rows;
    setRows([]);
    try {
      await clearHistory();
    } catch (e) {
      setRows(prev);
      setError(e instanceof Error ? e.message : "Clear failed.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[rgba(9,9,9,0.96)] backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/10 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <h2 className="text-lg font-semibold text-amber-200">History · Historial</h2>
        <div className="flex items-center gap-2">
          {rows.length > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="rounded-full border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-sm text-rose-200"
            >
              Clear all · Borrar
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-amber-100"
          >
            Close · Cerrar
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {loading ? (
          <p className="animate-pulse text-amber-100/60">Loading… · Cargando…</p>
        ) : error ? (
          <p className="text-rose-300">{error}</p>
        ) : rows.length === 0 ? (
          <p className="text-amber-100/50">No translations saved yet · Aún no hay traducciones.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <li
                key={row.id}
                className="rounded-2xl border border-white/10 bg-[rgba(20,16,14,0.86)] p-4"
              >
                <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-amber-100/40">
                  <span>
                    {languageNative(row.source_lang)} →{" "}
                    {languageNative(row.target_lang)} · {row.tone}
                  </span>
                  <span>{fmtTime(row.created_at)}</span>
                </div>
                <p className="text-lg font-medium leading-snug text-white">
                  {row.translation_text}
                </p>
                <p className="mt-2 text-sm text-amber-50/45">{row.original_text}</p>
                {/* Reload is the row's main action: 48 px tall and as wide as
                    the row allows. Delete keeps its size and sits a clear gap
                    away, so a thumb aiming at Reload does not land on it. */}
                <div className="mt-3 flex items-center gap-4">
                  {onReload ? (
                    <button
                      type="button"
                      data-history-reload=""
                      onClick={() => void reload(row.id)}
                      disabled={reloadingId !== null}
                      aria-label="Reload · Recargar"
                      className="flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 text-base font-medium text-amber-100 transition active:scale-[0.99] disabled:opacity-50"
                    >
                      <span aria-hidden="true" className="text-xl">
                        ↺
                      </span>
                      <span className="min-w-0">
                        {reloadingId === row.id ? "Loading… · Cargando…" : "Reload · Recargar"}
                      </span>
                    </button>
                  ) : (
                    <span className="flex-1" />
                  )}
                  <button
                    type="button"
                    onClick={() => void remove(row.id)}
                    className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-rose-200/90"
                  >
                    Delete · Eliminar
                  </button>
                </div>
                {reloadError?.id === row.id ? (
                  <p role="alert" className="mt-2 text-sm text-rose-300">
                    {reloadError.message}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
