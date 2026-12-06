// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { autoSaveLabel, useAutoSave } from "@/components/admin/ui/useAutoSave";

afterEach(() => {
  vi.useRealTimers();
});

describe("useAutoSave", () => {
  it("saves once after the edits pause, not once per edit", async () => {
    vi.useFakeTimers();
    const save = vi.fn(async () => true);
    const { result } = renderHook(() => useAutoSave(save, 1000));

    act(() => {
      result.current.schedule();
      vi.advanceTimersByTime(500);
      result.current.schedule();
      vi.advanceTimersByTime(500);
      result.current.schedule();
    });
    expect(save).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("saved");
  });

  it("never runs two saves at once and saves again after an edit made during a save", async () => {
    vi.useFakeTimers();
    let finish: (ok: boolean) => void = () => {};
    const save = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useAutoSave(save, 100));

    act(() => result.current.schedule());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("saving");

    // Edited while the first save is still running.
    act(() => result.current.schedule());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish(true);
      await Promise.resolve();
    });
    expect(save).toHaveBeenCalledTimes(2);
    await act(async () => {
      finish(true);
      await Promise.resolve();
    });
    expect(result.current.status).toBe("saved");
  });

  it("reports a failed save and flushes a pending edit at once", async () => {
    vi.useFakeTimers();
    const save = vi.fn(async () => false);
    const { result } = renderHook(() => useAutoSave(save, 5000));

    act(() => result.current.schedule());
    await act(async () => {
      result.current.flush();
      await Promise.resolve();
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("error");
  });

  it("does nothing on flush when no edit is pending", async () => {
    const save = vi.fn(async () => true);
    const { result } = renderHook(() => useAutoSave(save));
    await act(async () => {
      result.current.flush();
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("describes the state in words", () => {
    expect(autoSaveLabel("saving", true)).toBe("Menyimpan otomatis…");
    expect(autoSaveLabel("idle", true)).toBe("Perubahan akan tersimpan otomatis…");
    expect(autoSaveLabel("saved", false)).toBe("Semua perubahan tersimpan otomatis.");
    expect(autoSaveLabel("error", true)).toContain("Gagal");
  });
});
