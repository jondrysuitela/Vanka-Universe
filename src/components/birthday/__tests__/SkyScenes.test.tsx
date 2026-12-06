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
import CloudIntro from "@/components/birthday/sky/CloudIntro";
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

describe("CloudIntro (sky opening)", () => {
  it("shows the sky title and starts music on the jump itself", () => {
    vi.useFakeTimers();
    const onOpen = vi.fn();
    const onReveal = vi.fn();
    render(<CloudIntro age={4} onOpen={onOpen} onReveal={onReveal} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("The Sky Is My Playground");
    expect(screen.getByText("27 October 2029")).toBeTruthy();
    expect(screen.getByTestId("sky-first-cloud")).toBeTruthy();
    expect(screen.getByTestId("sky-ambient")).toBeTruthy();

    const button = screen.getByRole("button", { name: /Lompat ke awan/ });
    expect(button.textContent).toBe("Lompat ke Awan");
    fireEvent.click(button);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("burst-puff").length).toBeGreaterThan(0);

    // A second click in the same moment is ignored.
    fireEvent.click(button);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("LetterScene sky variant", () => {
  it("catches a paper plane and shows the letter on a cloud", () => {
    vi.useFakeTimers();
    render(<LetterScene draft={DEFAULT_LETTER_DRAFT} variant="sky" />);

    expect(screen.getByTestId("sky-paper-plane")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Buka surat ulang tahun dari Ayah" });
    expect(button.textContent).toBe("Tangkap Surat");
    fireEvent.click(button);
    expect(screen.getAllByTestId("burst-puff").length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(document.querySelector('[data-letter-variant="sky"]')).toBeTruthy();
    expect(screen.getByTestId("sky-letter-cloud")).toBeTruthy();
  });
});

describe("ExperienceScene sky variant", () => {
  it("uses the sky, cloud frame and wording for age 4", () => {
    render(<ExperienceScene active={0} onNext={noop} onPrev={noop} onRestart={noop} age={4} />);
    expect(screen.getByTestId("sky-ambient")).toBeTruthy();
    expect(screen.queryByTestId("story-ambient")).toBeNull();
    expect(screen.getByTestId("sky-frame-scene")).toBeTruthy();
  });

  it("shows a closed cloud of memories and its wording", () => {
    render(<ExperienceScene active={2} onNext={noop} onPrev={noop} onRestart={noop} age={4} />);
    expect(screen.getByTestId("sky-cloud-chest")).toBeTruthy();
    expect(screen.getByText("Awan Kenangan")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }).textContent).toBe(
      "Tiup Awan",
    );
  });

  it("parts the cloud into a row of photo clouds and moves between them", () => {
    vi.useFakeTimers();
    render(
      <ExperienceScene
        active={2}
        onNext={noop}
        onPrev={noop}
        onRestart={noop}
        age={4}
        galleryItems={photos}
        mediaSrc={(id) => `/api/media/${id}`}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }));
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId("sky-cloud-row")).toBeTruthy();
    expect(screen.queryByTestId("story-album")).toBeNull();
    expect(screen.getAllByTestId("sky-thumb-cloud")).toHaveLength(3);
    expect(screen.getByTestId("sky-photo-cloud").getAttribute("data-gallery-item-id")).toBe("photo-satu");
    expect(screen.getByText("1 / 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Foto berikutnya: Foto satu" }));
    expect(screen.getByTestId("sky-photo-cloud").getAttribute("data-gallery-item-id")).toBe("photo-dua");

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan: Foto tiga" }));
    expect(screen.getByTestId("sky-photo-cloud").getAttribute("data-gallery-item-id")).toBe("photo-tiga");

    fireEvent.click(screen.getByRole("button", { name: "Foto atau video berikutnya" }));
    expect(screen.getByTestId("sky-photo-cloud").getAttribute("data-gallery-item-id")).toBe("photo-satu");
  });

  it("closes with the sky label", () => {
    render(<ExperienceScene active={3} onNext={noop} onPrev={noop} onRestart={noop} age={4} />);
    expect(screen.getByText("A Sky Full of Love")).toBeTruthy();
    expect(screen.getByText("Happy Fourth Birthday, Vanka")).toBeTruthy();
  });
});
