import { describe, expect, it } from "vitest";

import {
  MIN_VIDEO_BITS_PER_SECOND,
  compressVideoToFit,
  formatDuration,
  maxDurationFor,
  planVideoCompression,
} from "@/lib/media/compress-video";

const MB = 1024 * 1024;

describe("planVideoCompression", () => {
  it("fits a phone video into 50 MB at a sharp resolution", () => {
    const plan = planVideoCompression({ durationSeconds: 90, width: 3840, height: 2160, targetBytes: 50 * MB });
    expect(plan).not.toBeNull();
    if (!plan) return;
    const bytes = ((plan.videoBitsPerSecond + 160_000) * 90) / 8;
    expect(bytes).toBeLessThan(50 * MB);
    expect(plan.height).toBe(1080);
    expect(plan.width).toBe(1920);
  });

  it("lowers the resolution as the bitrate gets lower, keeping the shape and even sizes", () => {
    const plan = planVideoCompression({ durationSeconds: 60, width: 1080, height: 1920, targetBytes: 4.4 * MB });
    expect(plan).not.toBeNull();
    if (!plan) return;
    expect(plan.width).toBe(480);
    expect(plan.height % 2).toBe(0);
    expect(plan.height / plan.width).toBeCloseTo(1920 / 1080, 1);
    expect(plan.videoBitsPerSecond).toBeGreaterThanOrEqual(MIN_VIDEO_BITS_PER_SECOND);
  });

  it("never upscales a small video", () => {
    const plan = planVideoCompression({ durationSeconds: 10, width: 640, height: 360, targetBytes: 50 * MB });
    expect(plan).toMatchObject({ width: 640, height: 360 });
  });

  it("refuses a video too long for the limit, and says how long it may be", () => {
    expect(planVideoCompression({ durationSeconds: 600, width: 1920, height: 1080, targetBytes: 4.4 * MB })).toBeNull();
    expect(Math.floor(maxDurationFor(4.4 * MB))).toBe(70);
    expect(formatDuration(70)).toBe("1 menit 10 detik");
    expect(formatDuration(45)).toBe("45 detik");
    expect(formatDuration(120)).toBe("2 menit");
  });
});

describe("compressVideoToFit", () => {
  it("leaves a video that already fits untouched", async () => {
    const file = new File([new Uint8Array(100)], "klip.mp4", { type: "video/mp4" });
    expect(await compressVideoToFit(file, 1000)).toBe(file);
  });

  it("explains it when the browser has no video encoder", async () => {
    const file = new File([new Uint8Array(100)], "klip.mp4", { type: "video/mp4" });
    await expect(compressVideoToFit(file, 10)).rejects.toThrow(/Browser ini belum bisa mengompres video/);
  });
});
