// @vitest-environment jsdom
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
          for (const prop of [
            "initial",
            "animate",
            "exit",
            "transition",
            "custom",
            "drag",
            "dragConstraints",
            "dragElastic",
            "onDragEnd",
            "onDragStart",
            "variants",
          ]) {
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

import ArchivePhotoSlideshow, { SLIDE_SECONDS } from "@/components/archive/ArchivePhotoSlideshow";
import ArchiveVideoPlayer from "@/components/archive/ArchiveVideoPlayer";
import { captionSize } from "@/components/archive/ArchivePaperSheet";
import { experienceMediaUrl, type VisitorExperiencePhoto } from "@/lib/archive/visitor";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const item = (mediaId: string, title: string, position: number): VisitorExperiencePhoto => ({
  mediaId,
  title,
  description: "",
  memoryDate: null,
  position,
});

const PHOTOS = [
  item("11111111-1111-4111-8111-111111111111", "Pantai", 0),
  item("22222222-2222-4222-8222-222222222222", "Taman", 1),
  item("33333333-3333-4333-8333-333333333333", "Rumah", 2),
];

const VIDEOS = [
  item("44444444-4444-4444-8444-444444444444", "Perayaan", 0),
  item("55555555-5555-4555-8555-555555555555", "Liburan", 1),
];

const slideId = () => screen.getAllByTestId("archive-slide")[0].getAttribute("data-media-id");

describe("ArchivePhotoSlideshow", () => {
  it("moves with the arrows, the keyboard and the thumbnails", () => {
    render(<ArchivePhotoSlideshow photos={PHOTOS} />);
    expect(slideId()).toBe(PHOTOS[0].mediaId);
    expect(screen.getByText("1 / 3")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pantai" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Foto berikutnya" }));
    expect(slideId()).toBe(PHOTOS[1].mediaId);

    fireEvent.click(screen.getByRole("button", { name: "Foto sebelumnya" }));
    fireEvent.click(screen.getByRole("button", { name: "Foto sebelumnya" }));
    expect(slideId()).toBe(PHOTOS[2].mediaId);

    const region = screen.getByRole("region", { name: "Slide foto kenangan" });
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(slideId()).toBe(PHOTOS[0].mediaId);

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan foto 2: Taman" }));
    expect(slideId()).toBe(PHOTOS[1].mediaId);
    expect(
      screen.getByRole("button", { name: "Tampilkan foto 2: Taman" }).getAttribute("aria-current"),
    ).toBe("true");
  });

  it("moves on a tap on the right half of the photo and back on the left half", () => {
    render(<ArchivePhotoSlideshow photos={PHOTOS} />);
    const stage = screen.getAllByTestId("archive-stage")[0];
    stage.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300 }) as DOMRect;

    fireEvent.click(stage, { clientX: 300 });
    expect(slideId()).toBe(PHOTOS[1].mediaId);

    fireEvent.click(stage, { clientX: 100 });
    expect(slideId()).toBe(PHOTOS[0].mediaId);
  });

  it("moves on a horizontal swipe", () => {
    render(<ArchivePhotoSlideshow photos={PHOTOS} />);
    const stage = screen.getAllByTestId("archive-stage")[0];

    fireEvent.pointerDown(stage, { clientX: 300 });
    fireEvent.pointerUp(stage, { clientX: 150 });
    fireEvent.click(stage, { clientX: 150 }); // the click ending the swipe is not a tap
    expect(slideId()).toBe(PHOTOS[1].mediaId);

    fireEvent.pointerDown(stage, { clientX: 100 });
    fireEvent.pointerUp(stage, { clientX: 260 });
    expect(slideId()).toBe(PHOTOS[0].mediaId);
  });

  it("lays the photos out as prints, loading only those near the one in view", () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      item(`${i}`.repeat(8) + "-1111-4111-8111-111111111111", `Foto ${i}`, i),
    );
    const { container } = render(<ArchivePhotoSlideshow photos={many} />);
    expect(container.querySelectorAll(".archive-print")).toHaveLength(9);
    // In view, two after, two before (wrapping round): 5 prints with an image.
    expect(container.querySelectorAll(".archive-print img")).toHaveLength(5);
    const active = screen.getAllByTestId("archive-slide")[0];
    expect(active.querySelector("img")?.getAttribute("alt")).toBe("Foto 0");
    expect(active.textContent).toContain("Foto 0");
  });

  it("writes long titles smaller so they stay inside the print", () => {
    const long = "Liburan keluarga besar di rumah nenek waktu lebaran tahun itu";
    render(<ArchivePhotoSlideshow photos={[item(PHOTOS[0].mediaId, long, 0)]} />);
    const caption = screen.getAllByTestId("archive-slide")[0].querySelector(
      ".archive-print-caption",
    ) as HTMLElement;
    expect(caption.textContent).toBe(long);
    expect(caption.style.fontSize).toBe(`${captionSize(long)}px`);
    expect(captionSize("Pantai")).toBe(30);
    expect(captionSize(long)).toBeLessThan(captionSize("Pantai"));
  });

  it("plays and pauses the slideshow", () => {
    vi.useFakeTimers();
    render(<ArchivePhotoSlideshow photos={PHOTOS} />);

    fireEvent.click(screen.getByRole("button", { name: "▶ Putar slide" }));
    act(() => {
      vi.advanceTimersByTime(SLIDE_SECONDS * 1000);
    });
    expect(slideId()).toBe(PHOTOS[1].mediaId);

    fireEvent.click(screen.getByRole("button", { name: "❚❚ Jeda" }));
    act(() => {
      vi.advanceTimersByTime(SLIDE_SECONDS * 3000);
    });
    expect(slideId()).toBe(PHOTOS[1].mediaId);
  });

  it("opens and closes the full-screen view", () => {
    render(<ArchivePhotoSlideshow photos={PHOTOS} />);
    fireEvent.click(screen.getByRole("button", { name: "⛶ Layar penuh" }));
    expect(screen.getByRole("dialog", { name: "Foto layar penuh" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Foto layar penuh" })).toBeNull();
  });

  it("shows a single photo without navigation", () => {
    render(<ArchivePhotoSlideshow photos={[PHOTOS[0]]} />);
    expect(screen.queryByRole("button", { name: "Foto berikutnya" })).toBeNull();
    expect(screen.queryByRole("button", { name: "▶ Putar slide" })).toBeNull();
    expect(screen.getByText("1 / 1")).toBeTruthy();
  });
});

describe("ArchiveVideoPlayer", () => {
  it("plays the selected video and lists every video", () => {
    const { container } = render(<ArchiveVideoPlayer videos={VIDEOS} />);
    const player = screen.getByLabelText("Perayaan") as HTMLVideoElement;
    expect(player.getAttribute("src")).toBe(experienceMediaUrl(VIDEOS[0].mediaId));
    expect(player.hasAttribute("controls")).toBe(true);
    expect(screen.getByText("Video 1 dari 2")).toBeTruthy();
    // One stage plus one preview frame per video.
    expect(container.querySelectorAll("video")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Putar: Liburan" }));
    expect((screen.getByLabelText("Liburan") as HTMLVideoElement).getAttribute("src")).toBe(
      experienceMediaUrl(VIDEOS[1].mediaId),
    );
    expect(screen.getByText("Video 2 dari 2")).toBeTruthy();
  });

  it("moves on to the next video when one ends", () => {
    render(<ArchiveVideoPlayer videos={VIDEOS} />);
    fireEvent.ended(screen.getByLabelText("Perayaan"));
    expect(screen.getByText("Video 2 dari 2")).toBeTruthy();
  });

  it("shows a single video without a playlist", () => {
    const { container } = render(<ArchiveVideoPlayer videos={[VIDEOS[0]]} />);
    expect(container.querySelectorAll("video")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Video berikutnya" })).toBeNull();
  });
});
