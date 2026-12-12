// How long a recording is, read from the file itself (2026-12-11).
//
// The daily free allowance (lib/dictate/meter.ts) is counted in seconds of
// speech, and it must not trust a number the client sends: a modified app
// could say every recording is one second long. The iPhone, iPad, Mac and
// Android apps all send MP4/M4A, whose `mvhd` box states the duration, so the
// server reads it there.
//
// Anything else (the web screen's WebM, a file this parser does not
// understand) is ESTIMATED from its size at 32 kbit/s. Speech codecs at that
// rate or above only make the estimate longer than the truth, so a guess
// never under-counts by much, and it is capped at one chunk's worth.

/** The longest a single request's audio can count for: one 4.5-minute chunk plus slack. */
export const MAX_COUNTED_SECONDS = 300;
const ESTIMATE_BYTES_PER_SECOND = 4000;
/**
 * A floor, for a file whose header claims less than its size allows: no
 * speech recording runs above 256 kbit/s, so a big file with a tiny stated
 * duration still counts at least this.
 */
const FLOOR_BYTES_PER_SECOND = 32000;

function u32(b: Uint8Array, i: number): number {
  return ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
}

/** Seconds from an MP4's movie header, or null when there isn't a readable one. */
export function mp4Seconds(b: Uint8Array): number | null {
  const walk = (start: number, end: number, depth: number): number | null => {
    let i = start;
    while (i + 8 <= end) {
      let size = u32(b, i);
      const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      let header = 8;
      if (size === 1) {
        if (i + 16 > end) return null;
        size = u32(b, i + 8) * 2 ** 32 + u32(b, i + 12);
        header = 16;
      } else if (size === 0) {
        size = end - i;
      }
      if (size < header || i + size > end) return null;
      const body = i + header;
      if (type === "moov" && depth === 0) return walk(body, i + size, 1);
      if (type === "mvhd" && depth === 1) {
        const version = b[body];
        let scale: number, duration: number;
        if (version === 1) {
          if (body + 32 > i + size) return null;
          scale = u32(b, body + 20);
          duration = u32(b, body + 24) * 2 ** 32 + u32(b, body + 28);
        } else {
          if (body + 20 > i + size) return null;
          scale = u32(b, body + 12);
          duration = u32(b, body + 16);
        }
        return scale > 0 ? duration / scale : null;
      }
      i += size;
    }
    return null;
  };
  return walk(0, b.length, 0);
}

/** Whole seconds to count for this recording: at least 1, at most MAX_COUNTED_SECONDS. */
export async function audioSeconds(file: Blob): Promise<number> {
  let s: number | null = null;
  try {
    s = mp4Seconds(new Uint8Array(await file.arrayBuffer()));
  } catch {
    s = null;
  }
  if (s == null || !Number.isFinite(s)) s = file.size / ESTIMATE_BYTES_PER_SECOND;
  s = Math.max(s, file.size / FLOOR_BYTES_PER_SECOND);
  return Math.min(MAX_COUNTED_SECONDS, Math.max(1, Math.ceil(s)));
}
