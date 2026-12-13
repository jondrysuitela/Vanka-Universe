"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/admin/ui/ToastProvider";
import { autoSaveLabel, useAutoSave } from "@/components/admin/ui/useAutoSave";
import {
  EMPTY_ARCHIVE_DRAFT,
  loadArchiveDraft,
  saveArchiveDraft,
  type PrivateArchiveDraft,
} from "@/lib/archive/draft";
import {
  archiveStatusNote,
  loadArchive,
  reconcileArchive,
  saveArchive,
  saveArchiveMessage,
  toDraftFromServer,
  type ArchiveServerStatus,
  type ServerArchive,
} from "@/lib/archive/archive-sync";
import AdminArchiveGallery from "@/components/admin/archive/AdminArchiveGallery";

/**
 * Arsip Privat — "Tentang Ibumu".
 *
 * Edits the private archive narrative. Every edit is kept in this browser at
 * once and saved to the server automatically shortly after (no manual save
 * button). Media files upload separately; the gallery editor below saves its
 * own arrangement the same way.
 */

export default function AdminArchivePage() {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<PrivateArchiveDraft>(EMPTY_ARCHIVE_DRAFT);

  // Server view. The local draft is never deleted or overwritten by a save.
  const [serverStatus, setServerStatus] = useState<ArchiveServerStatus>("checking");
  const [serverArchive, setServerArchive] = useState<ServerArchive | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDraft(loadArchiveDraft()));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Read the server archive ONCE (GET only). No write, no auto-overwrite.
  // A failed load is reported honestly and never treated as "no archive".
  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await loadArchive(fetch);
      if (!active) return;
      if (result.status === "ok") {
        setServerStatus("ok");
        setServerArchive(result.archive);
      } else {
        setServerStatus(result.status);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function update(patch: Partial<PrivateArchiveDraft>) {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveArchiveDraft(next);
      return next;
    });
    setEdited(true);
    autoSave.schedule();
  }

  // Latest draft for the auto-save (state in the closure may be stale).
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  const [edited, setEdited] = useState(false);

  /** Server save of the current draft. Never touches the local draft. */
  async function saveNow(): Promise<boolean> {
    const result = await saveArchive(fetch, draftRef.current);
    if (result.status === "saved") {
      setServerStatus("ok");
      setServerArchive(result.archive);
      setEdited(false);
      return true;
    }
    showToast(saveArchiveMessage(result));
    if (result.status === "unauthorized") setServerStatus("unauthorized");
    else if (result.status === "unavailable") setServerStatus("unavailable");
    return false;
  }

  const autoSave = useAutoSave(saveNow, 1200);

  /** Conflict choice: send the local draft to the server now. */
  function saveToServer() {
    autoSave.schedule();
    autoSave.flush();
  }

  /** Explicitly load the server version into the editor — never automatic. */
  function loadServerIntoTeditor() {
    if (!serverArchive) return;
    const next = toDraftFromServer(serverArchive);
    setDraft(next);
    // The server version is now also the local draft, so nothing diverges.
    saveArchiveDraft(next);
    showToast({
      title: "Versi server dimuat ke editor",
      message: "Isi editor dan draf di browser ini kini sama dengan versi server.",
      type: "info",
    });
  }

  const recon = reconcileArchive(draft, serverArchive);
  const statusNote = archiveStatusNote(serverStatus, recon.hasServer);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display tracking-widest text-[#fdf3d8]">Arsip Privat</h1>
        <p className="text-sm text-[#fdf3d8]/70 mt-2">
          Arsip “Tentang Ibumu”, hanya bisa dibuka dengan PIN.
        </p>
        {/* Only a problem with the server is worth a banner. */}
        {statusNote.tone !== "info" && (
          <p
            role="status"
            className={`mt-3 rounded-lg border px-4 py-3 text-xs ${
              statusNote.tone === "error"
                ? "border-red-400/40 bg-red-500/10 text-red-100"
                : "border-amber-300/40 bg-amber-400/10 text-amber-100"
            }`}
          >
            {statusNote.text}
          </p>
        )}
      </div>

      <div>
        <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-4">
          <h2 className="text-lg font-display text-[#fdf3d8]">Judul &amp; Narasi</h2>

          <div>
            <label htmlFor="archive-title" className="text-sm text-[#fdf3d8]/80">
              Judul Arsip
            </label>
            <input
              id="archive-title"
              value={draft.title}
              onChange={(e) => update({ title: e.target.value })}
              className="mt-2 w-full rounded-lg bg-transparent border border-white/15 px-4 py-2.5 text-sm text-[#f8fafc] focus:outline-none focus:ring-1 focus:ring-[#f6d77a]/40"
              placeholder="Tentang Ibumu"
            />
          </div>

          <div>
            <label htmlFor="archive-narrative" className="text-sm text-[#fdf3d8]/80">
              Narasi / Biografi
            </label>
            <textarea
              id="archive-narrative"
              value={draft.narrative}
              onChange={(e) => update({ narrative: e.target.value })}
              rows={7}
              className="mt-2 w-full rounded-lg bg-transparent border border-white/15 px-4 py-2.5 text-sm leading-relaxed text-[#f8fafc] focus:outline-none focus:ring-1 focus:ring-[#f6d77a]/40"
              placeholder="Tulis narasi…"
            />
            <p className="text-xs text-[#fdf3d8]/55 mt-1">Pisahkan paragraf dengan baris kosong.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/admin/archive/preview"
              className="rounded-lg border border-[#f6d77a]/40 px-6 py-2.5 text-sm text-center text-[#f6d77a] hover:bg-[#f6d77a]/10 transition-colors"
            >
              Preview Arsip
            </Link>
          </div>

          {(recon.diverged || recon.serverOnly) && serverArchive && (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                recon.diverged
                  ? "border-red-400/40 bg-red-500/10"
                  : "border-white/10 bg-white/5"
              }`}
            >
              <p className={`text-xs ${recon.diverged ? "text-red-100" : "text-[#fdf3d8]/80"}`}>
                {recon.diverged
                  ? "Draf lokal dan versi server untuk arsip ini BERBEDA. Tidak ada yang dipilih otomatis — pilih salah satu secara sadar."
                  : "Versi yang tersimpan di server belum dimuat ke editor ini."}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={loadServerIntoTeditor}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs text-[#fdf3d8]/90 hover:bg-white/5 transition-colors"
                >
                  Muat Versi Server ke Editor
                </button>
                <button
                  type="button"
                  onClick={saveToServer}
                  disabled={autoSave.status === "saving"}
                  className="rounded-lg border border-emerald-300/40 px-4 py-2 text-xs text-emerald-100 hover:bg-emerald-400/10 transition-colors disabled:opacity-45"
                >
                  Kirim Draf Lokal ke Server
                </button>
              </div>
            </div>
          )}

          <p
            role="status"
            data-testid="archive-autosave"
            className={`text-xs ${
              autoSave.status === "error"
                ? "rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-red-100"
                : "text-[#fdf3d8]/55"
            }`}
          >
            {autoSaveLabel(autoSave.status, edited)}
          </p>
        </section>
      </div>

      <AdminArchiveGallery />
    </div>
  );
}
