"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_LETTER_DRAFT,
  EMPTY_LETTER_DRAFT,
  loadLetterForAge,
  saveLetterForAge,
  type LetterDraft,
} from "@/components/birthday/LetterScene";
import { useToast } from "@/components/admin/ui/ToastProvider";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import { cycleContainingUpload, isCycleRevealed } from "@/lib/birthday/cycle";
import { saveLetterEnsuringEdition } from "@/lib/birthday/letter-sync";
import {
  MAX_FUNCTION_UPLOAD_BYTES,
  compressForUpload,
  readIntoMemory,
} from "@/lib/media/compress";
import { MAX_SOURCE_VIDEO_BYTES, compressVideoToFit } from "@/lib/media/compress-video";
import { createScrapbookCrop, detectCropPosition } from "@/lib/media/crop-image";
import { MEDIA_TITLE_MAX, titleFromFileName } from "@/lib/media/file-title";
import ScrapbookImageCropper from "@/components/admin/media/ScrapbookImageCropper";

/**
 * Pustaka Media — upload photos/videos to the private local server store.
 *
 * No mock data. File type (magic bytes), size limits, authentication, and the
 * private (non-`public/`) store are unchanged. Several files can be picked and
 * uploaded in one go; each carries its own Judul ("title", taken from the file
 * name to start with) dan Keterangan ("description"), stored with the record; saved images in the birthday pool can be set as the opening
 * thumbnail of the birthday experience (written into the edition's browser
 * draft, then sent to the server from "Tulis Surat" when final).
 */

type MediaKind = "image" | "video";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
// A video above the hosting request limit is compressed to fit before upload.
const MAX_VIDEO_BYTES = MAX_SOURCE_VIDEO_BYTES;

/**
 * Client-side pre-checks — an early convenience filter, NOT a security
 * boundary. The server re-validates the real type via magic bytes and the
 * size before storing anything.
 */
const ALLOWED_TYPES: ReadonlyArray<{ mime: string; exts: string[]; kind: MediaKind }> = [
  { mime: "image/jpeg", exts: ["jpg", "jpeg"], kind: "image" },
  { mime: "image/png", exts: ["png"], kind: "image" },
  { mime: "image/webp", exts: ["webp"], kind: "image" },
  { mime: "image/gif", exts: ["gif"], kind: "image" },
  { mime: "video/mp4", exts: ["mp4"], kind: "video" },
];

const ACCEPT =
  ".jpg,.jpeg,.png,.webp,.gif,.mp4,image/jpeg,image/png,image/webp,image/gif,video/mp4";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Edition (age) this photo belongs to: the birthday cycle its UPLOAD time falls
 * in — the same rule as the gallery. Unknown/out-of-registry cycles fall back to
 * the age-1 edition.
 */
function editionAgeFor(item: SavedMedia): number {
  return cycleContainingUpload(Date.parse(item.createdAt))?.age ?? 1;
}

/**
 * True when the photo's edition has already gone live: from the reveal instant
 * the edition is FROZEN, so its opening thumbnail can no longer change (the
 * server refuses the letter write). Falls back to `false` for an unknown cycle.
 */
function editionFrozen(item: SavedMedia): boolean {
  const cycle = cycleContainingUpload(Date.parse(item.createdAt));
  return cycle !== null && isCycleRevealed(cycle.year, new Date());
}

/**
 * "Jadikan Thumbnail" — make this image the opening frame of the birthday
 * experience. See `setThumbnail` for the two places the choice is written.
 *
 * Only IMAGES in the BIRTHDAY pool can be the opening thumbnail; Arsip Ibu media
 * is excluded, and an edition that has already gone live is frozen. The button
 * ASKS FOR CONFIRMATION first — the choice changes what every visitor sees.
 */
function ThumbnailButton({ item, onSet }: { item: SavedMedia; onSet: (item: SavedMedia) => void }) {
  if (item.kind !== "image" || item.collection === "archive") return null;
  const frozen = editionFrozen(item);
  return (
    <button
      type="button"
      onClick={() => onSet(item)}
      disabled={frozen}
      title={frozen ? "Edisi ini sudah tayang — thumbnail dibekukan." : undefined}
      className="inline-flex items-center gap-2 rounded-lg border border-[#f6d77a]/40 px-3 py-1.5 text-xs font-medium text-[#f6d77a] transition-colors hover:bg-[#f6d77a]/10 disabled:cursor-not-allowed disabled:opacity-45"
    >
      Jadikan Thumbnail
    </button>
  );
}

function validateFile(file: File): { kind: MediaKind } | { error: string } {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const entry = ALLOWED_TYPES.find((t) => t.mime === file.type && t.exts.includes(ext));
  if (!entry) {
    return {
      error: "Tipe file tidak didukung. Gunakan gambar JPEG, PNG, WebP, GIF, atau video MP4.",
    };
  }
  const limit = entry.kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (file.size > limit) {
    return {
      error: `Ukuran file terlalu besar (${formatBytes(file.size)}). Maksimal ${
        entry.kind === "image" ? "10 MB untuk gambar" : "1 GB untuk video"
      }.`,
    };
  }
  return { kind: entry.kind };
}

interface SelectedFile {
  id: string;
  file: File;
  uploadFile?: File;
  name: string;
  size: number;
  kind: MediaKind;
  url: string;
  uploadUrl?: string;
  title: string;
  description: string;
}

function revokeUrls(item: SelectedFile) {
  URL.revokeObjectURL(item.url);
  if (item.uploadUrl) URL.revokeObjectURL(item.uploadUrl);
}

interface SavedMedia {
  id: string;
  name: string;
  mime: string;
  kind: MediaKind;
  size: number;
  createdAt: string;
  collection?: "birthday" | "archive";
  title?: string | null;
  description?: string | null;
}

/**
 * The photo cut to the 4:5 birthday frame with its subject in the middle, or
 * null when the browser cannot do it (the original is then used as it is). A
 * GIF is left alone: cropping would drop the animation.
 */
async function autoCrop(file: File): Promise<File | null> {
  if (file.type === "image/gif") return null;
  try {
    return await createScrapbookCrop(file, await detectCropPosition(file));
  } catch {
    return null;
  }
}

export default function AdminMediaPage() {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState<SelectedFile[]>([]);
  /** The file whose crop dialog is open. */
  const [cropId, setCropId] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  const [saved, setSaved] = useState<SavedMedia[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    /** Set while a video is being compressed, 0–100. */
    compressing?: number;
  } | null>(null);

  const { showToast } = useToast();

  // Free the previews still on screen when the page goes away.
  const selectedRef = useRef(selected);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  useEffect(() => () => selectedRef.current.forEach(revokeUrls), []);

  function updateSelected(id: string, change: Partial<SelectedFile>) {
    setSelected((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));
  }

  function removeSelected(id: string) {
    setSelected((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item) revokeUrls(item);
      return current.filter((entry) => entry.id !== id);
    });
  }

  // Load already-stored media (private endpoint; needs an admin session).
  useEffect(() => {
    let active = true;
    fetch("/api/media")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { data?: SavedMedia[] }) => {
        // Private archive uploads are managed on Admin → Arsip only; the
        // library shows the birthday and music media.
        if (active && Array.isArray(body.data)) {
          setSaved(body.data.filter((item) => item.collection !== "archive"));
        }
      })
      .catch(() => {
        if (active) setListError("Masuk sebagai admin untuk melihat media tersimpan.");
      });
    return () => {
      active = false;
    };
  }, []);

  /**
   * Adds the picked files to the list, each read, checked and (photos)
   * cropped to the frame. A file that cannot be used is reported by name; the
   * others are still added.
   */
  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const picked = Array.from(input.files ?? []);
    if (picked.length === 0) return;

    setPickerError(null);
    setSaveError(null);
    setPreparing(true);
    const accepted: SelectedFile[] = [];
    const rejected: string[] = [];
    try {
      for (const original of picked) {
        const result = validateFile(original);
        if ("error" in result) {
          rejected.push(`${original.name}: ${result.error}`);
          continue;
        }
        let file: File;
        try {
          file = result.kind === "image" ? await readIntoMemory(original) : original;
        } catch {
          rejected.push(
            `${original.name}: Foto tidak bisa dibaca dari perangkat ini. Jika foto tersimpan di cloud (Google Photos/iCloud), unduh dulu ke galeri, lalu pilih lagi.`,
          );
          continue;
        }
        const cropped = result.kind === "image" ? await autoCrop(file) : null;
        accepted.push({
          id: crypto.randomUUID(),
          file,
          name: file.name,
          size: file.size,
          kind: result.kind,
          url: URL.createObjectURL(file),
          ...(cropped ? { uploadFile: cropped, uploadUrl: URL.createObjectURL(cropped) } : {}),
          title: titleFromFileName(file.name),
          description: "",
        });
      }
    } finally {
      // Allow re-selecting the same file name/content later.
      input.value = "";
      setPreparing(false);
    }

    setSelected((current) => [...current, ...accepted]);
    if (rejected.length > 0) setPickerError(`File dilewati:\n${rejected.join("\n")}`);
  }

  function clearSelection() {
    selected.forEach(revokeUrls);
    setSelected([]);
    setCropId(null);
    setPickerError(null);
    setSaveError(null);
    setProgress(null);
    setPickerOpen(false);
  }

  /** Uploads one file; returns the stored record or throws with a message for the admin. */
  async function uploadOne(item: SelectedFile): Promise<SavedMedia> {
    let sentBytes: number | null = null;
    try {
      // Shrink photos in the browser first: a camera-sized JPEG becomes a
      // modest, still-sharp file, so every grid that renders it stays light.
      // Videos and GIFs pass through unchanged (see `lib/media/compress.ts`).
      const source =
        item.kind === "video"
          ? await compressVideoToFit(item.file, MAX_FUNCTION_UPLOAD_BYTES, (fraction) =>
              setProgress((current) =>
                current ? { ...current, compressing: Math.round(fraction * 100) } : current,
              ),
            )
          : (item.uploadFile ?? item.file);
      setProgress((current) => (current ? { ...current, compressing: undefined } : current));
      const shrunk = await compressForUpload(source, item.kind);
      if (shrunk.file.size > MAX_IMAGE_BYTES && item.kind === "image") {
        throw new Error("Ukuran foto hasil crop masih melebihi 10 MB.");
      }
      if (shrunk.file.size > MAX_FUNCTION_UPLOAD_BYTES) {
        throw new Error(
          `File masih ${formatBytes(shrunk.file.size)}. Server menerima maksimal ${formatBytes(
            MAX_FUNCTION_UPLOAD_BYTES,
          )} per unggahan. Perkecil file ini dulu.`,
        );
      }
      sentBytes = shrunk.file.size;

      const form = new FormData();
      form.append("file", shrunk.file, shrunk.file.name);
      form.append("title", item.title);
      form.append("description", item.description);
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "x-vanka-request": "1" },
        body: form,
      });
      const body = (await res.json().catch(() => null)) as
        | { data?: SavedMedia; error?: { message?: string } }
        | null;
      if (!res.ok || !body?.data) {
        throw new Error(body?.error?.message ?? "Gagal menyimpan file ke server.");
      }
      return body.data;
    } catch (error) {
      if (error instanceof Error && !(error instanceof TypeError)) throw error;
      throw new Error(
        sentBytes === null
          ? "File gagal disiapkan di browser. Coba pilih file lagi."
          : `Koneksi terputus saat mengunggah (${formatBytes(sentBytes)}). Periksa internet, lalu coba lagi.`,
      );
    }
  }

  /**
   * Uploads the list one file after another. Uploaded files leave the list;
   * failed ones stay, with the reason, so they can be sent again.
   */
  async function handleSave() {
    if (selected.length === 0 || saving || preparing) return;
    setSaving(true);
    setSaveError(null);
    const pending = [...selected];
    const failed: string[] = [];
    let uploaded = 0;
    try {
      for (const [index, item] of pending.entries()) {
        setProgress({ done: index, total: pending.length });
        try {
          const record = await uploadOne(item);
          uploaded += 1;
          setSaved((prev) => [record, ...prev]);
          removeSelected(item.id);
        } catch (error) {
          failed.push(`${item.name}: ${error instanceof Error ? error.message : "Upload gagal."}`);
        }
      }
    } finally {
      setSaving(false);
      setProgress(null);
    }

    if (uploaded > 0) {
      showToast({
        title: "Tersimpan",
        message: `${uploaded} file tersimpan di penyimpanan aman (R2).`,
        type: "success",
      });
    }
    if (failed.length > 0) {
      setSaveError(`Gagal mengunggah ${failed.length} file:\n${failed.join("\n")}`);
    } else {
      setPickerOpen(false);
      setPickerError(null);
    }
  }

  function applyCrop(file: File) {
    const item = selected.find((entry) => entry.id === cropId);
    if (item) {
      if (item.uploadUrl) URL.revokeObjectURL(item.uploadUrl);
      updateSelected(item.id, { uploadFile: file, uploadUrl: URL.createObjectURL(file) });
    }
    setCropId(null);
  }

  function keepOriginal(item: SelectedFile) {
    if (item.uploadUrl) URL.revokeObjectURL(item.uploadUrl);
    updateSelected(item.id, { uploadFile: undefined, uploadUrl: undefined });
  }

  /** The photo awaiting confirmation, or null when no dialog is open. */
  const [thumbCandidate, setThumbCandidate] = useState<SavedMedia | null>(null);
  const [thumbSaving, setThumbSaving] = useState(false);

  /**
   * Ask before changing the opening frame — this is what every visitor sees on
   * the birthday page, so it is not a silent edit.
   */
  function requestThumbnail(item: SavedMedia) {
    if (editionFrozen(item)) {
      showToast({
        title: "Sudah tayang — dibekukan",
        message:
          "Edisi foto ini sudah lewat tanggal ulang tahunnya; bingkai pembukanya dibekukan dan tidak dapat diubah lagi.",
        type: "error",
      });
      return;
    }
    setThumbCandidate(item);
  }

  /**
   * Make the confirmed photo the opening frame of its birthday edition.
   *
   * It is written to TWO places, and both are required:
   *
   *  1. The BROWSER DRAFT (`localStorage`) — what the ADMIN preview reads. An
   *     admin must see their own unsaved choice immediately.
   *  2. The SERVER letter (`POST /api/birthday/letters`) — what the PUBLIC
   *     experience reads after the reveal. Without this the thumbnail only ever
   *     existed in one browser and never appeared on the published page, which
   *     is exactly the bug this fixes.
   *
   * The `src` is stored as the private `/api/media/[id]` URL. The public read
   * rewrites it to the date-gated gallery route (`letters/public-view.ts`), so
   * no private path is ever served to a visitor.
   */
  async function setThumbnail(item: SavedMedia) {
    const age = editionAgeFor(item);
    const thumbnail = {
      src: `/api/media/${item.id}`,
      alt: item.title?.trim() || item.name,
      ...(item.description?.trim() ? { caption: item.description.trim() } : {}),
    };

    const base: LetterDraft =
      loadLetterForAge(age) ?? (age === 1 ? DEFAULT_LETTER_DRAFT : EMPTY_LETTER_DRAFT);
    const draft: LetterDraft = { ...base, thumbnail };
    saveLetterForAge(age, draft);

    setThumbSaving(true);
    try {
      const outcome = await saveLetterEnsuringEdition(fetch, age, draft);
      if (outcome.status === "saved") {
        showToast({
          title: "Thumbnail diset",
          message: `Foto ini sekarang jadi bingkai pembuka ulang tahun ke-${age} dan sudah tersimpan di server.`,
          type: "success",
        });
      } else if (outcome.status === "published") {
        showToast({
          title: "Edisi sudah tayang",
          message:
            "Tersimpan di draf browser, tetapi server menolak karena edisi ini sudah tayang. Bingkai publik tidak berubah.",
          type: "error",
        });
      } else if (outcome.status === "validation") {
        showToast({
          title: "Input ditolak server",
          message: `Tersimpan di draf browser, tetapi server menolak: ${outcome.message}`,
          type: "error",
        });
      } else if (outcome.status === "unauthorized") {
        showToast({
          title: "Sesi berakhir",
          message: "Tersimpan di draf browser, tetapi server menolak: sesi admin tidak valid.",
          type: "error",
        });
      } else {
        showToast({
          title: "Belum tersimpan ke server",
          message:
            "Tersimpan di draf browser, tetapi server tidak dapat dihubungi. Coba lagi dari “Tulis Surat”.",
          type: "error",
        });
      }
    } finally {
      setThumbSaving(false);
    }
  }

  const cropTarget = selected.find((item) => item.id === cropId && item.kind === "image") ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display tracking-widest text-[#fdf3d8]">Pustaka Media</h1>
          <p className="text-sm text-[#fdf3d8]/70 mt-2">
            *(Penyimpanan privat (Vercel + Cloudflare R2) — berkas tidak pernah masuk `public/`)*
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg bg-gradient-to-r from-[#f6d77a] to-[#fdf3d8] text-[#050814] px-5 py-2.5 text-sm font-medium hover:opacity-95 transition-opacity"
          onClick={() => {
            setPickerOpen((open) => !open);
          }}
        >
          {pickerOpen ? "Tutup Pemilih File" : "Tambah Media"}
        </button>
      </div>

      {pickerOpen && (
        <div className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-display tracking-wider text-[#fdf3d8]">Pilih File Media</h2>
            <p className="text-xs text-[#fdf3d8]/60">
              Gambar (JPEG, PNG, WebP, GIF) maks 10 MB · Video MP4 di atas{" "}
              {formatBytes(MAX_FUNCTION_UPLOAD_BYTES)} dikompres otomatis dulu di browser. Tipe nyata diperiksa
              ulang oleh server sebelum disimpan. Pilih beberapa file sekaligus; foto JPEG, PNG, dan
              WebP otomatis di-crop ke rasio scrapbook 4:5 dan bisa diatur ulang sebelum upload.
            </p>
          </div>

          <label className="flex w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/20 px-4 py-6 text-sm text-[#fdf3d8]/80 transition-colors hover:border-[#f6d77a]/60 hover:text-[#fdf3d8] focus-within:border-[#f6d77a]/60">
            <span>
              {selected.length > 0
                ? "Tambah file lagi…"
                : "Klik untuk memilih file dari perangkat (bisa beberapa sekaligus)…"}
            </span>
            <input
              type="file"
              accept={ACCEPT}
              multiple
              onChange={handleFileChange}
              disabled={saving || preparing}
              className="sr-only"
              aria-label="Pilih file media"
            />
          </label>

          {preparing && (
            <p role="status" className="text-sm text-[#fdf3d8]/75">
              Menyiapkan file…
            </p>
          )}

          {pickerError && (
            <p role="alert" className="whitespace-pre-line rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {pickerError}
            </p>
          )}

          {selected.length > 0 && (
            <div className="space-y-4">
              <p className="text-xs text-[#fdf3d8]/60">
                {selected.length} file siap diupload. Judul diambil dari nama file; ubah bila perlu.
                Foto sudah di-crop ke frame 4:5; foto asli di perangkat tidak diubah.
              </p>
              <ul className="grid gap-4 sm:grid-cols-2">
                {selected.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex items-center justify-center overflow-hidden rounded-xl bg-black/40">
                      {item.kind === "image" ? (
                        // Blob object URL: next/image cannot optimize it, so a plain
                        // <img> is used deliberately for the local preview.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.uploadUrl ?? item.url}
                          alt={`Pratinjau gambar ${item.name}`}
                          className={`max-h-56 w-auto object-contain ${item.uploadFile ? "aspect-[4/5]" : ""}`}
                        />
                      ) : (
                        <video
                          src={item.url}
                          controls
                          preload="metadata"
                          aria-label={`Pratinjau video ${item.name}`}
                          className="max-h-56 w-full object-contain"
                        />
                      )}
                    </div>
                    <p className="break-all text-xs text-[#fdf3d8]/60">
                      {item.name} · {formatBytes(item.uploadFile?.size ?? item.size)} ·{" "}
                      {item.kind === "image" ? "Gambar" : "Video"}
                      {item.uploadFile ? " · di-crop ke frame 4:5" : ""}
                    </p>

                    {item.kind === "image" && item.file.type !== "image/gif" && (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setCropId(item.id)}
                          disabled={saving}
                          className="rounded-lg border border-[#f6d77a]/45 px-3 py-1.5 text-xs text-[#f6d77a] transition hover:bg-[#f6d77a]/10 disabled:opacity-50"
                        >
                          {item.uploadFile ? "Atur ulang crop 4:5" : "Crop untuk scrapbook 4:5"}
                        </button>
                        {item.uploadFile && (
                          <button
                            type="button"
                            onClick={() => keepOriginal(item)}
                            disabled={saving}
                            className="text-xs text-[#fdf3d8]/65 underline underline-offset-4 hover:text-[#fdf3d8]"
                          >
                            Gunakan foto asli
                          </button>
                        )}
                      </div>
                    )}

                    <label className="block">
                      <span className="mb-1 block text-xs text-[#fdf3d8]/70">Judul</span>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(event) => updateSelected(item.id, { title: event.target.value })}
                        maxLength={MEDIA_TITLE_MAX}
                        disabled={saving}
                        className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-[#fdf3d8] placeholder:text-[#fdf3d8]/40 focus:border-[#f6d77a]/60 focus:outline-none"
                        aria-label={`Judul ${item.name}`}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs text-[#fdf3d8]/70">Keterangan (opsional)</span>
                      <textarea
                        value={item.description}
                        onChange={(event) => updateSelected(item.id, { description: event.target.value })}
                        maxLength={5000}
                        rows={2}
                        disabled={saving}
                        placeholder="Cerita singkat di balik foto atau video ini…"
                        className="w-full resize-y rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-[#fdf3d8] placeholder:text-[#fdf3d8]/40 focus:border-[#f6d77a]/60 focus:outline-none"
                        aria-label={`Keterangan ${item.name}`}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => removeSelected(item.id)}
                      disabled={saving}
                      className="text-xs text-red-200/80 underline underline-offset-4 hover:text-red-100 disabled:opacity-50"
                      aria-label={`Keluarkan ${item.name} dari daftar`}
                    >
                      Keluarkan dari daftar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {saveError && (
            <p role="alert" className="whitespace-pre-line rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {saveError}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || preparing}
                className="rounded-lg bg-gradient-to-r from-[#f6d77a] to-[#fdf3d8] px-6 py-2.5 text-sm font-semibold text-[#050814] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d77a] disabled:opacity-50"
              >
                {saving
                  ? progress?.compressing !== undefined
                    ? `Mengompres video ${progress.compressing}% (${progress.done + 1}/${progress.total})…`
                    : `Mengunggah ${(progress?.done ?? 0) + 1}/${progress?.total ?? selected.length}…`
                  : `Unggah ${selected.length} File ke Server`}
              </button>
            )}
            <button
              type="button"
              onClick={clearSelection}
              disabled={saving}
              className="rounded-lg border border-white/15 px-6 py-2.5 text-sm text-[#fdf3d8]/90 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d77a] disabled:opacity-50"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-display tracking-wider text-[#fdf3d8]">
          Media Tersimpan
        </h2>
        <p className="text-xs text-[#fdf3d8]/60">
          Media arsip private tidak tampil di sini; kelola di halaman Arsip Privat.
        </p>
        {listError ? (
          <p className="rounded-2xl border border-white/10 bg-[#0b1226]/70 px-6 py-4 text-sm text-[#fdf3d8]/70 backdrop-blur-xl">
            {listError}
          </p>
        ) : saved.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-[#0b1226]/70 px-6 py-4 text-sm text-[#fdf3d8]/70 backdrop-blur-xl">
            Belum ada media tersimpan.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {saved.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl overflow-hidden"
              >
                <div className="aspect-video bg-black/40 flex items-center justify-center">
                  {item.kind === "image" ? (
                    // Private endpoint; next/image cannot attach the session
                    // cookie through the optimizer, so <img> is used. The card
                    // decodes/renders at its own size (no `sizes`-less full
                    // resolution paint) and is lazy so a long library does not
                    // download everything at once.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/media/${item.id}`}
                      alt={item.title?.trim() || item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      src={`/api/media/${item.id}`}
                      controls
                      preload="metadata"
                      aria-label={item.name}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="text-sm font-medium text-[#fdf3d8] break-all">
                    {item.title?.trim() || item.name}
                  </h3>
                  {item.title?.trim() && item.name !== item.title?.trim() && (
                    <p className="text-xs text-[#fdf3d8]/50 break-all">{item.name}</p>
                  )}
                  {item.description?.trim() && (
                    <p className="text-xs text-[#fdf3d8]/75 leading-relaxed break-words">
                      {item.description.trim()}
                    </p>
                  )}
                  <p className="text-xs text-[#fdf3d8]/60">
                    {item.kind === "image" ? "Gambar" : "Video"} · {formatBytes(item.size)}
                  </p>
                  <p className="text-xs text-emerald-300/80">
                    Tersimpan aman (R2) · Pool{" "}
                    {item.collection === "archive" ? "Arsip Ibu" : "Ulang Tahun"}
                  </p>
                  <div className="pt-2">
                    <ThumbnailButton item={item} onSet={requestThumbnail} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {cropTarget && (
        <ScrapbookImageCropper
          file={cropTarget.file}
          onCancel={() => setCropId(null)}
          onApply={applyCrop}
        />
      )}

      <ConfirmDialog
        open={thumbCandidate !== null}
        title="Jadikan foto ini thumbnail?"
        description={
          thumbCandidate
            ? `"${thumbCandidate.title?.trim() || thumbCandidate.name}" akan menjadi bingkai pembuka ulang tahun ke-${editionAgeFor(
                thumbCandidate,
              )} dan langsung tersimpan, sehingga pengunjung melihatnya di halaman Vanka's First Universe.`
            : undefined
        }
        confirmLabel={thumbSaving ? "Menyimpan…" : "Ya, jadikan thumbnail"}
        cancelLabel="Batal"
        onConfirm={() => {
          const item = thumbCandidate;
          if (!item || thumbSaving) return;
          setThumbCandidate(null);
          void setThumbnail(item);
        }}
        onCancel={() => {
          if (!thumbSaving) setThumbCandidate(null);
        }}
      />
    </div>
  );
}
