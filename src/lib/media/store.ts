import "server-only";

import type { SessionAdmin } from "@/lib/auth/session";
import {
  resolveRange,
  sliceMediaRange,
  type ByteRangeSpec,
  type MediaRangeResult,
} from "@/lib/media/range";
import { getMediaStore } from "@/lib/media/storage";
import type {
  DirectUploadInput,
  DirectUploadMediaStore,
  DirectUploadPlan,
} from "@/lib/media/storage/db-media-store";
import type {
  MediaCollection,
  MediaMetadataPatch,
  MediaRecord,
  MediaUploadMetadata,
  MediaStore,
} from "@/lib/media/storage/types";
import { StorageConfigError as StorageConfigErrorClass } from "@/lib/media/storage/types";

/**
 * Media store facade (Tahap 4G.40C).
 *
 * Preserves the ORIGINAL public API used by the media routes and tests. Each
 * function delegates to the provider selected by `MEDIA_STORAGE_DRIVER`
 * (default `filesystem`). Behavior, return semantics, validation, limits, and
 * paths are unchanged; behavior only changes when the env var selects another
 * (currently unsupported) provider.
 */

export { MediaIndexError } from "@/lib/media/storage/filesystem";
export type { MediaKind, MediaRecord, MediaMetadataPatch, MediaUploadMetadata } from "@/lib/media/storage/types";
export { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_REQUEST_BYTES } from "@/lib/media/storage/types";

export async function listMedia(): Promise<MediaRecord[]> {
  return getMediaStore().list();
}

export async function saveMediaUpload(
  admin: SessionAdmin,
  file: File,
  collection?: MediaCollection,
  metadata?: MediaUploadMetadata,
): Promise<MediaRecord> {
  return getMediaStore().save(admin, file, collection, metadata);
}

function isDirectUploadStore(store: MediaStore): store is DirectUploadMediaStore {
  return (
    "createDirectUpload" in store &&
    typeof store.createDirectUpload === "function" &&
    "completeDirectUpload" in store &&
    typeof store.completeDirectUpload === "function"
  );
}

function getDirectUploadStore(): DirectUploadMediaStore {
  const store = getMediaStore();
  if (!isDirectUploadStore(store)) {
    throw new StorageConfigErrorClass(
      "Unggahan langsung ke R2 memerlukan MEDIA_STORAGE_DRIVER=db-r2.",
    );
  }
  return store;
}

export async function createDirectMediaUpload(
  admin: SessionAdmin,
  input: DirectUploadInput,
): Promise<DirectUploadPlan> {
  return getDirectUploadStore().createDirectUpload(admin, input);
}

export async function completeDirectMediaUpload(
  admin: SessionAdmin,
  id: string,
): Promise<MediaRecord> {
  return getDirectUploadStore().completeDirectUpload(admin, id);
}

export async function readMediaFile(
  id: string,
): Promise<{ record: MediaRecord; data: Buffer } | null> {
  return getMediaStore().read(id);
}

/**
 * The bytes a `Range` request asks for. Uses the provider's ranged read when it
 * has one (only those bytes leave storage), otherwise reads the whole file and
 * slices it. An `unsatisfiable` result means the route answers 416.
 */
export async function readMediaRange(
  id: string,
  spec: ByteRangeSpec,
): Promise<MediaRangeResult<MediaRecord> | null> {
  const store = getMediaStore();
  if (!store.readRange) return sliceMediaRange(await store.read(id), spec);

  const record = await store.find(id);
  if (!record) return null;
  const range = resolveRange(spec, record.size);
  if (range === "unsatisfiable") return { record, unsatisfiable: true, total: record.size };
  const found = await store.readRange(id, range.start, range.end);
  if (!found) return null;
  return { record: found.record, data: found.data, range };
}

export async function findMediaRecord(id: string): Promise<MediaRecord | null> {
  return getMediaStore().find(id);
}

export async function replaceMediaImage(id: string, file: File): Promise<MediaRecord | null> {
  return getMediaStore().replaceImage(id, file);
}

export async function updateMediaMetadata(
  id: string,
  patch: MediaMetadataPatch,
): Promise<MediaRecord | null> {
  return getMediaStore().updateMetadata(id, patch);
}

export async function deleteMedia(id: string): Promise<MediaRecord | null> {
  return getMediaStore().remove(id);
}
