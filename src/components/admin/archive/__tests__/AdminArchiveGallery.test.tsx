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

describe("AdminArchiveGallery", () => {
  it("adds every unused archive upload and saves it to the server in one click", async () => {
    let putBody: { introMediaId: string | null; photos: { mediaId: string }[]; videos: { mediaId: string }[] } | null =
      null;
    const { calls } = installFetchMock((url, init) => {
      if (url === "/api/media") return { status: 200, body: { data: MEDIA } };
      if (url === "/api/archive/gallery" && init?.method === "PUT") {
        putBody = JSON.parse(String(init.body));
        const saved = {
          introMediaId: putBody!.introMediaId,
          photos: putBody!.photos.map((item, position) => ({ ...item, position })),
          videos: putBody!.videos.map((item, position) => ({ ...item, position })),
        };
        return { status: 200, body: { data: saved } };
      }
      if (url === "/api/archive/gallery") return { status: 200, body: { data: SAVED_INTRO_ONLY } };
      return { status: 404 };
    });

    render(
      <ToastProvider>
        <AdminArchiveGallery />
      </ToastProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Masukkan semua ke galeri" }));

    await waitFor(() => expect(putBody).not.toBeNull());
    // Only archive uploads; the intro stays the intro; birthday media are never pulled in.
    expect(putBody!.introMediaId).toBe(INTRO);
    expect(putBody!.videos.map((item) => item.mediaId)).toEqual([VIDEO]);
    expect(putBody!.photos.map((item) => item.mediaId)).toEqual([PHOTO]);
    expect(calls.filter((call) => call.init?.method === "PUT")).toHaveLength(1);

    // Saved: nothing is left as an unsaved change and the banner is gone.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Masukkan semua ke galeri" })).toBeNull(),
    );
  });
});
