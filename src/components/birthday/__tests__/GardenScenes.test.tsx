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
import SeedIntro from "@/components/birthday/garden/SeedIntro";
import LetterScene, { DEFAULT_LETTER_DRAFT } from "@/components/birthday/LetterScene";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const noop = () => {};

describe("SeedIntro (garden opening)", () => {
  it("shows the garden title and starts music on the touch itself", () => {
    vi.useFakeTimers();
    const onOpen = vi.fn();
    const onReveal = vi.fn();
    render(<SeedIntro age={2} onOpen={onOpen} onReveal={onReveal} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Little Garden of Wonders");
    expect(screen.getByText("27 October 2027")).toBeTruthy();
    expect(screen.getByTestId("garden-seed")).toBeTruthy();
    expect(screen.getByTestId("garden-ambient")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Sentuh benih/ }));
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();

    // A second click in the same moment is ignored.
    fireEvent.click(screen.getByRole("button", { name: /Sentuh benih/ }));
    expect(onReveal).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(2300);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("LetterScene garden variant", () => {
  it("opens a leaf instead of an envelope and shows a leaf-shaped letter", () => {
    vi.useFakeTimers();
    render(<LetterScene draft={DEFAULT_LETTER_DRAFT} variant="garden" />);

    expect(screen.getByTestId("garden-leaf")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buka surat ulang tahun dari Ayah" }));
    expect(screen.getAllByTestId("burst-petal").length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(document.querySelector('[data-letter-variant="garden"]')).toBeTruthy();
  });

  it("keeps the envelope for the cosmic variant", () => {
    render(<LetterScene draft={DEFAULT_LETTER_DRAFT} />);
    expect(screen.queryByTestId("garden-leaf")).toBeNull();
    expect(screen.getByRole("button", { name: "Buka surat ulang tahun dari Ayah" }).textContent).toBe(
      "Buka Surat",
    );
  });
});

describe("ExperienceScene garden variant", () => {
  it("uses the garden ambient, bud and wording for age 2", () => {
    render(
      <ExperienceScene active={2} onNext={noop} onPrev={noop} onRestart={noop} age={2} />,
    );
    expect(screen.getByTestId("garden-ambient")).toBeTruthy();
    expect(screen.queryByTestId("birthday-ambient-celebration")).toBeNull();
    expect(screen.getByTestId("garden-bud")).toBeTruthy();
    expect(screen.getByText("Taman Kenangan")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka kotak kenangan dan lihat galeri" }).textContent).toBe(
      "Mekarkan Bunga",
    );
  });

  it("keeps the cosmic scenes for age 1", () => {
    render(<ExperienceScene active={2} onNext={noop} onPrev={noop} onRestart={noop} age={1} />);
    expect(screen.queryByTestId("garden-ambient")).toBeNull();
    expect(screen.queryByTestId("garden-bud")).toBeNull();
    expect(screen.getByText("Kotak Kenangan")).toBeTruthy();
  });

  it("closes with the garden label", () => {
    render(<ExperienceScene active={3} onNext={noop} onPrev={noop} onRestart={noop} age={2} />);
    expect(screen.getByText("A Garden of Love")).toBeTruthy();
    expect(screen.getByText("Happy Second Birthday, Vanka")).toBeTruthy();
  });
});
