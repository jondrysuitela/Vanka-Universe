"use client";

import { useEffect, useRef, useState } from "react";

import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import { useToast } from "@/components/admin/ui/ToastProvider";
import { autoSaveLabel, useAutoSave } from "@/components/admin/ui/useAutoSave";
import { compressForUpload } from "@/lib/media/compress";
import { MAX_SOURCE_VIDEO_BYTES, compressVideoToFit } from "@/lib/media/compress-video";
import { titleFromFileName } from "@/lib/media/file-title";
import MediaPreview from "@/components/admin/media/MediaPreview";
import ScrapbookImageCropper from "@/components/admin/media/ScrapbookImageCropper";
import {
  EMPTY_GALLERY_STATE,
  addAllMedia,
  addVideo,
  addPhoto,
  fromServerGallery,
  galleryLoadNote,
  gallerySaveMessage,
  galleryStatesEqual,
  isMediaUsed,
  loadGallery,
  loadMediaFiles,
  movePhoto,
  moveVideo,
  removePhoto,
  removeVideo,
  setIntro,
  splitMedia,
  unusedArchiveMedia,
  archiveMediaOnly,
  autoAddArchiveMedia,
  fillEmptyTitles,
  galleryMediaIds,
  readSeenMedia,
  rememberSeenMedia,
  updatePhoto,
  updateVideo,
  saveGallery,
  type GalleryState,
  type MediaFile,
  type ServerGallery,
} from "@/lib/archive/gallery-sync";

/**
 * Admin gallery editor for the private archive ("Arsip Ibu") — Tahap 4G.39B.
 *
 * HONEST STATE:
 * - Loads the real media library (`GET /api/media`) and the saved gallery
 *   (`GET /api/archive/gallery`). Nothing is fabricated.
 * - `localStorage` is NEVER the source of truth; edits live in React state and
 *   are saved to the server AUTOMATICALLY shortly after each change (no manual
 *   save button). A failed save keeps the edits on screen and says so.
 * - A 503 (draft migration not applied) is shown as "not activated", never as an
 *   empty saved gallery. Failed saves keep the in-memory edits intact.
 * - Removing a gallery item removes only its reference; the source media file
 *   is never deleted here.
 */

type LoadState =
  | { status: "loading" }
  | { status: "ok"; gallery: ServerGallery }
  | { status: "not_migrated" }
  | { status: "unauthorized" }
  | { status: "unavailable" };

type MediaState =
  | { status: "loading"; files: MediaFile[] }
  | { status: "ok"; files: MediaFile[] }
  | { status: "unauthorized"; files: MediaFile[] }
  | { status: "unavailable"; files: MediaFile[] };

/* ---------------------------------------------------------------------------
 * Arsip-ibu upload (Tahap 4G.42B). Uploads here are tagged `collection=archive`
 * so they land in the private archive pool — they never auto-join the birthday
 * gallery, which only contains `collection='birthday'` media.
 * ------------------------------------------------------------------------- */

type UploadKind = "image" | "video";

const UPLOAD_ALLOWED: ReadonlyArray<{ mime: string; exts: string[]; kind: UploadKind }> = [
  { mime: "image/jpeg", exts: ["jpg", "jpeg"], kind: "image" },
  { mime: "image/png", exts: ["png"], kind: "image" },
  { mime: "image/webp", exts: ["webp"], kind: "image" },
  { mime: "image/gif", exts: ["gif"], kind: "image" },
  { mime: "video/mp4", exts: ["mp4"], kind: "video" },
];

const UPLOAD_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.gif,.mp4,image/jpeg,image/png,image/webp,image/gif,video/mp4";

const UPLOAD_MAX_IMAGE = 10 * 1024 * 1024;
const UPLOAD_MAX_VIDEO = 50 * 1024 * 1024;

function uploadFormatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Early client-side filter only; the server re-validates magic bytes/size. */
function validateUploadFile(file: File): { kind: UploadKind } | { error: string } {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const entry = UPLOAD_ALLOWED.find((t) => t.mime === file.type && t.exts.includes(ext));
  if (!entry) {
    return {
      error: "Tipe file tidak didukung. Gunakan gambar JPEG, PNG, WebP, GIF, atau video MP4.",
    };
  }
  // A bigger video is compressed to fit before it is uploaded.
  const limit = entry.kind === "image" ? UPLOAD_MAX_IMAGE : MAX_SOURCE_VIDEO_BYTES;
  if (file.size > limit) {
    return {
      error: `Ukuran file terlalu besar (${uploadFormatBytes(file.size)}). Maksimal ${
        entry.kind === "image" ? "10 MB untuk gambar" : "1 GB untuk video"
      }.`,
    };
  }
  return { kind: entry.kind };
}

interface SelectedUpload {
  id: string;
  file: File;
  uploadFile?: File;
  name: string;
  size: number;
  kind: UploadKind;
  url: string;
  uploadUrl?: string;
}

interface DirectUploadPlanResponse {
  id: string;
  url: string;
  headers: Record<string, string>;
}

function isDirectUploadPlan(value: unknown): value is DirectUploadPlanResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const plan = value as Record<string, unknown>;
  return (
    typeof plan.id === "string" &&
    typeof plan.url === "string" &&
    typeof plan.headers === "object" &&
    plan.headers !== null &&
    !Array.isArray(plan.headers) &&
    Object.values(plan.headers).every((header) => typeof header === "string")
  );
}

export default function AdminArchiveGallery() {
  const { showToast } = useToast();

  const [mediaState, setMediaState] = useState<MediaState>({ status: "loading", files: [] });
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const [gallery, setGallery] = useState<GalleryState>(EMPTY_GALLERY_STATE);
  const [baseline, setBaseline] = useState<GalleryState>(EMPTY_GALLERY_STATE);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [confirmReload, setConfirmReload] = useState(false);

  // Arsip-ibu upload widget state.
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadSelected, setUploadSelected] = useState<SelectedUpload[]>([]);
  const [uploadCropIndex, setUploadCropIndex] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
    name: string;
    /** Set while a video is being compressed, 0–100. */
    compressing?: number;
  } | null>(null);
  const uploadObjectUrls = useRef(new Set<string>());

  const dirty = !galleryStatesEqual(gallery, baseline);

  // Latest arrangement, read after a long upload (the closure's copy is stale).
  const galleryRef = useRef(gallery);
  useEffect(() => {
    galleryRef.current = gallery;
  }, [gallery]);

  // Revoke preview URLs when the upload panel unmounts.
  useEffect(() => {
    const urls = uploadObjectUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  function makeUploadObjectUrl(file: File): string {
    const url = URL.createObjectURL(file);
    uploadObjectUrls.current.add(url);
    return url;
  }

  function revokeUploadObjectUrl(url?: string) {
    if (url && uploadObjectUrls.current.delete(url)) URL.revokeObjectURL(url);
  }

  // The load effect runs once; it reads the toast function through a ref.
  const showToastRef = useRef(showToast);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  // Initial load: media library + saved gallery. Never overwrites local edits
  // (this only runs on mount, before any edit exists).
  useEffect(() => {
    let active = true;
    void (async () => {
      const [media, saved] = await Promise.all([loadMediaFiles(fetch), loadGallery(fetch)]);
      if (!active) return;

      if (media.status === "ok") setMediaState({ status: "ok", files: media.files });
      else setMediaState({ status: media.status, files: [] });

      if (saved.status === "ok") {
        setLoadState({ status: "ok", gallery: saved.gallery });
        const state = fromServerGallery(saved.gallery);
        setBaseline(state);
        // Archive uploads that were never put in the gallery join it now and
        // are saved automatically (no manual step). Ones the admin took out
        // before are remembered and stay out.
        const storage = typeof window === "undefined" ? undefined : window.localStorage;
        const fresh =
          media.status === "ok" ? autoAddArchiveMedia(state, media.files, readSeenMedia(storage)) : [];
        rememberSeenMedia(storage, galleryMediaIds(state));
        setGallery(addAllMedia(state, fresh).state);
        if (fresh.length > 0) {
          showToastRef.current({
            title: "Media arsip disinkronkan",
            message: `${fresh.length} media arsip yang sudah diunggah dimasukkan ke galeri dan disimpan otomatis.`,
            type: "success",
          });
        }
      } else {
        setLoadState({ status: saved.status });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function applyServer(saved: ServerGallery) {
    setLoadState({ status: "ok", gallery: saved });
    const state = fromServerGallery(saved);
    setGallery(state);
    setBaseline(state);
  }

  async function reloadFromServer() {
    setConfirmReload(false);
    const result = await loadGallery(fetch);
    if (result.status === "ok") {
      applyServer(result.gallery);
      showToast({ title: "Dimuat dari server", message: "Galeri tersimpan dimuat ulang.", type: "info" });
    } else {
      setLoadState({ status: result.status });
      showToast(galleryLoadNote(result.status));
    }
  }

  /** Reload the media library (used after an archive upload). Never fakes data. */
  async function refreshMedia() {
    const media = await loadMediaFiles(fetch);
    setMediaState(
      media.status === "ok"
        ? { status: "ok", files: media.files }
        : { status: media.status, files: [] },
    );
  }

  function clearUploadSelection() {
    for (const selected of uploadSelected) {
      revokeUploadObjectUrl(selected.url);
      revokeUploadObjectUrl(selected.uploadUrl);
    }
    setUploadSelected([]);
    setUploadCropIndex(null);
    setUploadError(null);
    setUploadProgress(null);
    setUploadOpen(false);
  }

  function handleUploadFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const accepted: SelectedUpload[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const result = validateUploadFile(file);
      if ("error" in result) {
        rejected.push(`${file.name}: ${result.error}`);
        continue;
      }
      accepted.push({
        id: crypto.randomUUID(),
        file,
        name: file.name,
        size: file.size,
        kind: result.kind,
        url: makeUploadObjectUrl(file),
      });
    }
    setUploadSelected((current) => [...current, ...accepted]);
    setUploadError(rejected.length > 0 ? `File dilewati:\n${rejected.join("\n")}` : null);
    setUploadCropIndex(null);
    setUploadProgress(null);
  }

  function removeSelectedUpload(id: string) {
    const selected = uploadSelected.find((item) => item.id === id);
    if (!selected) return;
    revokeUploadObjectUrl(selected.url);
    revokeUploadObjectUrl(selected.uploadUrl);
    setUploadSelected((current) => current.filter((item) => item.id !== id));
    setUploadCropIndex(null);
  }

  function applyUploadCrop(file: File) {
    if (uploadCropIndex === null) return;
    const selected = uploadSelected[uploadCropIndex];
    if (!selected) return;
    revokeUploadObjectUrl(selected.uploadUrl);
    const uploadUrl = makeUploadObjectUrl(file);
    setUploadSelected((current) =>
      current.map((item, index) =>
        index === uploadCropIndex ? { ...item, uploadFile: file, uploadUrl } : item,
      ),
    );
    setUploadCropIndex(null);
  }

  function clearUploadCrop() {
    setUploadCropIndex(null);
  }

  /** Uploads one file and returns its new media id. */
  async function uploadOne(selected: SelectedUpload): Promise<string> {
    let uploadStage: "compress" | "prepare" | "r2" | "verify" = "compress";
    try {
      const source =
        selected.kind === "video"
          ? await compressVideoToFit(selected.file, UPLOAD_MAX_VIDEO, (fraction) =>
              setUploadProgress((current) =>
                current ? { ...current, compressing: Math.round(fraction * 100) } : current,
              ),
            )
          : (selected.uploadFile ?? selected.file);
      setUploadProgress((current) => (current ? { ...current, compressing: undefined } : current));
      const shrunk = await compressForUpload(source, selected.kind);
      if (shrunk.file.size > UPLOAD_MAX_IMAGE && selected.kind === "image") {
        throw new Error("Ukuran foto hasil crop masih melebihi 10 MB.");
      }

      uploadStage = "prepare";
      const initResponse = await fetch("/api/media/direct-upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vanka-request": "1",
        },
        body: JSON.stringify({
          action: "create",
          name: shrunk.file.name,
          mime: shrunk.file.type,
          size: shrunk.file.size,
        }),
      });
      const initBody = (await initResponse.json().catch(() => null)) as
        | { data?: unknown; error?: { message?: string } }
        | null;
      if (!initResponse.ok || !initBody?.data) {
        const responseType = initResponse.headers.get("content-type");
        const responseInfo = [
          `HTTP ${initResponse.status}`,
          responseType ? `respons ${responseType.split(";")[0]}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        throw new Error(
          initBody?.error?.message ??
            `Server gagal menyiapkan unggahan (${responseInfo}).`,
        );
      }
      if (!isDirectUploadPlan(initBody.data)) {
        throw new Error("Server mengirim instruksi unggah yang tidak valid.");
      }

      uploadStage = "r2";
      const objectResponse = await fetch(initBody.data.url, {
        method: "PUT",
        headers: initBody.data.headers,
        body: shrunk.file,
      });
      if (!objectResponse.ok) {
        const responseType = objectResponse.headers.get("content-type");
        throw new Error(
          `Gagal mengunggah ke penyimpanan (HTTP ${objectResponse.status}${
            responseType ? ` · respons ${responseType.split(";")[0]}` : ""
          }).`,
        );
      }

      uploadStage = "verify";
      const completeResponse = await fetch("/api/media/direct-upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vanka-request": "1",
        },
        body: JSON.stringify({ action: "complete", id: initBody.data.id }),
      });
      const completeBody = (await completeResponse.json().catch(() => null)) as
        | { data?: unknown; error?: { message?: string } }
        | null;
      if (!completeResponse.ok || !completeBody?.data) {
        const responseType = completeResponse.headers.get("content-type");
        const responseInfo = [
          `HTTP ${completeResponse.status}`,
          responseType ? `respons ${responseType.split(";")[0]}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        throw new Error(
          completeBody?.error?.message ??
            `Server gagal memverifikasi unggahan (${responseInfo}).`,
        );
      }
      return initBody.data.id;
    } catch (error) {
      if (error instanceof Error && !(error instanceof TypeError) && error.message) throw error;
      const messages = {
        compress: "File gagal disiapkan di browser. Coba pilih file lagi.",
        prepare: "Koneksi ke server gagal saat menyiapkan unggahan. Periksa deployment dan konfigurasi db-r2 di Vercel.",
        r2: "Browser tidak dapat menghubungi R2. Periksa CORS bucket untuk origin situs dan konfigurasi bucket R2 di Vercel.",
        verify: "File mungkin sudah berada di R2, tetapi server gagal memverifikasinya. Coba unggah ulang; periksa log Vercel jika berulang.",
      } satisfies Record<typeof uploadStage, string>;
      throw new Error(messages[uploadStage]);
    }
  }

  async function handleUploadSave() {
    if (uploadSelected.length === 0 || uploading) return;
    setUploading(true);
    setUploadError(null);
    const pending = [...uploadSelected];
    const completed: SelectedUpload[] = [];
    const uploadedMedia: { id: string; kind: UploadKind; name: string }[] = [];
    const failed: string[] = [];
    setUploadProgress({ done: 0, total: pending.length, name: pending[0].name });
    try {
      for (const [index, selected] of pending.entries()) {
        setUploadProgress({ done: index, total: pending.length, name: selected.name });
        try {
          const id = await uploadOne(selected);
          completed.push(selected);
          // The gallery title starts as the name the admin gave the file.
          uploadedMedia.push({ id, kind: selected.kind, name: selected.name });
        } catch (error) {
          failed.push(
            `${selected.name}: ${error instanceof Error ? error.message : "Upload gagal."}`,
          );
        }
      }

      for (const selected of completed) {
        revokeUploadObjectUrl(selected.url);
        revokeUploadObjectUrl(selected.uploadUrl);
      }
      setUploadSelected((current) =>
        current.filter((selected) => !completed.some((done) => done.id === selected.id)),
      );

      if (completed.length > 0) {
        await refreshMedia();
        // New uploads join the gallery; the auto-save stores it right after.
        setGallery((current) => addAllMedia(current, uploadedMedia).state);
        showToast({
          title: completed.length === 1 ? "File diunggah" : "Semua file diunggah",
          message: `${completed.length} file masuk galeri dan tersimpan otomatis ke Arsip Privat.`,
          type: "success",
        });
      }

      if (failed.length > 0) {
        setUploadError(`Gagal mengunggah ${failed.length} file:\n${failed.join("\n")}`);
      } else {
        setUploadSelected([]);
        setUploadProgress(null);
        setUploadOpen(false);
      }
    } finally {
      setUploading(false);
    }
  }

  function requestReload() {
    if (dirty) setConfirmReload(true);
    else void reloadFromServer();
  }

  function handleAddAllUnused() {
    const result = addAllMedia(gallery, unusedArchiveMedia(gallery, mediaState.files));
    if (result.added === 0) return;
    setGallery(result.state);
  }

  function handleAddPhoto(media: MediaFile) {
    const result = addPhoto(gallery, media.id, titleFromFileName(media.name));
    if (!result.ok) {
      showToast({ title: "Sudah dipakai", message: "Media ini sudah ada di galeri.", type: "info" });
      return;
    }
    setGallery(result.state);
  }

  function handleAddVideo(media: MediaFile) {
    const result = addVideo(gallery, media.id, titleFromFileName(media.name));
    if (!result.ok) {
      showToast({ title: "Sudah dipakai", message: "Media ini sudah ada di arsip.", type: "info" });
      return;
    }
    setGallery(result.state);
  }

  function handleFillEmptyTitles() {
    const result = fillEmptyTitles(gallery, mediaState.files);
    if (result.filled === 0) return;
    setGallery(result.state);
    showToast({
      title: "Judul diisi",
      message: `${result.filled} judul kosong diisi dengan nama file dan tersimpan otomatis.`,
      type: "success",
    });
  }

  function handleSetIntro(mediaId: string | null) {
    const result = setIntro(gallery, mediaId);
    if (!result.ok) {
      showToast({
        title: "Tidak bisa",
        message: "Media ini sudah dipakai sebagai video pembuka atau item galeri.",
        type: "info",
      });
      return;
    }
    setGallery(result.state);
  }

  function confirmRemove() {
    if (pendingRemove) {
      setGallery(removeVideo(removePhoto(gallery, pendingRemove), pendingRemove));
      setPendingRemove(null);
    }
  }

  /**
   * Saves the arrangement as it is NOW. If the admin edited again while the
   * request was running, only the baseline moves to the server's answer; the
   * newer edits stay on screen and are saved next (they are still "dirty").
   */
  async function saveNow(): Promise<boolean> {
    const sent = galleryRef.current;
    const result = await saveGallery(fetch, sent);
    if (result.status !== "saved") {
      showToast(gallerySaveMessage(result));
      return false;
    }
    if (galleryStatesEqual(galleryRef.current, sent)) {
      applyServer(result.gallery);
    } else {
      setLoadState({ status: "ok", gallery: result.gallery });
      setBaseline(fromServerGallery(result.gallery));
    }
    return true;
  }

  const autoSave = useAutoSave(saveNow, 800);
  const { schedule } = autoSave;
  const canSave = loadState.status === "ok";

  // Remember every file the server has confirmed in the gallery, so taking
  // one out sticks (the next visit does not put it back automatically). Only
  // the saved arrangement counts: a file added on screen whose save failed is
  // added again on the next visit instead of being treated as taken out.
  useEffect(() => {
    if (loadState.status !== "ok") return;
    rememberSeenMedia(window.localStorage, galleryMediaIds(baseline));
  }, [baseline, loadState.status]);

  // Every change to the arrangement is saved on its own shortly after.
  useEffect(() => {
    if (canSave && dirty) schedule();
  }, [gallery, baseline, canSave, dirty, schedule]);

  // The pickers offer only private archive uploads, never birthday or music media.
  const { videos, images } = splitMedia(archiveMediaOnly(mediaState.files));
  const unusedArchive = unusedArchiveMedia(gallery, mediaState.files);
  const emptyTitles = fillEmptyTitles(gallery, mediaState.files).filled;
  const introMedia = gallery.introMediaId
    ? mediaState.files.find((f) => f.id === gallery.introMediaId) ?? null
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-display tracking-wider text-[#fdf3d8]">Galeri Arsip Ibu</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              clearUploadSelection();
              setUploadOpen((open) => !open);
            }}
            className="rounded-lg bg-gradient-to-r from-[#a8e6cf] to-[#d8f3e4] text-[#050814] px-5 py-2.5 text-sm font-medium hover:opacity-95 transition-opacity"
          >
            {uploadOpen ? "Tutup Upload" : "Tambah Media Arsip"}
          </button>
          <button
            type="button"
            onClick={requestReload}
            className="rounded-lg border border-white/15 px-4 py-2.5 text-sm text-[#fdf3d8]/90 hover:bg-white/5"
          >
            Muat ulang dari server
          </button>
        </div>
      </div>

      {loadState.status === "ok" && unusedArchive.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-sky-300/40 bg-sky-400/10 px-4 py-3 text-xs text-sky-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            {unusedArchive.length} media arsip pernah dikeluarkan dari galeri, jadi tidak tampil di
            Arsip Privat.
          </span>
          <button
            type="button"
            onClick={handleAddAllUnused}
            className="shrink-0 rounded-lg border border-sky-200/50 px-4 py-2 text-xs font-medium text-sky-50 hover:bg-sky-300/10 disabled:opacity-50"
          >
            Masukkan lagi ke galeri
          </button>
        </div>
      )}

      {canSave && (
        <p
          role="status"
          data-testid="gallery-autosave"
          className={`text-xs ${
            autoSave.status === "error"
              ? "rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-red-100"
              : "-mt-3 text-[#fdf3d8]/55"
          }`}
        >
          {autoSaveLabel(autoSave.status, dirty)}
          {autoSave.status === "error" && (
            <button type="button" onClick={autoSave.schedule} className="ml-3 underline">
              Coba lagi
            </button>
          )}
        </p>
      )}

      {loadState.status !== "ok" && (
        <p
          role="status"
          className="rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-xs text-[#fdf3d8]/80"
        >
          {loadState.status === "loading"
            ? "Memuat galeri tersimpan…"
            : galleryLoadNote(loadState.status).message}
        </p>
      )}

      {/* ------------------------------------------------ arsip-ibu upload */}
      {uploadOpen && (
        <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-4">
          <div className="flex flex-col gap-1">
            <h3 className="font-display text-lg text-[#fdf3d8]">Upload Media Arsip</h3>
            <p className="text-xs text-[#fdf3d8]/60">
              File ini masuk pool <span className="text-[#a8e6cf]">Arsip Ibu</span> — tidak pernah
              otomatis muncul di galeri pengalaman ulang tahun. Gambar (JPEG/PNG/WebP/GIF) maks 10
              MB · Video MP4 maks 50 MB; video yang lebih besar dikompres otomatis dulu di
              browser. Foto JPEG, PNG, dan WebP bisa di-crop ke rasio scrapbook 4:5 sebelum upload.
            </p>
          </div>

          <label className="flex w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/20 px-4 py-6 text-sm text-[#fdf3d8]/80 transition-colors hover:border-[#a8e6cf]/60 hover:text-[#fdf3d8] focus-within:border-[#a8e6cf]/60">
            <span>Pilih satu atau beberapa file dari perangkat…</span>
            <input
              type="file"
              accept={UPLOAD_ACCEPT}
              multiple
              disabled={uploading}
              onChange={handleUploadFileChange}
              className="sr-only"
              aria-label="Pilih beberapa file media arsip"
            />
          </label>

          {uploadError && (
            <p
              role="alert"
              className="whitespace-pre-line rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {uploadError}
            </p>
          )}

          {uploadProgress && (
            <p role="status" className="text-sm text-[#a8e6cf]">
              {uploadProgress.compressing !== undefined
                ? `Mengompres video ${uploadProgress.compressing}% (${uploadProgress.done + 1} dari ${uploadProgress.total}): ${uploadProgress.name}`
                : `Mengunggah ${uploadProgress.done + 1} dari ${uploadProgress.total}: ${uploadProgress.name}`}
            </p>
          )}

          {uploadSelected.length > 0 ? (
            <div className="space-y-4">
              <ul className="space-y-3">
                {uploadSelected.map((selected, index) => (
                  <li
                    key={selected.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-black/50">
                        {selected.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={selected.uploadUrl ?? selected.url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <video
                            src={selected.url}
                            preload="metadata"
                            aria-label={`Pratinjau ${selected.name}`}
                            className="h-full w-full object-contain"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="break-all text-sm text-[#fdf3d8]/90">{selected.name}</p>
                        <p className="text-xs text-[#fdf3d8]/60">
                          {selected.kind === "video" ? "Video" : "Gambar"} ·{" "}
                          {uploadFormatBytes(selected.uploadFile?.size ?? selected.size)}
                          {selected.uploadFile ? " · crop 4:5" : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {selected.kind === "image" && selected.file.type !== "image/gif" && (
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => setUploadCropIndex(index)}
                          className="text-xs text-[#a8e6cf] underline underline-offset-4 disabled:opacity-50"
                        >
                          {selected.uploadFile ? "Atur crop" : "Crop 4:5"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => removeSelectedUpload(selected.id)}
                        className="text-xs text-red-200 underline underline-offset-4 disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleUploadSave}
                  disabled={uploading}
                  className="rounded-lg bg-gradient-to-r from-[#a8e6cf] to-[#d8f3e4] px-6 py-2.5 text-sm font-semibold text-[#050814] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8e6cf] disabled:opacity-50"
                >
                  {uploading
                    ? `Mengunggah ${uploadProgress?.done ?? 0}/${uploadProgress?.total ?? uploadSelected.length}…`
                    : `Unggah ${uploadSelected.length} File ke Server`}
                </button>
                <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/15 px-6 py-2.5 text-sm text-[#fdf3d8]/90 transition-colors hover:bg-white/5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#a8e6cf]">
                  Tambah File
                  <input
                    type="file"
                    accept={UPLOAD_ACCEPT}
                    multiple
                    disabled={uploading}
                    onChange={handleUploadFileChange}
                    className="sr-only"
                    aria-label="Tambah beberapa file media arsip"
                  />
                </label>
                <button
                  type="button"
                  onClick={clearUploadSelection}
                  disabled={uploading}
                  className="rounded-lg border border-white/15 px-6 py-2.5 text-sm text-[#fdf3d8]/90 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d77a]"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={clearUploadSelection}
              className="rounded-lg border border-white/15 px-6 py-2.5 text-sm text-[#fdf3d8]/90 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d77a]"
            >
              Batal
            </button>
          )}
        </section>
      )}

      {uploadCropIndex !== null &&
        uploadSelected[uploadCropIndex]?.kind === "image" &&
        uploadSelected[uploadCropIndex].file.type !== "image/gif" && (
          <ScrapbookImageCropper
            file={uploadSelected[uploadCropIndex].file}
            onCancel={clearUploadCrop}
            onApply={applyUploadCrop}
          />
        )}

      {/* ---------------------------------------------------- media library */}
      {mediaState.status !== "ok" && (
        <p role="status" className="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-xs text-[#fdf3d8]/70">
          {mediaState.status === "loading"
            ? "Memuat pustaka media…"
            : mediaState.status === "unauthorized"
              ? "Sesi/izin tidak mencukupi untuk memuat pustaka media."
              : "Pustaka media tidak dapat dimuat. Galeri tidak menampilkan contoh palsu."}
        </p>
      )}

      {/* ------------------------------------------------------ intro video */}
      <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-5 space-y-4">
        <h3 className="font-display text-lg text-[#fdf3d8]">Video Pembuka</h3>

        {videos.length === 0 ? (
          <p className="text-sm text-[#fdf3d8]/60">
            Belum ada video arsip. Tanpa video pembuka, pengunjung langsung masuk ke galeri.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
            <div className="space-y-2">
              {introMedia ? (
                <>
                  <div className="overflow-hidden rounded-xl">
                    <MediaPreview
                      id={introMedia.id}
                      kind="video"
                      label={`Video pembuka: ${introMedia.name}`}
                      className="aspect-video"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-[#fdf3d8]/70" title={introMedia.name}>
                      {introMedia.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSetIntro(null)}
                      className="shrink-0 rounded-lg border border-white/15 px-2.5 py-1 text-xs text-[#fdf3d8]/80 hover:bg-white/5"
                    >
                      Lepas
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-white/15 px-4 text-center text-xs text-[#fdf3d8]/55">
                  Belum dipilih — pengunjung langsung masuk ke galeri.
                </div>
              )}
            </div>

            <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {videos.map((video) => {
                const chosen = gallery.introMediaId === video.id;
                return (
                  <li
                    key={video.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                      chosen ? "border-[#f6d77a]/40 bg-[#f6d77a]/10" : "border-white/10 bg-white/5"
                    }`}
                  >
                    <span className="truncate text-sm text-[#fdf3d8]/85" title={video.name}>
                      {video.name}
                    </span>
                    <button
                      type="button"
                      disabled={chosen}
                      onClick={() => handleSetIntro(video.id)}
                      className="shrink-0 rounded-lg border border-[#f6d77a]/40 px-2.5 py-1 text-xs text-[#f6d77a] hover:bg-[#f6d77a]/10 disabled:border-transparent disabled:opacity-70"
                    >
                      {chosen ? "Terpilih" : "Jadikan pembuka"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* ------------------------------------------- pick from archive media */}
      {(videos.length > 0 || images.length > 0) && (
        <details className="group rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="font-display text-lg text-[#fdf3d8]">Pilih dari Media Arsip</span>
              <span className="ml-2 text-xs text-[#fdf3d8]/55">
                {videos.length} video · {images.length} foto
              </span>
            </span>
            <span
              aria-hidden="true"
              className="text-[#fdf3d8]/60 transition-transform group-open:rotate-180"
            >
              ▾
            </span>
          </summary>

          <div className="space-y-5 border-t border-white/10 px-5 py-4">
            <p className="text-xs text-[#fdf3d8]/55">
              File yang baru diunggah sudah otomatis masuk galeri. Pakai ini untuk memasukkan lagi
              file yang pernah dihapus dari galeri.
            </p>

            {videos.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {videos.map((video) => {
                  const used = isMediaUsed(gallery, video.id);
                  return (
                    <li
                      key={video.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/5"
                    >
                      <MediaPreview
                        id={video.id}
                        kind="video"
                        label={`Pratinjau ${video.name}`}
                        className="aspect-video"
                      />
                      <div className="flex flex-1 flex-col gap-2 p-2">
                        <p className="truncate text-xs text-[#fdf3d8]/80" title={video.name}>
                          {video.name}
                        </p>
                        <button
                          type="button"
                          disabled={used}
                          onClick={() => handleAddVideo(video)}
                          className="mt-auto w-full rounded-lg border border-[#f6d77a]/40 px-2 py-1.5 text-xs text-[#f6d77a] hover:bg-[#f6d77a]/10 disabled:opacity-45"
                        >
                          {used ? "Sudah dipakai" : "Tambah ke galeri"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {images.length > 0 && (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {images.map((image) => {
                  const used = isMediaUsed(gallery, image.id);
                  return (
                    <li
                      key={image.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/5"
                    >
                      <MediaPreview id={image.id} kind="image" label={image.name} />
                      <div className="flex flex-1 flex-col gap-2 p-2">
                        <p className="truncate text-xs text-[#fdf3d8]/80" title={image.name}>
                          {image.name}
                        </p>
                        <button
                          type="button"
                          disabled={used}
                          onClick={() => handleAddPhoto(image)}
                          className="mt-auto w-full rounded-lg border border-[#f6d77a]/40 px-2 py-1.5 text-xs text-[#f6d77a] hover:bg-[#f6d77a]/10 disabled:opacity-45"
                        >
                          {used ? "Sudah dipakai" : "Tambah"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </details>
      )}

      {/* ------------------------------------------------------- gallery list */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg text-[#fdf3d8]">Isi Galeri</h3>
          <p className="text-xs text-[#fdf3d8]/60">
            {gallery.videos.length} video · {gallery.photos.length} foto
          </p>
        </div>
        {emptyTitles > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#f6d77a]/25 bg-[#f6d77a]/5 px-4 py-3">
            <p className="text-sm text-[#fdf3d8]/80">
              {emptyTitles} foto/video belum punya judul.
            </p>
            <button
              type="button"
              onClick={handleFillEmptyTitles}
              className="rounded-lg border border-[#f6d77a]/45 px-3 py-1.5 text-xs text-[#f6d77a] hover:bg-[#f6d77a]/10"
            >
              Isi judul dari nama file
            </button>
          </div>
        )}

        {gallery.videos.length === 0 && gallery.photos.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#fdf3d8]/70">
            Belum ada video atau foto di galeri.
          </p>
        ) : (
          <>
          {gallery.videos.length > 0 && (
            <section className="space-y-3">
            <h4 className="text-sm font-medium uppercase tracking-[0.2em] text-[#fdf3d8]/70">
              Video Kenangan ({gallery.videos.length})
            </h4>
            <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {gallery.videos.map((video, index) => {
                const media = mediaState.files.find((file) => file.id === video.mediaId);
                return (
                  <li key={video.mediaId} className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b1226]/80">
                    <MediaPreview
                      id={video.mediaId}
                      kind="video"
                      label={video.title || media?.name || "Video kenangan"}
                      className="aspect-video"
                    />
                    <div className="flex flex-1 flex-col gap-2.5 p-3">
                      <p className="truncate text-xs text-[#fdf3d8]/55" title={media?.name}>{media?.name}</p>
                      <input
                        value={video.title}
                        onChange={(event) => setGallery(updateVideo(gallery, video.mediaId, { title: event.target.value }))}
                        placeholder="Judul video"
                        maxLength={255}
                        className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-[#f8fafc] placeholder:text-white/40"
                      />
                      <textarea
                        value={video.description}
                        onChange={(event) => setGallery(updateVideo(gallery, video.mediaId, { description: event.target.value }))}
                        placeholder="Cerita video ini…"
                        rows={2}
                        className="w-full resize-none rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-[#f8fafc] placeholder:text-white/40"
                      />
                      <label className="block text-xs text-[#fdf3d8]/70">
                        Tanggal kenangan (opsional)
                        <input
                          type="date"
                          value={video.memoryDate ?? ""}
                          onChange={(event) => setGallery(updateVideo(gallery, video.mediaId, { memoryDate: event.target.value || null }))}
                          className="mt-1 w-full rounded-md border border-white/15 bg-[#0b1226] px-3 py-2 text-sm text-[#f8fafc]"
                        />
                      </label>
                      <div className="mt-auto flex items-center justify-between">
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setGallery(moveVideo(gallery, index, -1))} disabled={index === 0} aria-label="Naikkan urutan video" className="rounded-md border border-white/20 px-3 py-1 text-xs disabled:opacity-40">↑</button>
                          <button type="button" onClick={() => setGallery(moveVideo(gallery, index, 1))} disabled={index === gallery.videos.length - 1} aria-label="Turunkan urutan video" className="rounded-md border border-white/20 px-3 py-1 text-xs disabled:opacity-40">↓</button>
                        </div>
                        <button type="button" onClick={() => setPendingRemove(video.mediaId)} className="rounded-md border border-red-400/50 px-3 py-1 text-xs text-red-200 hover:bg-red-500/10">Hapus dari galeri</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            </section>
          )}
          {gallery.photos.length > 0 && (
          <section className="space-y-3">
          <h4 className="text-sm font-medium uppercase tracking-[0.2em] text-[#fdf3d8]/70">
            Foto Kenangan ({gallery.photos.length})
          </h4>
          <ol className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {gallery.photos.map((photo, index) => {
              const media = mediaState.files.find((f) => f.id === photo.mediaId);
              return (
                <li
                  key={photo.mediaId}
                  className="flex flex-col rounded-[14px] bg-[#fdf6e3] p-2.5 pb-3 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)] ring-1 ring-black/5"
                >
                  <div className="aspect-square overflow-hidden rounded-[6px] bg-black/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/media/${photo.mediaId}`}
                      alt={media?.name ?? "Foto galeri"}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] uppercase tracking-[0.25em] text-[#7a6a4a]">
                    #{index + 1}
                  </p>

                  <div className="mt-2 space-y-2">
                    <input
                      value={photo.title}
                      onChange={(e) => setGallery(updatePhoto(gallery, photo.mediaId, { title: e.target.value }))}
                      placeholder="Judul foto"
                      maxLength={255}
                      className="w-full rounded-md border border-[#d8c9a3] bg-white/70 px-3 py-2 text-sm text-[#3a2f1c] placeholder-[#9a8b6a] focus:outline-none focus:ring-1 focus:ring-[#b99a4e]"
                    />
                    <textarea
                      value={photo.description}
                      onChange={(e) =>
                        setGallery(updatePhoto(gallery, photo.mediaId, { description: e.target.value }))
                      }
                      placeholder="Cerita foto ini…"
                      rows={2}
                      className="w-full resize-none rounded-md border border-[#d8c9a3] bg-white/70 px-3 py-2 text-sm leading-relaxed text-[#3d3020]"
                    />
                    <label className="block text-[11px] text-[#7a6a4a]">
                      Tanggal kenangan (opsional)
                      <input
                        type="date"
                        value={photo.memoryDate ?? ""}
                        onChange={(e) =>
                          setGallery(
                            updatePhoto(gallery, photo.mediaId, { memoryDate: e.target.value || null }),
                          )
                        }
                        className="mt-1 w-full rounded-md border border-[#d8c9a3] bg-white/70 px-3 py-1.5 text-sm text-[#3a3427]"
                      />
                    </label>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGallery(movePhoto(gallery, index, -1))}
                        disabled={index === 0}
                        aria-label="Naikkan urutan foto"
                        className="rounded-md border border-[#d8c9a3] px-2.5 py-1 text-xs text-[#5a4c30] hover:bg-[#efe4c9] disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => setGallery(movePhoto(gallery, index, 1))}
                        disabled={index === gallery.photos.length - 1}
                        aria-label="Turunkan urutan foto"
                        className="rounded-md border border-[#d8c9a3] px-2.5 py-1 text-xs text-[#5a4c30] hover:bg-[#efe4c9] disabled:opacity-40"
                      >
                        ↓
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingRemove(photo.mediaId)}
                      aria-label="Hapus dari galeri"
                      className="rounded-md border border-red-400/50 px-2.5 py-1 text-xs text-red-700 hover:bg-red-500/10"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          </section>
          )}
          </>
        )}
      </section>

      <ConfirmDialog
        open={pendingRemove !== null}
        title="Hapus media dari galeri?"
        description="Media ini dihapus dari susunan galeri saja. Berkas sumber tetap tersimpan di server dan Pustaka Media."
        confirmLabel="Hapus dari galeri"
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
      />

      <ConfirmDialog
        open={confirmReload}
        title="Muat ulang dari server?"
        description="Ada perubahan yang belum disimpan. Memuat ulang akan menimpa perubahan di layar ini dengan versi server."
        confirmLabel="Ya, muat ulang"
        onConfirm={() => void reloadFromServer()}
        onCancel={() => setConfirmReload(false)}
      />
    </div>
  );
}
