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

const video = vi.hoisted(() => ({ calls: [] as Array<{ name: string; target: number }> }));
vi.mock("@/lib/media/compress-video", async (original) => ({
  ...(await original<typeof import("@/lib/media/compress-video")>()),
  compressVideoToFit: async (file: File, target: number, onProgress?: (n: number) => void) => {
    video.calls.push({ name: file.name, target });
    onProgress?.(0.5);
    return new File([new Uint8Array(8)], "kecil.mp4", { type: "video/mp4" });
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

  const pick = (...files: File[]) =>
    fireEvent.change(screen.getByLabelText("Pilih file media"), { target: { files } });

  it("says the photo cannot be read when the phone does not hand over its bytes", async () => {
    const { uploads } = openPicker(() => ({ status: 201 }));
    pick(photo(8, () => Promise.reject(new DOMException("gone", "NotReadableError"))));

    expect(await screen.findByText(/Foto tidak bisa dibaca dari perangkat ini/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /File ke Server/ })).toBeNull();
    expect(uploads()).toHaveLength(0);
  });

  it("does not send a file the host would refuse for its size", async () => {
    const { uploads } = openPicker(() => ({ status: 201 }));
    const size = 5 * 1024 * 1024;
    pick(photo(1, async () => new ArrayBuffer(size), "image/gif", "besar.gif"));
    fireEvent.click(await screen.findByRole("button", { name: "Unggah 1 File ke Server" }));

    expect(await screen.findByText(/Server menerima maksimal 4\.4 MB per unggahan/)).toBeTruthy();
    expect(uploads()).toHaveLength(0);
  });

  it("reports a dropped connection with the size that was being sent", async () => {
    const { uploads } = openPicker(() => {
      throw new TypeError("Failed to fetch");
    });
    crop.fails = true;
    pick(photo(1, async () => new ArrayBuffer(2048)));
    fireEvent.click(await screen.findByRole("button", { name: "Unggah 1 File ke Server" }));

    expect(await screen.findByText(/Koneksi terputus saat mengunggah \(2\.0 KB\)/)).toBeTruthy();
    await waitFor(() => expect(uploads()).toHaveLength(1));
  });

  const sentName = (call: { init?: RequestInit }) =>
    ((call.init?.body as FormData).get("file") as File).name;

  it("crops a picked photo to the frame around its subject and uploads that", async () => {
    const { uploads } = openPicker(() => ({ status: 500 }));
    pick(photo(1, async () => new ArrayBuffer(2048)));

    expect(await screen.findByText(/hp\.jpg · .* · di-crop ke frame 4:5/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unggah 1 File ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    expect(sentName(uploads()[0])).toBe("auto-0.5.jpg");
  });

  it("uploads the original when the admin chooses it", async () => {
    const { uploads } = openPicker(() => ({ status: 500 }));
    pick(photo(1, async () => new ArrayBuffer(2048)));
    fireEvent.click(await screen.findByRole("button", { name: "Gunakan foto asli" }));
    fireEvent.click(screen.getByRole("button", { name: "Unggah 1 File ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    expect(sentName(uploads()[0])).toBe("hp.jpg");
  });

  it("uploads several files in one go, each titled with its own file name", async () => {
    const { uploads } = openPicker(() => ({ status: 500 }));
    pick(
      photo(1, async () => new ArrayBuffer(10), "image/jpeg", "Pantai Kuta.jpg"),
      photo(1, async () => new ArrayBuffer(10), "image/png", "Ulang tahun ke-1.png"),
    );

    const first = (await screen.findByLabelText("Judul Pantai Kuta.jpg")) as HTMLInputElement;
    expect(first.value).toBe("Pantai Kuta");
    const second = screen.getByLabelText("Judul Ulang tahun ke-1.png") as HTMLInputElement;
    expect(second.value).toBe("Ulang tahun ke-1");
    fireEvent.change(second, { target: { value: "Ulang tahun pertama" } });

    fireEvent.click(screen.getByRole("button", { name: "Unggah 2 File ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(2));
    const titles = uploads().map((call) => (call.init?.body as FormData).get("title"));
    expect(titles).toEqual(["Pantai Kuta", "Ulang tahun pertama"]);
  });

  it("keeps failed files in the list and removes the uploaded ones", async () => {
    let n = 0;
    const { uploads } = openPicker(() => {
      n += 1;
      return n === 1
        ? {
            status: 201,
            body: {
              data: {
                id: "33333333-3333-4333-8333-333333333333",
                name: "a.jpg",
                mime: "image/jpeg",
                kind: "image",
                size: 4,
                createdAt: "2026-12-01T00:00:00.000Z",
                collection: "birthday",
                title: "A",
              },
            },
          }
        : { status: 422, body: { error: { message: "Isi file tidak cocok." } } };
    });
    pick(
      photo(1, async () => new ArrayBuffer(10), "image/jpeg", "A.jpg"),
      photo(1, async () => new ArrayBuffer(10), "image/jpeg", "B.jpg"),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Unggah 2 File ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(2));

    expect(await screen.findByText(/Gagal mengunggah 1 file:\s*B\.jpg: Isi file tidak cocok\./)).toBeTruthy();
    expect(screen.queryByLabelText("Judul A.jpg")).toBeNull();
    expect(screen.getByLabelText("Judul B.jpg")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unggah 1 File ke Server" })).toBeTruthy();
  });

  it("skips a file it cannot use and still adds the others", async () => {
    openPicker(() => ({ status: 500 }));
    pick(
      photo(1, async () => new ArrayBuffer(10), "image/jpeg", "Bagus.jpg"),
      new File(["x"], "dokumen.pdf", { type: "application/pdf" }),
    );
    expect(await screen.findByLabelText("Judul Bagus.jpg")).toBeTruthy();
    expect(screen.getByText(/File dilewati:\s*dokumen\.pdf: Tipe file tidak didukung/)).toBeTruthy();
  });

  it("compresses a video to the upload limit before sending it", async () => {
    video.calls.length = 0;
    const { uploads } = openPicker(() => ({ status: 500 }));
    const big = new File([new Uint8Array(1)], "Liburan.mp4", { type: "video/mp4" });
    Object.defineProperty(big, "size", { value: 30 * 1024 * 1024 });
    pick(big);

    expect((await screen.findByLabelText("Judul Liburan.mp4") as HTMLInputElement).value).toBe("Liburan");
    fireEvent.click(screen.getByRole("button", { name: "Unggah 1 File ke Server" }));
    await waitFor(() => expect(uploads()).toHaveLength(1));
    expect(video.calls).toEqual([{ name: "Liburan.mp4", target: Math.floor(4.4 * 1024 * 1024) }]);
    expect(sentName(uploads()[0])).toBe("kecil.mp4");
  });
});
