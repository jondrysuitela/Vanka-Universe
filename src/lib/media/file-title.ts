/** Longest title the media and gallery records accept. */
export const MEDIA_TITLE_MAX = 200;

/**
 * A media title taken from the file's own name: "Liburan di Bali.jpg" becomes
 * "Liburan di Bali". The suffix the crop tool adds ("-scrapbook") is dropped,
 * so a cropped copy keeps the name the admin gave the file.
 */
export function titleFromFileName(name: string): string {
  return name
    .replace(/\.[^./\\]+$/, "")
    .replace(/-scrapbook$/, "")
    .trim()
    .slice(0, MEDIA_TITLE_MAX);
}
