// The home turn, kept on the phone until it has been translated.
//
// ── Why ────────────────────────────────────────────────────────────────────
// 2026-12-08: Liz recorded ten minutes of a serious conversation, tapped stop,
// and got "Problema de conexión". The audio was still in the page's memory,
// but there was no button to send it again, and it was gone the moment she
// recorded again or closed the app. Tom, 2026-12-09: "we don't want to lose
// the recording. We try the easy things, and if the easy things don't work,
// we save on the phone and we let the user know."
//
// So every second the recorder flushes is written HERE, to IndexedDB, as it
// is heard — not at the end, not only on failure. A turn is deleted only
// after its translation comes back, or when the person taps Borrar. If the
// network, the server or the app dies at any point, the turn is still on the
// phone and the home screen offers to send it.
//
// ── Shape ──────────────────────────────────────────────────────────────────
// Two stores. `turns`: one record per turn (direction, pair, mime, each
// chunk's length). `slices`: one record per one-second MediaRecorder slice,
// in order. A chunk's slices joined in order are the same file the recorder
// itself builds (lib/translate/chunkedRecorder.ts joins them the same way).
//
// ── Rules ──────────────────────────────────────────────────────────────────
// Never throws, never blocks the recorder: every call resolves, to null or
// false when IndexedDB is missing, full or refusing (private mode, an old
// WebView). Losing the safety net must never cost the turn itself.
//
// Safari can evict a website's storage after about seven days without a
// visit; a home-screen (installed) web app is exempt. Turns older than
// MAX_AGE_MS are pruned here anyway.

export const DB_NAME = "taos-home-turns";
const DB_VERSION = 1;
const TURNS = "turns";
const SLICES = "slices";

/** A saved turn older than this is pruned rather than offered. */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface SavedTurnMeta {
  id: string;
  /** Date.now() at the first tap. */
  createdAt: number;
  src: string;
  tgt: string;
  pair: [string, string];
  mime: string;
  /** Each closed chunk's length, ms, by index. */
  chunkMs: Record<number, number>;
  /** True once the speaker stopped (or the recorder ended the turn). */
  ended: boolean;
  /** The whole turn's length, ms, once ended. */
  recMs?: number;
}

export interface SavedSlice {
  turnId: string;
  chunk: number;
  seq: number;
  blob: Blob;
}

export interface SavedChunk {
  index: number;
  blob: Blob;
  /** The chunk's length; estimated from the slice count when it never closed. */
  ms: number;
}

export interface RecoveredTurn {
  meta: SavedTurnMeta;
  chunks: SavedChunk[];
  /** The whole turn's length, ms. */
  totalMs: number;
}

// ── Pure: slices → chunks ──────────────────────────────────────────────────

/**
 * Join a turn's slices into its chunks, in order. A chunk the recorder never
 * closed (the app was killed mid-chunk) has no recorded length, so it is
 * estimated at one second per slice — the recorder's flush interval.
 */
export function assembleChunks(meta: SavedTurnMeta, slices: SavedSlice[]): SavedChunk[] {
  const byChunk = new Map<number, SavedSlice[]>();
  for (const s of slices) {
    if (s.turnId !== meta.id || !s.blob || s.blob.size === 0) continue;
    const list = byChunk.get(s.chunk) ?? [];
    list.push(s);
    byChunk.set(s.chunk, list);
  }
  return [...byChunk.keys()]
    .sort((a, b) => a - b)
    .map((index) => {
      const list = byChunk.get(index)!.sort((a, b) => a.seq - b.seq);
      return {
        index,
        blob: new Blob(
          list.map((s) => s.blob),
          { type: meta.mime || list[0].blob.type || "audio/webm" }
        ),
        ms: meta.chunkMs[index] ?? list.length * 1000
      };
    });
}

/** The newest turn that is not `exclude`, not too old, and has audio. */
export function pickPending(metas: SavedTurnMeta[], now: number, exclude?: string | null): SavedTurnMeta | null {
  return (
    metas
      .filter((m) => m.id !== exclude && now - m.createdAt < MAX_AGE_MS)
      .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  );
}

// ── IndexedDB ──────────────────────────────────────────────────────────────

let dbPromise: Promise<IDBDatabase | null> | null = null;

function factory(): IDBFactory | null {
  try {
    return typeof indexedDB === "undefined" ? null : indexedDB;
  } catch {
    return null;
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  const idb = factory();
  if (!idb) return Promise.resolve(null);
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = idb.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TURNS)) db.createObjectStore(TURNS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(SLICES)) {
          const slices = db.createObjectStore(SLICES, { keyPath: ["turnId", "chunk", "seq"] });
          slices.createIndex("turnId", "turnId", { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        // Another tab upgrading must not leave this one holding a dead handle.
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }).then((db) => {
    if (!db) dbPromise = null;
    return db;
  });
  return dbPromise;
}

function done(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

function request<T>(req: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function write(stores: string[], fn: (tx: IDBTransaction) => void): Promise<boolean> {
  try {
    const db = await openDb();
    if (!db) return false;
    const tx = db.transaction(stores, "readwrite");
    const finished = done(tx);
    fn(tx);
    return await finished;
  } catch {
    return false;
  }
}

/** The turn's first record, written at the first tap. */
export function saveTurnMeta(meta: SavedTurnMeta): Promise<boolean> {
  return write([TURNS], (tx) => tx.objectStore(TURNS).put(meta));
}

/** One second of audio, as the recorder flushed it. */
export function appendSlice(slice: SavedSlice): Promise<boolean> {
  return write([SLICES], (tx) => tx.objectStore(SLICES).put(slice));
}

async function updateMeta(id: string, change: (m: SavedTurnMeta) => void): Promise<boolean> {
  return write([TURNS], (tx) => {
    const store = tx.objectStore(TURNS);
    const get = store.get(id);
    get.onsuccess = () => {
      const meta = get.result as SavedTurnMeta | undefined;
      if (!meta) return;
      change(meta);
      store.put(meta);
    };
  });
}

/** A chunk closed: remember how long it recorded. */
export function finishChunk(id: string, index: number, ms: number): Promise<boolean> {
  return updateMeta(id, (m) => {
    m.chunkMs = { ...m.chunkMs, [index]: Math.round(ms) };
  });
}

/** The speaker stopped. */
export function markEnded(id: string, recMs: number): Promise<boolean> {
  return updateMeta(id, (m) => {
    m.ended = true;
    m.recMs = Math.round(recMs);
  });
}

/** The turn was translated, or the person threw it away. */
export async function deleteTurn(id: string): Promise<boolean> {
  if (!id) return false;
  return write([TURNS, SLICES], (tx) => {
    tx.objectStore(TURNS).delete(id);
    tx.objectStore(SLICES).delete(IDBKeyRange.bound([id, -Infinity, -Infinity], [id, Infinity, Infinity]));
  });
}

async function allMetas(): Promise<SavedTurnMeta[]> {
  try {
    const db = await openDb();
    if (!db) return [];
    const tx = db.transaction([TURNS], "readonly");
    return ((await request(tx.objectStore(TURNS).getAll())) as SavedTurnMeta[] | null) ?? [];
  } catch {
    return [];
  }
}

async function slicesOf(id: string): Promise<SavedSlice[]> {
  try {
    const db = await openDb();
    if (!db) return [];
    const tx = db.transaction([SLICES], "readonly");
    const index = tx.objectStore(SLICES).index("turnId");
    return ((await request(index.getAll(IDBKeyRange.only(id)))) as SavedSlice[] | null) ?? [];
  } catch {
    return [];
  }
}

/**
 * The newest saved turn that has not been translated, assembled and ready to
 * send — or null. `exclude` is the turn being recorded right now. Old turns
 * and turns with no audio are deleted on the way.
 */
export async function loadPendingTurn(exclude?: string | null, now: number = Date.now()): Promise<RecoveredTurn | null> {
  const metas = await allMetas();
  for (const m of metas) {
    if (now - m.createdAt >= MAX_AGE_MS) void deleteTurn(m.id);
  }
  let candidates = metas;
  for (;;) {
    const meta = pickPending(candidates, now, exclude);
    if (!meta) return null;
    const chunks = assembleChunks(meta, await slicesOf(meta.id));
    if (chunks.length > 0) {
      const totalMs = meta.recMs ?? chunks.reduce((sum, c) => sum + c.ms, 0);
      return { meta, chunks, totalMs };
    }
    void deleteTurn(meta.id);
    candidates = candidates.filter((c) => c.id !== meta.id);
  }
}

/** For tests: forget the cached connection. */
export function resetTurnStoreForTests(): void {
  dbPromise = null;
}
