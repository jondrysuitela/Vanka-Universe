// @vitest-environment jsdom
import "../../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import AdminArchiveGallery from "@/components/admin/archive/AdminArchiveGallery";
import { ToastProvider } from "@/components/admin/ui/ToastProvider";
import { installFetchMock } from "@/components/archive/__tests__/fetch-fixtures";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

const INTRO = "11111111-1111-4111-8111-111111111111";
const VIDEO = "22222222-2222-4222-8222-222222222222";
const PHOTO = "33333333-3333-4333-8333-333333333333";
const BIRTHDAY = "44444444-4444-4444-8444-444444444444";

const MEDIA = [
  { id: INTRO, name: "pembuka.mp4", kind: "video", collection: "archive" },
  { id: VIDEO, name: "liburan.mp4", kind: "video", collection: "archive" },
  { id: PHOTO, name: "pantai.jpg", kind: "image", collection: "archive" },
  { id: BIRTHDAY, name: "ultah.jpg", kind: "image", collection: "birthday" },
];

const SAVED_INTRO_ONLY = { introMediaId: INTRO, photos: [], videos: [] };

type PutBody = { introMediaId: string | null; photos: { mediaId: string }[]; videos: { mediaId: string }[] };

function mockServer(opts: { failPuts?: boolean } = {}) {
  const puts: PutBody[] = [];
  const { calls } = installFetchMock((url, init) => {
    if (url === "/api/media") return { status: 200, body: { data: MEDIA } };
    if (url === "/api/archive/gallery" && init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as PutBody;
      puts.push(body);
      if (opts.failPuts) {
        return { status: 500, body: { error: { code: "INTERNAL_ERROR", message: "x" } } };
      }
      const saved = {
        introMediaId: body.introMediaId,
        photos: body.photos.map((item, position) => ({ ...item, position })),
        videos: body.videos.map((item, position) => ({ ...item, position })),
      };
      return { status: 200, body: { data: saved } };
    }
    if (url === "/api/archive/gallery") return { status: 200, body: { data: SAVED_INTRO_ONLY } };
    return { status: 404 };
  });
  return { puts, calls };
}

function renderGallery() {
  return render(
    <ToastProvider>
      <AdminArchiveGallery />
    </ToastProvider>,
  );
}

describe("AdminArchiveGallery", () => {
  it("puts earlier archive uploads in the gallery and saves them on its own when opened", async () => {
    const { puts, calls } = mockServer();
    renderGallery();

    await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
    // Only archive uploads; the intro stays the intro; birthday media are never pulled in.
    expect(puts[0].introMediaId).toBe(INTRO);
    expect(puts[0].videos.map((item) => item.mediaId)).toEqual([VIDEO]);
    expect(puts[0].photos.map((item) => item.mediaId)).toEqual([PHOTO]);
    // Titled with the name the admin gave each file.
    expect(puts[0].photos.map((item) => (item as { title?: string }).title)).toEqual(["pantai"]);
    expect(puts[0].videos.map((item) => (item as { title?: string }).title)).toEqual(["liburan"]);
    expect(calls.filter((call) => call.init?.method === "PUT")).toHaveLength(1);

    expect(screen.queryByRole("button", { name: "Simpan ke Server" })).toBeNull();
    await waitFor(() =>
      expect(screen.getByTestId("gallery-autosave").textContent).toContain("Semua perubahan tersimpan otomatis"),
    );
    expect(screen.queryByRole("button", { name: "Masukkan lagi ke galeri" })).toBeNull();
  });

  it("does not push back a file the admin took out before, but offers it again", async () => {
    window.localStorage.setItem("vanka.archive.gallery.seen-media", JSON.stringify([PHOTO]));
    const { puts } = mockServer();
    renderGallery();

    await waitFor(() => expect(puts).toHaveLength(1), { timeout: 3000 });
    expect(puts[0].videos.map((item) => item.mediaId)).toEqual([VIDEO]);
    expect(puts[0].photos).toEqual([]);

    fireEvent.click(await screen.findByRole("button", { name: "Masukkan lagi ke galeri" }));
    await waitFor(() => expect(puts).toHaveLength(2), { timeout: 3000 });
    expect(puts[1].photos.map((item) => item.mediaId)).toEqual([PHOTO]);
  });

  it("adds the files again on the next visit when the first save failed", async () => {
    const first = mockServer({ failPuts: true });
    renderGallery();
    await waitFor(() => expect(first.puts).toHaveLength(1), { timeout: 3000 });
    await waitFor(() =>
      expect(screen.getByTestId("gallery-autosave").textContent).toContain("Gagal"),
    );
    cleanup();
    vi.restoreAllMocks();

    const second = mockServer();
    renderGallery();
    await waitFor(() => expect(second.puts).toHaveLength(1), { timeout: 3000 });
    expect(second.puts[0].photos.map((item) => item.mediaId)).toEqual([PHOTO]);
    expect(second.puts[0].videos.map((item) => item.mediaId)).toEqual([VIDEO]);
  });

  it("offers only private archive uploads in the pickers, never birthday media", async () => {
    mockServer();
    renderGallery();
    expect((await screen.findAllByAltText("pantai.jpg")).length).toBeGreaterThan(0);
    expect(screen.queryByAltText("ultah.jpg")).toBeNull();
  });
});
