import { decodeImage, scaledDimensions } from "@/lib/media/compress";

export const SCRAPBOOK_CROP_ASPECT = 4 / 5;
const CROPPED_IMAGE_MAX_EDGE = 1600;

export interface ImageCropPosition {
  zoom: number;
  x: number;
  y: number;
}

export interface ImageCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Returns the source-pixel rectangle for a 4:5 crop and normalized pan. */
export function imageCropRect(
  sourceWidth: number,
  sourceHeight: number,
  position: ImageCropPosition,
): ImageCropRect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Foto tidak memiliki dimensi yang valid.");
  }

  const sourceAspect = sourceWidth / sourceHeight;
  let width = sourceWidth;
  let height = sourceHeight;
  if (sourceAspect > SCRAPBOOK_CROP_ASPECT) {
    width = sourceHeight * SCRAPBOOK_CROP_ASPECT;
  } else {
    height = sourceWidth / SCRAPBOOK_CROP_ASPECT;
  }

  const zoom = clamp(Number.isFinite(position.zoom) ? position.zoom : 1, 1, 3);
  width /= zoom;
  height /= zoom;
  const maxX = (sourceWidth - width) / 2;
  const maxY = (sourceHeight - height) / 2;
  const panX = clamp(Number.isFinite(position.x) ? position.x : 0, -1, 1);
  const panY = clamp(Number.isFinite(position.y) ? position.y : 0, -1, 1);

  return {
    x: clamp(maxX * (1 - panX), 0, sourceWidth - width),
    y: clamp(maxY * (1 - panY), 0, sourceHeight - height),
    width,
    height,
  };
}

/** The plain middle of the photo, without zoom. */
export const CENTERED_CROP: ImageCropPosition = { zoom: 1, x: 0, y: 0 };

/** Photos are analysed at this size; details beyond it do not move the crop. */
const ANALYSIS_EDGE = 128;
/** How much better a spot must be to pull the crop away from the middle. */
const CENTER_BIAS = 0.1;

/** Skin tones in the usual YCbCr range. Very dark brown is left out: mostly wood and hair. */
function isSkin(r: number, g: number, b: number): boolean {
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b;
  return luma > 70 && cb >= 77 && cb <= 127 && cr >= 137 && cr <= 175;
}

/**
 * Finds the crop position that puts the subject in the middle of the frame.
 *
 * This is an estimate from colour and detail, not face recognition: skin
 * counts most, sharp detail a little. The crop slides along its one free axis,
 * and the spot whose content sits closest to the frame's middle wins. A photo
 * without a clear subject keeps the plain centred crop.
 */
export function subjectCropPosition(pixels: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): ImageCropPosition {
  const { data, width, height } = pixels;
  if (width <= 0 || height <= 0) return CENTERED_CROP;
  const rect = imageCropRect(width, height, CENTERED_CROP);
  const horizontal = width - rect.width > height - rect.height;
  const length = horizontal ? width : height;
  const size = horizontal ? rect.width : rect.height;
  const slack = length - size;
  if (slack < 1) return CENTERED_CROP;

  const lumaAt = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };
  // Interest per column (or row) along the axis the crop can move on.
  const profile = new Float64Array(length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const luma = lumaAt(x, y);
      const detail =
        Math.abs(luma - lumaAt(Math.min(x + 1, width - 1), y)) +
        Math.abs(luma - lumaAt(x, Math.min(y + 1, height - 1)));
      profile[horizontal ? x : y] +=
        (isSkin(data[i], data[i + 1], data[i + 2]) ? 1 : 0) + 0.3 * Math.min(1, detail / 255);
    }
  }

  // What runs evenly across the photo (grass, sand, a wall) is background.
  const background = [...profile].sort((a, b) => a - b)[Math.floor(length / 2)];
  for (let i = 0; i < length; i += 1) profile[i] = Math.max(0, profile[i] - background);

  let best = { score: 0, pan: 0 };
  const steps = Math.max(2, Math.ceil(slack));
  for (let step = 0; step <= steps; step += 1) {
    const pan = 1 - (2 * step) / steps;
    const middle = (slack / 2) * (1 - pan) + size / 2;
    let score = 0;
    for (let i = 0; i < length; i += 1) {
      const distance = (i + 0.5 - middle) / (size / 2);
      if (Math.abs(distance) < 1) score += profile[i] * (1 - distance * distance) ** 2;
    }
    score *= 1 - CENTER_BIAS * Math.abs(pan);
    if (score > best.score * (1 + 1e-9)) best = { score, pan };
  }
  return horizontal ? { zoom: 1, x: best.pan, y: 0 } : { zoom: 1, x: 0, y: best.pan };
}

/** `subjectCropPosition` for a file. Falls back to the plain centre, never throws. */
export async function detectCropPosition(file: File): Promise<ImageCropPosition> {
  try {
    const decoded = await decodeImage(file);
    try {
      const { width, height } = scaledDimensions(decoded.width, decoded.height, ANALYSIS_EDGE);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return CENTERED_CROP;
      context.drawImage(decoded.source, 0, 0, width, height);
      return subjectCropPosition(context.getImageData(0, 0, width, height));
    } finally {
      decoded.release();
    }
  } catch {
    return CENTERED_CROP;
  }
}

function outputTypeFor(type: string): "image/jpeg" | "image/png" | "image/webp" {
  if (type === "image/png") return "image/png";
  if (type === "image/webp") return "image/webp";
  return "image/jpeg";
}

function outputName(name: string, type: string): string {
  const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return `${name.replace(/\.[^./\\]+$/, "")}-scrapbook.${extension}`;
}

/** Creates an upload-ready cropped copy; the selected source File is untouched. */
export async function createScrapbookCrop(
  file: File,
  position: ImageCropPosition,
): Promise<File> {
  const decoded = await decodeImage(file);
  try {
    const crop = imageCropRect(decoded.width, decoded.height, position);
    const scale = Math.min(1, CROPPED_IMAGE_MAX_EDGE / Math.max(crop.width, crop.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat memproses crop foto.");

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      decoded.source,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    const type = outputTypeFor(file.type);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, type, 0.92);
    });
    if (!blob || blob.size === 0) {
      throw new Error("Crop foto gagal dibuat. Coba pilih foto lain.");
    }

    return new File([blob], outputName(file.name, type), {
      type,
      lastModified: file.lastModified,
    });
  } finally {
    decoded.release();
  }
}
