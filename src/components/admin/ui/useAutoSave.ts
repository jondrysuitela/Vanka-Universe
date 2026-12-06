"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Saves on its own after the admin stops editing, instead of a "Simpan ke
 * Server" button.
 *
 * - `schedule()` after every edit: the save runs once the edits pause for
 *   `delayMs` (typing a letter does not send a request per key).
 * - Never two saves at once: an edit made while a save is running schedules
 *   one more save after it, with the newest content.
 * - `flush()` saves a pending edit right away (before switching to another
 *   item); a pending edit is also flushed when the page is left or the editor
 *   unmounts.
 * - `save` is read at the moment the save runs, so it always sees the latest
 *   content. It returns whether the server confirmed the save.
 *
 * `schedule` and `flush` never set state synchronously, so they may be called
 * from an effect.
 */
export function useAutoSave(
  save: () => Promise<boolean>,
  delayMs = 1200,
): { status: AutoSaveStatus; schedule: () => void; flush: () => void } {
  const [status, setStatus] = useState<AutoSaveStatus>("idle");
  const saveRef = useRef(save);
  const timer = useRef<number | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const pending = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const run = useCallback(async () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    // Repeat while edits arrived during a save, so the newest content is saved last.
    do {
      again.current = false;
      pending.current = false;
      setStatus("saving");
      let ok = false;
      try {
        ok = await saveRef.current();
      } catch {
        ok = false;
      }
      setStatus(ok ? "saved" : "error");
    } while (again.current);
    running.current = false;
  }, []);

  const schedule = useCallback(() => {
    pending.current = true;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void run();
    }, delayMs);
  }, [delayMs, run]);

  const flush = useCallback(() => {
    if (pending.current) void run();
  }, [run]);

  // Leaving the page or the editor: do not drop an edit still waiting.
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flush();
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [flush]);

  return { status, schedule, flush };
}

/** Short status line for an auto-saving editor. */
export function autoSaveLabel(status: AutoSaveStatus, dirty: boolean): string {
  if (status === "saving") return "Menyimpan otomatis…";
  if (status === "error") return "Gagal menyimpan otomatis. Perubahan masih di layar ini.";
  if (dirty) return "Perubahan akan tersimpan otomatis…";
  return "Semua perubahan tersimpan otomatis.";
}
