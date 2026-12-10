// @vitest-environment jsdom
import "../../../../__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// The canvas work needs a real browser; here only the page's use of it matters.
const crop = vi.hoisted(() => ({ fails: false }));
vi.mock("@/lib/media/crop-image", async (original) => ({
  ...(await original<typeof import("@/lib/media/crop-image")>()),
  detectCropPosition: async () => ({ zoom: 1, x: 0.5, y: 0 }),
  createScrapbookCrop: async (file: File, position: { x: number }) => {
    if (crop.fails) throw new Error("no canvas");
    return new File([new Uint8Array(4)], `auto-${position.x}.jpg`, { type: file.type });
  },
}));

import AdminMediaPage from "@/app/admin/(protected)/media/page";
import { ToastProvider } from "@/components/admin/ui/ToastProvider";
import { installFetchMock } from "@/components/archive/__tests__/fetch-fixtures";

// jsdom has no object URLs; the previews only need a string.
URL.createObjectURL = () => "blob:preview";
URL.revokeObjectURL = () => {};

afterEach(() => {
  crop.fails = false;
  cleanup();
  vi.restoreAllMocks();
});

const MEDIA = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "ultah.jpg",
    mime: "image/jpeg",
    kind: "image",
    size: 10,
    createdAt: "2026-10-27T00:00:00.000Z",
    collection: "birthday",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "arsip-ibu.jpg",
    mime: "image/jpeg",
    kind: "image",
    size: 10,
    createdAt: "2026-10-27T00:00:00.000Z",
    collection: "archive",
  },
];

describe("AdminMediaPage", () => {
  it("does not list private archive uploads in the media library", async () => {
    installFetchMock((url) =>
      url === "/api/media" ? { status: 200, body: { data: MEDIA } } : { status: 404 },
    );
    render(
      <ToastProvider>
        <AdminMediaPage />
      </ToastProvider>,
    );
    expect(await screen.findByAltText("ultah.jpg")).toBeTruthy();
    expect(screen.queryByAltText("arsip-ibu.jpg")).toBeNull();
  });

  function openPicker(onUpload: () => { status: number; body?: unknown }) {
    const { calls } = installFetchMock((url, init) => {
      if (url !== "/api/media") return { status: 404 };
      return init?.method === "POST" ? onUpload() : { status: 200, body: { data: [] } };
    });
    render(
      <ToastProvider>
        <AdminMediaPage />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Tambah Media" }));
    return { uploads: () => calls.filter((call) => call.init?.method === "POST") };
  }

  function photo(bytes: number, read: () => Promise<ArrayBuffer>, type = "image/jpeg", name = "hp.jpg") {
    const file = new File([new Uint8Array(bytes)], name, { type });
    Object.defineProperty(file, "arrayBuffer", { value: read });
    return file;
  }

  const pick = (file: File) =>
    fireEvent.change(screen.getByLabelText("Pilih file media"), { target: { files: [file] } });

  it("says the photo cannot be read when the phone does not hand over its bytes", async () => {
    const { uploads } = openPicker(() => ({ status: 201 }));
    pick(photo(8, () => Promise.reject(new DOMException("gone", "NotReadableError"))));

    expect(await screen.findByText(/Foto tidak bisa dibaca dari perangkat ini/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Simpan ke Server" })).toBeNull();
    expect(uploads()).toHaveLength(0);
  });

  it("does not send a file the host would refuse for its size", async () => {
    const { uploads } = openPicker(() => ({ status: 201 }));
    const size = 5 * 1024 * 1024;
    pick(photo(1, async () => new ArrayBuffer(size), "image/gif", "besar.gif"));
    fireEvent.click(await screen.findByRole("button", { name: "Simpan ke Server" }));

    expect(await screen.findByText(/Server menerima maksimal 4\.4 MB per unggahan/)).toBeTruthy();
    expect(uploads()).toHaveLength(0);
  });

  it("reports a dropped connection with the size that was being sent", async () => {
    const { uploads } = openPicker(() => {
      throw new TypeError("Failed to fetch");
    });
    crop.fails = true;
    pick(photo(1, async () => new ArrayBuffer(2048)));
    fireEvent.click(await screen.findByRole("button", { name: "Simpan ke Server" }));

    expect(await screen.findByText(/Koneksi terputus saat mengunggah \(2\.0 KB\)/)).toBeTruthy();
    await waitFor(() => expect(uploads()).toHaveLength(1));
  });

  const sentName = (call: { init?: RequestInit }) =>
    ((call.init?.body as FormData).get("file") as File).name;

  it("crops a picked photo to the frame around its subject and uploads that", async () => {
    const { uploads } = openPicker(() => ({ status: 500 }));
    pick(photo(1, async () => new ArrayBuffer(2048)));

    expect(await screen.findByText(/di-crop ke frame 4:5/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    expect(sentName(uploads()[0])).toBe("auto-0.5.jpg");
  });

  it("uploads the original when the admin chooses it", async () => {
    const { uploads } = openPicker(() => ({ status: 500 }));
    pick(photo(1, async () => new ArrayBuffer(2048)));
    fireEvent.click(await screen.findByRole("button", { name: "Gunakan foto asli" }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    expect(sentName(uploads()[0])).toBe("hp.jpg");
  });
});
