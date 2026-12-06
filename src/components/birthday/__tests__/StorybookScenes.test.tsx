// @vitest-environment jsdom
import "../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("framer-motion", async () => {
  const { createElement } = await import("react");
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        function MotionElement(props: Record<string, unknown>) {
          const elementProps = { ...props };
          for (const prop of ["initial", "animate", "exit", "variants", "custom", "transition"]) {
            delete elementProps[prop];
          }
          return createElement(tag, elementProps);
        },
    },
  );
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    motion,
    useReducedMotion: () => false,
  };
});

import ExperienceScene from "@/components/birthday/ExperienceScene";
import BookIntro from "@/components/birthday/storybook/BookIntro";
import LetterScene, { DEFAULT_LETTER_DRAFT } from "@/components/birthday/LetterScene";
import type { GalleryItem } from "@/lib/birthday/gallery/client-sync";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const noop = () => {};

const photos: GalleryItem[] = ["satu", "dua", "tiga"].map((name) => ({
  id: `photo-${name}`,
  kind: "image",
  mime: "image/jpeg",
  name: `${name}.jpg`,
  title: `Foto ${name}`,
  description: null,
  takenAt: null,
  createdAt: "",
}));

describe("BookIntro (storybook opening)", () => {
  it("shows the storybook title and starts music on the click itself", () => {
    vi.useFakeTimers();
    const onOpen = vi.fn();
    const onReveal = vi.fn();
    render(<BookIntro age={3} onOpen={onOpen} onReveal={onReveal} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Once Upon a Little Star");
    expect(screen.getByText("27 October 2028")).toBeTruthy();
    expect(screen.getByTestId("story-cover")).toBeTruthy();
    expect(screen.getByTestId("story-ambient")).toBeTruthy();

    const button = screen.getByRole("button", { name: /Buka buku cerita/ });
    expect(button.textContent).toBe("Buka Buku");
    fireEvent.click(button);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("burst-star").length).toBeGreaterThan(0);

    // A second click in the same moment is ignored.
    fireEvent.click(button);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2200);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("LetterScene storybook variant", () => {
  it("opens a book and shows the letter as a story page", () => {
    vi.useFakeTimers();
    render(<LetterScene draft={DEFAULT_LETTER_DRAFT} variant="storybook" />);

    expect(screen.getByTestId("story-letter-book")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Buka surat ulang tahun dari Ayah" });
    expect(button.textContent).toBe("Buka Halaman");
    fireEvent.click(button);
    expect(screen.getAllByTestId("burst-star").length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(document.querySelector('[data-letter-variant="storybook"]')).toBeTruthy();
    expect(screen.getByTestId("story-page-corners")).toBeTruthy();
  });
});

describe("ExperienceScene storybook variant", () => {
  it("uses the storybook sky, frame and wording for age 3", () => {
    render(<ExperienceScene active={0} onNext={noop} onPrev={noop} onRestart={noop} age={3} />);
    expect(screen.getByTestId("story-ambient")).toBeTruthy();
    expect(screen.queryByTestId("garden-ambient")).toBeNull();
    expect(screen.getByTestId("story-frame-scene")).toBeTruthy();
  });

  it("shows a closed album and its wording", () => {
    render(<ExperienceScene active={2} onNext={noop} onPrev={noop} onRestart={noop} age={3} />);
    expect(screen.getByTestId("story-album-book")).toBeTruthy();
    expect(screen.getByText("Album Dongeng")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }).textContent).toBe(
      "Buka Album",
    );
  });

  it("opens the album and turns its pages", () => {
    vi.useFakeTimers();
    render(
      <ExperienceScene
        active={2}
        onNext={noop}
        onPrev={noop}
        onRestart={noop}
        age={3}
        galleryItems={photos}
        mediaSrc={(id) => `/api/media/${id}`}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }));
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId("story-album")).toBeTruthy();
    expect(screen.queryByTestId("garden-flower-board")).toBeNull();
    expect(screen.getAllByTestId("story-page-tab")).toHaveLength(3);
    expect(screen.getByTestId("story-spread").getAttribute("data-gallery-item-id")).toBe("photo-satu");
    expect(screen.getByText("Halaman 1 dari 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Foto berikutnya: Foto satu" }));
    expect(screen.getByTestId("story-spread").getAttribute("data-gallery-item-id")).toBe("photo-dua");

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan: Foto tiga" }));
    expect(screen.getByTestId("story-spread").getAttribute("data-gallery-item-id")).toBe("photo-tiga");

    fireEvent.click(screen.getByRole("button", { name: "Foto atau video sebelumnya" }));
    expect(screen.getByTestId("story-spread").getAttribute("data-gallery-item-id")).toBe("photo-dua");
  });

  it("shows an honest empty album page without memories", () => {
    vi.useFakeTimers();
    render(<ExperienceScene active={2} onNext={noop} onPrev={noop} onRestart={noop} age={3} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }));
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByText("Kisah ini menunggu gambar pertamanya")).toBeTruthy();
    expect(screen.queryByText(/Halaman 1 dari/)).toBeNull();
  });

  it("closes with the storybook label", () => {
    render(<ExperienceScene active={3} onNext={noop} onPrev={noop} onRestart={noop} age={3} />);
    expect(screen.getByText("A Story of Love")).toBeTruthy();
    expect(screen.getByText("Happy Third Birthday, Vanka")).toBeTruthy();
  });
});
