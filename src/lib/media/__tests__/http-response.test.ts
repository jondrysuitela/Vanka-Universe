import { beforeEach, describe, expect, it, vi } from "vitest";

const findMediaRecord = vi.fn();
const readMediaFile = vi.fn();
const readMediaRange = vi.fn();
vi.mock("@/lib/media/store", () => ({
  findMediaRecord: (id: string) => findMediaRecord(id),
  readMediaFile: (id: string) => readMediaFile(id),
  readMediaRange: (id: string, spec: unknown) => readMediaRange(id, spec),
}));

import { PRIVATE_REVALIDATE, mediaEtag, notModifiedResponse, serveMedia } from "@/lib/media/http-response";
import { OPEN_RANGE_CHUNK_BYTES, parseRangeHeader, resolveRange, sliceMediaRange } from "@/lib/media/range";
import type { MediaRecord } from "@/lib/media/storage/types";

const ID = "11111111-1111-4111-8111-111111111111";
const RECORD: MediaRecord = {
  id: ID,
  name: "foto.webp",
  mime: "image/webp",
  kind: "image",
  size: 10,
  ownerId: "o",
  ownerLabel: "o",
  createdAt: "2026-10-27T00:00:00.000Z",
  collection: "birthday",
  title: null,
  description: null,
  takenAt: null,
};
const DATA = Buffer.from("0123456789");
const req = (headers: Record<string, string> = {}) => new Request("https://vanka.test/m", { headers });

beforeEach(() => {
  findMediaRecord.mockReset();
  readMediaFile.mockReset();
  readMediaRange.mockReset();
  findMediaRecord.mockResolvedValue(RECORD);
  readMediaFile.mockResolvedValue({ record: RECORD, data: DATA });
  readMediaRange.mockImplementation(async (_id: string, spec) =>
    sliceMediaRange({ record: RECORD, data: DATA }, spec as never),
  );
});

describe("media http responses", () => {
  it("sends the file with an ETag and the given cache policy", async () => {
    const res = await serveMedia(req(), ID, PRIVATE_REVALIDATE);
    expect(res?.status).toBe(200);
    expect(res?.headers.get("ETag")).toBe(mediaEtag(RECORD));
    expect(res?.headers.get("Cache-Control")).toBe(PRIVATE_REVALIDATE);
    expect(await res?.text()).toBe("0123456789");
  });

  it("serves a byte range through the ranged read, not the whole file", async () => {
    const res = await serveMedia(req({ range: "bytes=2-4" }), ID, PRIVATE_REVALIDATE);
    expect(res?.status).toBe(206);
    expect(res?.headers.get("Content-Range")).toBe("bytes 2-4/10");
    expect(await res?.text()).toBe("234");
    expect(readMediaFile).not.toHaveBeenCalled();
  });

  it("answers 416 for a range past the end", async () => {
    const res = await serveMedia(req({ range: "bytes=50-" }), ID, PRIVATE_REVALIDATE);
    expect(res?.status).toBe(416);
    expect(res?.headers.get("Content-Range")).toBe("bytes */10");
  });

  it("returns null when the file does not exist", async () => {
    readMediaFile.mockResolvedValue(null);
    findMediaRecord.mockResolvedValue(null);
    expect(await serveMedia(req(), ID, PRIVATE_REVALIDATE)).toBeNull();
  });

  it("answers 304 from metadata alone when the version matches", async () => {
    findMediaRecord.mockResolvedValue(RECORD);
    const res = await notModifiedResponse(req({ "if-none-match": mediaEtag(RECORD) }), ID, PRIVATE_REVALIDATE);
    expect(res?.status).toBe(304);
    expect(res?.headers.get("ETag")).toBe(mediaEtag(RECORD));
  });

  it("sends the file again when the stored version changed", async () => {
    findMediaRecord.mockResolvedValue({ ...RECORD, size: 11 });
    const res = await notModifiedResponse(req({ "if-none-match": mediaEtag(RECORD) }), ID, PRIVATE_REVALIDATE);
    expect(res).toBeNull();
  });

  it("does not look anything up without a validator", async () => {
    expect(await notModifiedResponse(req(), ID, PRIVATE_REVALIDATE)).toBeNull();
    expect(findMediaRecord).not.toHaveBeenCalled();
  });
});

describe("byte ranges", () => {
  it("parses the supported forms only", () => {
    expect(parseRangeHeader(null)).toBeNull();
    expect(parseRangeHeader("bytes=-")).toBeNull();
    expect(parseRangeHeader("bytes=0-1,4-5")).toBeNull();
    expect(parseRangeHeader("bytes=3-")).toEqual({ start: 3, end: null });
    expect(parseRangeHeader("bytes=-4")).toEqual({ start: null, end: 4 });
  });

  it("serves the last N bytes for a suffix range", () => {
    expect(resolveRange({ start: null, end: 4 }, 10)).toEqual({ start: 6, end: 9, total: 10 });
  });

  it("caps an open-ended range to one chunk", () => {
    const total = OPEN_RANGE_CHUNK_BYTES * 3;
    expect(resolveRange({ start: 0, end: null }, total)).toEqual({
      start: 0,
      end: OPEN_RANGE_CHUNK_BYTES - 1,
      total,
    });
    expect(resolveRange({ start: 0, end: null }, 10)).toEqual({ start: 0, end: 9, total: 10 });
  });

  it("rejects impossible ranges", () => {
    expect(resolveRange({ start: 10, end: null }, 10)).toBe("unsatisfiable");
    expect(resolveRange({ start: 5, end: 2 }, 10)).toBe("unsatisfiable");
    expect(resolveRange({ start: null, end: 0 }, 10)).toBe("unsatisfiable");
  });
});
