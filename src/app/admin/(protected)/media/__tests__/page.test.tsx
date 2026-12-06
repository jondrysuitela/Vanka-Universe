// @vitest-environment jsdom
import "../../../../__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import AdminMediaPage from "@/app/admin/(protected)/media/page";
import { ToastProvider } from "@/components/admin/ui/ToastProvider";
import { installFetchMock } from "@/components/archive/__tests__/fetch-fixtures";

afterEach(() => {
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
});
