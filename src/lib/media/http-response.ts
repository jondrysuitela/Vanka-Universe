import { parseRangeHeader } from "@/lib/media/range";
import { findMediaRecord, readMediaFile, readMediaRange, type MediaRecord } from "@/lib/media/store";

/**
 * Shared HTTP responses for the media streaming routes (admin, private archive,
 * public birthday gallery).
 *
 * WHY: every route read the whole object from storage on every request and
 * sent `max-age=0` without a validator, so the browser downloaded each photo
 * again on every view. Now every response carries an ETag; a request that
 * already has the same version gets a `304 Not Modified` WITHOUT the bytes
 * being read from storage.
 *
 * Access checks stay in the routes and always run BEFORE these helpers, so a
 * 304 is only ever sent to a caller who may read the file.
 */

/** Admin and private archive: the browser keeps a copy but asks first every time. */
export const PRIVATE_REVALIDATE = "private, no-cache";

/**
 * Public birthday gallery, only for media already revealed: browsers and the
 * CDN keep it for 5 minutes, so repeat views rarely reach the function. Kept
 * short on purpose: a photo the admin deletes stops being served within 5
 * minutes.
 */
export const PUBLIC_REVEALED = "public, max-age=300, s-maxage=300";

/**
 * Version tag of a stored file. The size is part of it, so a replaced image
 * (rotated or re-cropped, which re-encodes it) gets a new tag.
 */
export function mediaEtag(record: Pick<MediaRecord, "id" | "size" | "createdAt">): string {
  return `"${record.id}-${record.size}-${Date.parse(record.createdAt) || 0}"`;
}

function matches(ifNoneMatch: string, etag: string): boolean {
  const plain = etag.replace(/^W\//, "");
  return ifNoneMatch
    .split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""))
    .some((tag) => tag === "*" || tag === plain);
}

/**
 * `304 Not Modified` when the caller already has the current version, using
 * only the metadata lookup (no bytes are read). `null` means "send the file".
 */
export async function notModifiedResponse(
  request: Request,
  id: string,
  cacheControl: string,
): Promise<Response | null> {
  const ifNoneMatch = request.headers.get("if-none-match");
  if (!ifNoneMatch) return null;
  const record = await findMediaRecord(id);
  if (!record) return null;
  const etag = mediaEtag(record);
  if (!matches(ifNoneMatch, etag)) return null;
  return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": cacheControl } });
}

function baseHeaders(record: MediaRecord, cacheControl: string): Record<string, string> {
  return {
    "Content-Type": record.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl,
    ETag: mediaEtag(record),
  };
}

/**
 * Answers a media GET for a caller who already passed the route's access
 * check: 304 when the caller has the current version, 206 with only the
 * requested bytes for a Range request (read from storage as a range, so a
 * video seek no longer downloads the whole file), 416 for an impossible
 * range, else 200 with the whole file. `null` means the file does not exist.
 */
export async function serveMedia(
  request: Request,
  id: string,
  cacheControl: string,
): Promise<Response | null> {
  const notModified = await notModifiedResponse(request, id, cacheControl);
  if (notModified) return notModified;

  const spec = parseRangeHeader(request.headers.get("range"));
  if (spec) {
    const partial = await readMediaRange(id, spec);
    if (!partial) return null;
    if ("unsatisfiable" in partial) {
      return new Response(null, {
        status: 416,
        headers: { ...baseHeaders(partial.record, cacheControl), "Content-Range": `bytes */${partial.total}` },
      });
    }
    const { record, data, range } = partial;
    return new Response(new Uint8Array(data), {
      status: 206,
      headers: {
        ...baseHeaders(record, cacheControl),
        "Content-Range": `bytes ${range.start}-${range.end}/${range.total}`,
        "Content-Length": String(data.byteLength),
      },
    });
  }

  const found = await readMediaFile(id);
  if (!found) return null;
  return new Response(new Uint8Array(found.data), {
    status: 200,
    headers: { ...baseHeaders(found.record, cacheControl), "Content-Length": String(found.data.byteLength) },
  });
}
