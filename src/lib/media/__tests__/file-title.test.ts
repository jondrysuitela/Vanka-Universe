import { describe, expect, it } from "vitest";

import { MEDIA_TITLE_MAX, titleFromFileName } from "@/lib/media/file-title";

describe("titleFromFileName", () => {
  it("keeps the name the admin gave the file, without the extension", () => {
    expect(titleFromFileName("Ibu di pantai.jpg")).toBe("Ibu di pantai");
    expect(titleFromFileName("Ulang tahun ke-1.final.png")).toBe("Ulang tahun ke-1.final");
    expect(titleFromFileName("  Wisuda  .mp4")).toBe("Wisuda");
    expect(titleFromFileName("tanpa-ekstensi")).toBe("tanpa-ekstensi");
  });

  it("drops the suffix the crop tool adds", () => {
    expect(titleFromFileName("Keluarga-scrapbook.jpg")).toBe("Keluarga");
  });

  it("never exceeds the stored title length", () => {
    expect(titleFromFileName(`${"a".repeat(300)}.jpg`)).toHaveLength(MEDIA_TITLE_MAX);
  });
});
