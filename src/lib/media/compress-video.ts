/**
 * Shrinks a video in the browser before upload, so a file above the upload
 * limit still fits.
 *
 * The video is re-encoded as H.264 MP4 (plays everywhere, also on iPhone) with
 * the bitrate the target size allows, and its resolution lowered to match that
 * bitrate. The work runs on the device's own video encoder (WebCodecs, through
 * `mediabunny`), which is loaded only when a video actually needs it.
 *
 * A video that already fits is never touched. One that cannot be made to fit
 * (too long for the limit, or a browser without a usable encoder) is refused
 * with a reason the admin can act on; it is never sent at its full size.
 */

/** Largest video the browser is asked to work on. */
export const MAX_SOURCE_VIDEO_BYTES = 1024 * 1024 * 1024;

/** Share of the target kept free for the MP4 container and bitrate overshoot. */
const SIZE_MARGIN = 0.88;
/** Bitrate assumed for the soundtrack, which is copied when it can be. */
const AUDIO_BITS_PER_SECOND = 160_000;
/** Below this the picture is not worth keeping: the video must be shortened. */
export const MIN_VIDEO_BITS_PER_SECOND = 300_000;
/** More than this does not look better at the sizes the site shows videos. */
const MAX_VIDEO_BITS_PER_SECOND = 5_000_000;

/** Short edge of the output for each bitrate, best first. */
const RESOLUTION_STEPS: ReadonlyArray<{ minBitsPerSecond: number; shortEdge: number }> = [
  { minBitsPerSecond: 3_000_000, shortEdge: 1080 },
  { minBitsPerSecond: 1_400_000, shortEdge: 720 },
  { minBitsPerSecond: 700_000, shortEdge: 540 },
  { minBitsPerSecond: 0, shortEdge: 480 },
];

export class VideoCompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VideoCompressionError";
  }
}

export interface VideoCompressionPlan {
  width: number;
  height: number;
  videoBitsPerSecond: number;
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

/** "1 menit 40 detik" for the error message. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes === 0) return `${rest} detik`;
  return rest === 0 ? `${minutes} menit` : `${minutes} menit ${rest} detik`;
}

/** Longest video that still fits `targetBytes` at the lowest usable quality. */
export function maxDurationFor(targetBytes: number): number {
  return (targetBytes * 8 * SIZE_MARGIN) / (MIN_VIDEO_BITS_PER_SECOND + AUDIO_BITS_PER_SECOND);
}

/**
 * Output size and bitrate for a video of `durationSeconds` at `width`×`height`
 * that must end up under `targetBytes`, or null when it is too long to fit.
 * Never upscales.
 */
export function planVideoCompression(input: {
  durationSeconds: number;
  width: number;
  height: number;
  targetBytes: number;
}): VideoCompressionPlan | null {
  const { durationSeconds, width, height, targetBytes } = input;
  if (!(durationSeconds > 0) || width <= 0 || height <= 0) return null;

  const budget = (targetBytes * 8 * SIZE_MARGIN) / durationSeconds - AUDIO_BITS_PER_SECOND;
  if (budget < MIN_VIDEO_BITS_PER_SECOND) return null;
  const videoBitsPerSecond = Math.round(Math.min(budget, MAX_VIDEO_BITS_PER_SECOND));

  const step =
    RESOLUTION_STEPS.find((entry) => videoBitsPerSecond >= entry.minBitsPerSecond) ??
    RESOLUTION_STEPS[RESOLUTION_STEPS.length - 1];
  const scale = Math.min(1, step.shortEdge / Math.min(width, height));
  return {
    width: even(width * scale),
    height: even(height * scale),
    videoBitsPerSecond,
  };
}

/**
 * The video, made to fit under `targetBytes`. A file that already fits is
 * returned as it is. `onProgress` receives 0–1 while the video is encoded.
 */
export async function compressVideoToFit(
  file: File,
  targetBytes: number,
  onProgress?: (fraction: number) => void,
): Promise<File> {
  if (file.size <= targetBytes) return file;
  if (file.size > MAX_SOURCE_VIDEO_BYTES) {
    throw new VideoCompressionError(
      "Video terlalu besar untuk dikompres di browser (maksimal 1 GB). Kecilkan dulu dengan aplikasi di HP atau laptop.",
    );
  }
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    throw new VideoCompressionError(
      "Browser ini belum bisa mengompres video. Pakai Chrome terbaru, atau kecilkan videonya dulu dengan aplikasi lain.",
    );
  }

  const media = await import("mediabunny");
  const input = new media.Input({ source: new media.BlobSource(file), formats: media.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new VideoCompressionError("File ini tidak berisi video yang bisa dibaca.");
    const durationSeconds = await input.computeDuration();
    const plan = planVideoCompression({
      durationSeconds,
      width: track.displayWidth,
      height: track.displayHeight,
      targetBytes,
    });
    if (!plan) {
      throw new VideoCompressionError(
        `Video terlalu panjang (${formatDuration(durationSeconds)}) untuk dikecilkan ke batas ${(
          targetBytes /
          (1024 * 1024)
        ).toFixed(1)} MB tanpa jadi buram. Maksimal sekitar ${formatDuration(
          maxDurationFor(targetBytes),
        )}; potong videonya dulu.`,
      );
    }

    // A bitrate encoder can overshoot; one retry with less is enough in practice.
    for (const factor of [1, 0.7]) {
      const output = new media.Output({
        format: new media.Mp4OutputFormat({ fastStart: "in-memory" }),
        target: new media.BufferTarget(),
      });
      const conversion = await media.Conversion.init({
        input,
        output,
        tracks: "primary",
        video: {
          codec: "avc",
          width: plan.width,
          height: plan.height,
          fit: "contain",
          quality: new media.Quality({ bitrate: Math.round(plan.videoBitsPerSecond * factor) }),
          forceTranscode: true,
        },
        // The soundtrack is copied as it is when MP4 can hold it, else re-encoded.
        audio: { codec: "aac" },
        showWarnings: false,
      });
      if (!conversion.isValid) {
        throw new VideoCompressionError(
          "Browser ini tidak bisa membuat video MP4 (H.264). Pakai Chrome terbaru, atau kecilkan videonya dulu dengan aplikasi lain.",
        );
      }
      // Never upload a silent copy of a video that had sound.
      if (conversion.discardedTracks.some((entry) => entry.track.isAudioTrack())) {
        throw new VideoCompressionError(
          "Suara video ini tidak bisa diproses di browser ini, jadi video tidak dikompres. Pakai Chrome terbaru, atau kecilkan videonya dulu dengan aplikasi lain.",
        );
      }
      conversion.onProgress = (progress) => onProgress?.(Math.min(1, Math.max(0, progress)));
      await conversion.execute();

      const buffer = output.target.buffer;
      if (!buffer) throw new VideoCompressionError("Kompresi video gagal. Coba lagi.");
      if (buffer.byteLength <= targetBytes) {
        const name = file.name.replace(/\.[^./\\]+$/, "") + ".mp4";
        return new File([buffer], name, { type: "video/mp4", lastModified: file.lastModified });
      }
    }
    throw new VideoCompressionError(
      "Video masih terlalu besar setelah dikompres. Potong videonya dulu, lalu coba lagi.",
    );
  } catch (error) {
    if (error instanceof VideoCompressionError) throw error;
    throw new VideoCompressionError(
      "Video tidak bisa dikompres di browser ini. Coba Chrome terbaru, atau kecilkan videonya dulu dengan aplikasi lain.",
    );
  } finally {
    input.dispose();
  }
}
