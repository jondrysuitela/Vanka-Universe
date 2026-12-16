// @vitest-environment jsdom
import "../../../app/__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createScrapbookCrop,
  imageCropRect,
  SCRAPBOOK_CROP_ASPECT,
  subjectCropPosition,
} from "@/lib/media/crop-image";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("imageCropRect", () => {
  it("creates a centered 4:5 crop from a landscape image", () => {
    const crop = imageCropRect(2400, 1600, { zoom: 1, x: 0, y: 0 });

    expect(crop.width / crop.height).toBeCloseTo(SCRAPBOOK_CROP_ASPECT);
    expect(crop.height).toBe(1600);
    expect(crop.x).toBe(560);
    expect(crop.y).toBe(0);
  });

  it("creates a centered 4:5 crop from a portrait image", () => {
    const crop = imageCropRect(1200, 2000, { zoom: 1, x: 0, y: 0 });

    expect(crop.width / crop.height).toBeCloseTo(SCRAPBOOK_CROP_ASPECT);
    expect(crop.width).toBe(1200);
    expect(crop.y).toBe(250);
  });

  it("moves the crop window toward the opposite side of the image", () => {
    const left = imageCropRect(2400, 1600, { zoom: 1, x: 1, y: 0 });
    const right = imageCropRect(2400, 1600, { zoom: 1, x: -1, y: 0 });

    expect(left.x).toBe(0);
    expect(right.x + right.width).toBe(2400);
  });

  it("zooms around the center and clamps invalid pan and zoom values", () => {
    const crop = imageCropRect(1600, 2000, { zoom: 2, x: 4, y: -4 });

    expect(crop.width).toBe(800);
    expect(crop.height).toBe(1000);
    expect(crop.x).toBe(0);
    expect(crop.y + crop.height).toBe(2000);
    expect(() => imageCropRect(0, 2000, { zoom: 1, x: 0, y: 0 })).toThrow(
      "Foto tidak memiliki dimensi yang valid.",
    );
  });
});

describe("subjectCropPosition", () => {
  /** Plain blue picture with a skin-coloured block centred on (cx, cy). */
  function picture(width: number, height: number, cx?: number, cy?: number) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const inside =
          cx !== undefined && cy !== undefined && Math.abs(x - cx) < 6 && Math.abs(y - cy) < 8;
        data.set(inside ? [200, 145, 115, 255] : [60, 90, 160, 255], (y * width + x) * 4);
      }
    }
    return { data, width, height };
  }

  it("puts a person standing off-centre in the middle of the frame", () => {
    for (const cx of [45, 64, 80]) {
      const crop = imageCropRect(128, 80, subjectCropPosition(picture(128, 80, cx, 40)));
      expect(Math.abs(crop.x + crop.width / 2 - cx)).toBeLessThan(4);
    }
  });

  it("follows the subject up and down in a tall photo", () => {
    const crop = imageCropRect(60, 128, subjectCropPosition(picture(60, 128, 30, 45)));
    expect(Math.abs(crop.y + crop.height / 2 - 45)).toBeLessThan(5);
  });

  it("keeps a subject near the edge inside the frame", () => {
    const crop = imageCropRect(128, 80, subjectCropPosition(picture(128, 80, 8, 40)));
    expect(crop.x).toBeLessThan(2);
  });

  it("stays in the middle when there is no subject or nothing to move", () => {
    expect(subjectCropPosition(picture(128, 80))).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(subjectCropPosition(picture(80, 100, 10, 10))).toEqual({ zoom: 1, x: 0, y: 0 });
  });
});

describe("createScrapbookCrop", () => {
  it("creates a cropped output file without modifying the source file", async () => {
    const source = new File(["original"], "vanka.png", { type: "image/png" });
    const bitmap = { width: 2400, height: 1600, close: vi.fn() };
    const drawImage = vi.fn();
    const context = {
      drawImage,
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low" as ImageSmoothingQuality,
    };
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue(bitmap as unknown as ImageBitmap),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      // `never`: getContext has several overloads (2d, webgl, webgpu); the mock
      // stands in for the 2d one this code asks for.
      context as never,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      callback(new Blob(["cropped"], { type: type ?? "image/png" }));
    });

    const cropped = await createScrapbookCrop(source, { zoom: 1, x: 0, y: 0 });

    expect(cropped.name).toBe("vanka-scrapbook.png");
    expect(cropped.type).toBe("image/png");
    expect(source.name).toBe("vanka.png");
    expect(await source.text()).toBe("original");
    expect(drawImage).toHaveBeenCalledWith(bitmap, 560, 0, 1280, 1600, 0, 0, 1280, 1600);
    expect(bitmap.close).toHaveBeenCalledOnce();
  });
});
