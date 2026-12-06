// @vitest-environment jsdom
import "../../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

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
  return { motion, useReducedMotion: () => false };
});

vi.mock("@/lib/birthday/cycle", () => ({
  cycleForDate: () => ({
    age: 1,
    year: 2026,
    start: new Date("2025-10-27T15:00:00.000Z"),
    revealAt: new Date("2026-10-26T15:00:00.000Z"),
    uploadEnd: new Date("2026-10-27T15:00:00.000Z"),
  }),
  latestRevealedCycle: () => null,
}));

vi.mock("@/components/birthday/BirthdayExperiencePlayer", () => ({
  default: ({
    autoStartMusic,
    autoOpenGift,
    overlay,
    onClose,
  }: {
    autoStartMusic: boolean;
    autoOpenGift: boolean;
    overlay: boolean;
    onClose: () => void;
  }) => (
    <div
      data-testid="birthday-experience-player"
      data-auto-start-music={String(autoStartMusic)}
      data-auto-open-gift={String(autoOpenGift)}
      data-overlay={String(overlay)}
    >
      <button type="button" onClick={onClose}>
        Close experience
      </button>
    </div>
  ),
}));

import AdminDashboard from "@/components/admin/dashboard/AdminDashboard";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AdminDashboard birthday preview", () => {
  it("opens the experience preview directly, without the countdown", () => {
    render(<AdminDashboard />);

    expect(screen.queryByRole("button", { name: "Preview Countdown + Experience" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Preview Experience" })[0]);

    expect(screen.queryByRole("dialog", { name: "Menuju ulang tahun Vanka" })).toBeNull();
    const player = screen.getByTestId("birthday-experience-player");
    expect(player.getAttribute("data-overlay")).toBe("true");
    expect(player.getAttribute("data-auto-start-music")).not.toBe("true");
    expect(player.getAttribute("data-auto-open-gift")).not.toBe("true");
  });
});
