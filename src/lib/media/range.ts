/**
 * HTTP byte-range helpers for the media routes (pure, no I/O).
 *
 * Kept apart from the storage code so the routes, the store facade and the
 * tests share one definition of how a `Range` header maps to bytes.
 */

/**
 * Most bytes sent for an open-ended range (`bytes=N-`). Browsers ask for
 * video that way; answering with a bounded piece lets playback start without
 * reading the whole file from storage (they ask again for the next piece).
 */
export const OPEN_RANGE_CHUNK_BYTES = 2 * 1024 * 1024;

/** A parsed `Range: bytes=…` header; a null side was left empty. */
export interface ByteRangeSpec {
  start: number | null;
  end: number | null;
}

export interface ResolvedRange {
  start: number;
  /** Inclusive. */
  end: number;
  total: number;
}

/**
 * Parses a single `bytes=` range. Returns null when there is no header or it
 * is a form this server does not handle (then the whole file is sent, as
 * before).
 */
export function parseRangeHeader(header: string | null): ByteRangeSpec | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  return {
    start: match[1] === "" ? null : Number(match[1]),
    end: match[2] === "" ? null : Number(match[2]),
  };
}

/** Maps a range onto a file of `total` bytes; "unsatisfiable" means 416. */
export function resolveRange(spec: ByteRangeSpec, total: number): ResolvedRange | "unsatisfiable" {
  if (total <= 0) return "unsatisfiable";

  // Suffix form `bytes=-N`: the last N bytes.
  if (spec.start === null) {
    const length = spec.end ?? 0;
    if (length <= 0) return "unsatisfiable";
    return { start: Math.max(total - length, 0), end: total - 1, total };
  }

  const start = spec.start;
  if (start >= total) return "unsatisfiable";
  if (spec.end !== null && spec.end < start) return "unsatisfiable";
  const end =
    spec.end === null
      ? Math.min(start + OPEN_RANGE_CHUNK_BYTES - 1, total - 1)
      : Math.min(spec.end, total - 1);
  return { start, end, total };
}

/** The requested bytes, or "unsatisfiable" (416) with the file's size. */
export type MediaRangeResult<R> =
  | {
      record: R;
      /** Exactly the bytes `start`..`end`. */
      data: Buffer;
      range: ResolvedRange;
    }
  | { record: R; unsatisfiable: true; total: number };

/**
 * Range from a file that was read whole (providers without ranged reads, and
 * test doubles).
 */
export function sliceMediaRange<R>(
  found: { record: R; data: Buffer } | null,
  spec: ByteRangeSpec,
): MediaRangeResult<R> | null {
  if (!found) return null;
  const total = found.data.byteLength;
  const range = resolveRange(spec, total);
  if (range === "unsatisfiable") return { record: found.record, unsatisfiable: true, total };
  return { record: found.record, data: found.data.subarray(range.start, range.end + 1), range };
}
