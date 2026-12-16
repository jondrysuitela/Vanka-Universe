// @vitest-environment jsdom
import "../../../../__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/components/admin/ui/ToastProvider", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/components/birthday/BirthdayCountdown", () => ({
  default: ({ onOpenGift, onClose }: { onOpenGift: () => void; onClose: () => void }) => (
    <div role="dialog" aria-label="Menuju ulang tahun Vanka">
      <button type="button" onClick={onOpenGift}>Buka Kado Vanka</button>
      <button type="button" onClick={onClose}>Tutup preview</button>
    </div>
  ),
}));

vi.mock("@/components/birthday/BirthdayExperiencePlayer", () => ({
  default: ({
    draftAge,
    autoStartMusic,
    autoOpenGift,
    overlay,
  }: {
    draftAge: number;
    autoStartMusic: boolean;
    autoOpenGift: boolean;
    overlay?: boolean;
  }) => (
    <div
      data-testid="birthday-experience-player"
      data-draft-age={draftAge}
      data-auto-start-music={String(autoStartMusic)}
      data-auto-open-gift={String(autoOpenGift)}
      data-overlay={String(overlay)}
    />
  ),
}));

import AdminBirthdayPage from "@/app/admin/(protected)/birthday/page";
import { saveLetterForAge } from "@/components/birthday/LetterScene";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("Admin birthday letter: saved letters open read-only", () => {
  it("shows a written letter without fields, and edits only after 'Edit Surat'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [] }) }),
    );
    saveLetterForAge(2, {
      title: "Untuk Vanka, di Usiamu yang Kedua",
      date: "27 Oktober 2027",
      fullText: "**Halo**\n\nIsi surat.",
      sections: [{ id: "s1", heading: "Halo", body: "Isi surat." }],
    });
    render(<AdminBirthdayPage />);

    const letter = await screen.findByRole("article", { name: "Isi surat (hanya baca)" });
    expect(letter.textContent).toContain("Isi surat.");
    expect(screen.queryByLabelText("Isi Surat Lengkap")).toBeNull();
    expect(screen.queryByRole("button", { name: "Hapus Surat" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit Surat" }));
    expect((screen.getByLabelText("Isi Surat Lengkap") as HTMLTextAreaElement).value).toContain("Isi surat.");
    expect(screen.queryByRole("article", { name: "Isi surat (hanya baca)" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Selesai Mengedit" }));
    expect(screen.getByRole("article", { name: "Isi surat (hanya baca)" })).toBeTruthy();
  });

  it("opens a new, empty letter straight in the editor", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [] }) }),
    );
    render(<AdminBirthdayPage />);
    fireEvent.click(screen.getByRole("button", { name: "Tambah Surat" }));
    fireEvent.click(screen.getByRole("button", { name: "Buat / Buka Surat" }));
    expect(screen.getByLabelText("Isi Surat Lengkap")).toBeTruthy();
  });
});

describe("Admin birthday editor preview", () => {
  it("opens the selected draft experience directly, without the countdown", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      }),
    );
    render(<AdminBirthdayPage />);

    fireEvent.click(screen.getByRole("button", { name: "Tambah Surat" }));
    fireEvent.click(screen.getByRole("button", { name: "Buat / Buka Surat" }));
    expect(screen.queryByRole("button", { name: "Preview Countdown + Experience" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Preview Experience" }));

    expect(screen.queryByRole("dialog", { name: "Menuju ulang tahun Vanka" })).toBeNull();
    const player = screen.getByTestId("birthday-experience-player");
    expect(player.getAttribute("data-draft-age")).toBe("1");
    expect(player.getAttribute("data-overlay")).toBe("true");
    // The edition's own opening plays first; music starts on its click.
    expect(player.getAttribute("data-auto-start-music")).not.toBe("true");
    expect(player.getAttribute("data-auto-open-gift")).not.toBe("true");
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
