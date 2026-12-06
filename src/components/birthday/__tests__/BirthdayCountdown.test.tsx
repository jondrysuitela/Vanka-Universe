// @vitest-environment jsdom
import "../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { BIRTHDAY_CELEBRATION_MS } from "@/lib/birthday/countdown";

vi.mock("framer-motion", async () => {
  const { createElement } = await import("react");
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        function MotionElement(props: Record<string, unknown>) {
          const elementProps = { ...props };
          delete elementProps.initial;
          delete elementProps.animate;
          delete elementProps.transition;
          return createElement(tag, elementProps);
        },
    },
  );
  return { motion, useReducedMotion: () => false };
});

import BirthdayCountdown from "@/components/birthday/BirthdayCountdown";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("BirthdayCountdown", () => {
  it("puts out the candles at midnight and then offers the gift", async () => {
    vi.useFakeTimers();
    const revealAt = Date.parse("2026-10-26T15:00:00.000Z");
    const onOpenGift = vi.fn();
    const { rerender, container } = render(
      <BirthdayCountdown revealAt={revealAt} now={revealAt - 1000} onOpenGift={onOpenGift} />,
    );

    expect(screen.getByText("00:01")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Buka Kado Vanka" })).toBeNull();

    rerender(<BirthdayCountdown revealAt={revealAt} now={revealAt} onOpenGift={onOpenGift} />);
    expect(screen.getByRole("heading", { name: "Jam dua belas tepat!" })).toBeTruthy();
    expect(screen.getByText("A new orbit begins")).toBeTruthy();
    expect(screen.getByText(/Selamat Ulang Tahun/)).toBeTruthy();
    expect(screen.getByText("27 Oktober · 00.00 WIT")).toBeTruthy();
    expect(container.querySelectorAll('path[fill="#ffd36e"]')).toHaveLength(0);
    expect(screen.queryByTestId("birthday-ambient-celebration")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(BIRTHDAY_CELEBRATION_MS);
    });
    expect(screen.getByTestId("birthday-ambient-celebration").getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Buka Kado Vanka" }));
    expect(onOpenGift).toHaveBeenCalledOnce();
  });

  it("shows a flower cake with two candles for the garden birthday", () => {
    const revealAt = Date.parse("2027-10-26T15:00:00.000Z");
    const { container, rerender } = render(
      <BirthdayCountdown revealAt={revealAt} now={revealAt - 5000} onOpenGift={() => {}} age={2} />,
    );
    expect(screen.getByText("Little Garden of Wonders")).toBeTruthy();
    expect(screen.getByTestId("garden-cake-flowers")).toBeTruthy();
    expect(container.querySelectorAll('path[fill="#ffd36e"]')).toHaveLength(2);

    rerender(<BirthdayCountdown revealAt={revealAt} now={revealAt} onOpenGift={() => {}} age={2} />);
    expect(screen.getByText("A new bloom begins")).toBeTruthy();
  });

  it("keeps three candles and no flowers for the first birthday", () => {
    const revealAt = Date.parse("2026-10-26T15:00:00.000Z");
    const { container } = render(
      <BirthdayCountdown revealAt={revealAt} now={revealAt - 5000} onOpenGift={() => {}} />,
    );
    expect(screen.queryByTestId("garden-cake-flowers")).toBeNull();
    expect(container.querySelectorAll('path[fill="#ffd36e"]')).toHaveLength(3);
  });

  it("shows a starry storybook cake with three candles for the third birthday", () => {
    const revealAt = Date.parse("2028-10-26T15:00:00.000Z");
    const { container, rerender } = render(
      <BirthdayCountdown revealAt={revealAt} now={revealAt - 5000} onOpenGift={() => {}} age={3} />,
    );
    expect(screen.getByText("Once Upon a Little Star")).toBeTruthy();
    expect(screen.getByTestId("story-cake-stars")).toBeTruthy();
    expect(screen.queryByTestId("garden-cake-flowers")).toBeNull();
    expect(container.querySelectorAll('path[fill="#ffd36e"]')).toHaveLength(3);

    rerender(<BirthdayCountdown revealAt={revealAt} now={revealAt} onOpenGift={() => {}} age={3} />);
    expect(screen.getByText("A new chapter begins")).toBeTruthy();
  });

  it("shows a sky cake with little clouds and four candles for the fourth birthday", () => {
    const revealAt = Date.parse("2029-10-26T15:00:00.000Z");
    const { container, rerender } = render(
      <BirthdayCountdown revealAt={revealAt} now={revealAt - 5000} onOpenGift={() => {}} age={4} />,
    );
    expect(screen.getByText("The Sky Is My Playground")).toBeTruthy();
    expect(screen.getByTestId("sky-cake-clouds")).toBeTruthy();
    expect(container.querySelectorAll('path[fill="#ffd36e"]')).toHaveLength(4);

    rerender(<BirthdayCountdown revealAt={revealAt} now={revealAt} onOpenGift={() => {}} age={4} />);
    expect(screen.getByText("A new adventure takes off")).toBeTruthy();
  });
});
