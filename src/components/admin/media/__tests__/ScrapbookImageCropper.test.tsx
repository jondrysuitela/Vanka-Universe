// @vitest-environment jsdom
import "../../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import ScrapbookImageCropper from "@/components/admin/media/ScrapbookImageCropper";

// jsdom has no object URLs; the preview only needs a string.
URL.createObjectURL = () => "blob:preview";
URL.revokeObjectURL = () => {};

afterEach(cleanup);

describe("ScrapbookImageCropper", () => {
  it("survives fast slider moves (they used to crash the whole page)", async () => {
    // Reading `event.currentTarget` inside a state updater found `null` once a
    // second move was queued: "This page couldn't load".
    const file = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    render(<ScrapbookImageCropper file={file} onCancel={vi.fn()} onApply={vi.fn()} />);
    await act(async () => {});

    const slide = (name: string, values: string[]) =>
      act(() => {
        for (const value of values) {
          fireEvent.change(screen.getByLabelText(name), { target: { value } });
        }
      });
    slide("Zoom foto", ["1.5", "2", "2.5"]);
    slide("Posisi horizontal crop", ["10", "30"]);
    slide("Posisi vertikal crop", ["-10", "-40"]);

    const value = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value;
    expect(value("Zoom foto")).toBe("2.5");
    expect(value("Posisi horizontal crop")).toBe("30");
    expect(value("Posisi vertikal crop")).toBe("-40");
  });
});
