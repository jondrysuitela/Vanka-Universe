import { describe, expect, it } from "vitest";

import { focusFromBoxes } from "@/lib/birthday/face-focus";

describe("focusFromBoxes", () => {
  it("returns null when there is no face", () => {
    expect(focusFromBoxes([], 1000, 1500)).toBeNull();
  });

  it("aims at a face near the top of an upright photo", () => {
    // A face in the upper part of a 1000×1500 portrait.
    const focus = focusFromBoxes([{ x: 400, y: 200, width: 200, height: 200 }], 1000, 1500);
    expect(focus?.x).toBeCloseTo(50);
    expect(focus?.y).toBeCloseTo(((200 + 80) / 1500) * 100);
  });

  it("weights the bigger face more when there are several", () => {
    const focus = focusFromBoxes(
      [
        { x: 0, y: 0, width: 300, height: 300 }, // big face, left
        { x: 900, y: 0, width: 100, height: 100 }, // small face, right
      ],
      1000,
      1000,
    );
    expect(focus!.x).toBeLessThan(30);
  });
});
