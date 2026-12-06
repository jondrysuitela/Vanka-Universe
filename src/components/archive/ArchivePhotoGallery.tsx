"use client";

import ArchivePhotoSlideshow from "@/components/archive/ArchivePhotoSlideshow";
import ArchiveVideoPlayer from "@/components/archive/ArchiveVideoPlayer";
import type { VisitorExperiencePhoto, VisitorExperienceVideo } from "@/lib/archive/visitor";

/**
 * Read-only memory gallery for visitors.
 *
 * Videos play in a cinema-style player with a playlist (`ArchiveVideoPlayer`);
 * photos run as a slideshow with thumbnails and a full-screen view
 * (`ArchivePhotoSlideshow`). Media stream ONLY from the authenticated visitor
 * proxy; each item shows its own title, description and date when present —
 * nothing is invented.
 */
export default function ArchivePhotoGallery({
  photos,
  videos = [],
}: {
  photos: VisitorExperiencePhoto[];
  videos?: VisitorExperienceVideo[];
}) {
  if (photos.length === 0 && videos.length === 0) {
    return (
      <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-center text-sm text-white/70">
        Belum ada kenangan yang tersimpan di arsip ini.
      </p>
    );
  }

  return (
    <section aria-label="Galeri kenangan" className="space-y-14">
      {videos.length > 0 && <ArchiveVideoPlayer videos={videos} />}
      {photos.length > 0 && <ArchivePhotoSlideshow photos={photos} />}
    </section>
  );
}
