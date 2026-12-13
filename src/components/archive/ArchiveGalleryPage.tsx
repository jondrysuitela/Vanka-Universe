"use client";

import { useEffect, useState } from "react";

import ArchivePhotoSlideshow from "@/components/archive/ArchivePhotoSlideshow";
import ArchiveVideoPlayer from "@/components/archive/ArchiveVideoPlayer";
import { trackVisit } from "@/lib/visits/track";
import type { VisitorExperiencePhoto, VisitorExperienceVideo } from "@/lib/archive/visitor";

type Tab = "photos" | "videos";

/**
 * The archive's memories, on a page of their own after "Buka Arsip".
 *
 * A bar on top leads back to the intro; photos and videos are two tabs, so the
 * visitor sees one kind at a time instead of one long page. Media streams only
 * through the authenticated visitor proxy (inside the slideshow and player).
 */
export default function ArchiveGalleryPage({
  title,
  photos,
  videos,
  onBack,
}: {
  title: string;
  photos: VisitorExperiencePhoto[];
  videos: VisitorExperienceVideo[];
  onBack: () => void;
}) {
  const [tab, setTab] = useState<Tab>(photos.length > 0 ? "photos" : "videos");
  const tabs: Array<{ id: Tab; label: string; count: number }> = [
    { id: "photos" as const, label: "Foto", count: photos.length },
    { id: "videos" as const, label: "Video", count: videos.length },
  ].filter((entry) => entry.count > 0);
  const active = tabs.some((entry) => entry.id === tab) ? tab : tabs[0]?.id;

  // Count which part of the private archive was looked at.
  useEffect(() => {
    if (active) trackVisit(active === "photos" ? "/arsip-ibu/foto" : "/arsip-ibu/video");
  }, [active]);

  return (
    <section aria-label="Galeri kenangan" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-5 text-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 font-sans text-[0.68rem] uppercase tracking-[0.3em] text-white/60 transition hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c]"
        >
          <span aria-hidden="true">←</span> Kembali ke pembuka
        </button>
        <h1 className="text-shadow-lg font-display text-3xl text-[#f6e3b2] sm:text-4xl">
          {title || "Galeri Kenangan"}
        </h1>

        {tabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Jenis kenangan"
            className="inline-flex rounded-full border border-white/15 bg-black/30 p-1 backdrop-blur-md"
          >
            {tabs.map((entry) => {
              const selected = entry.id === active;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(entry.id)}
                  className={`rounded-full px-6 py-2 font-sans text-xs font-semibold uppercase tracking-[0.2em] transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e9c67c] ${
                    selected
                      ? "bg-[#e9c67c] text-[#20160a] shadow-[0_8px_24px_-10px_rgba(233,198,124,0.9)]"
                      : "text-white/70 hover:text-[#f6e3b2]"
                  }`}
                >
                  {entry.label}
                  <span className={`ml-2 ${selected ? "text-[#20160a]/65" : "text-white/40"}`}>
                    {entry.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div key={active} role="tabpanel" className="motion-safe:animate-[archive-fade_0.5s_ease-out]">
        {active === "photos" ? (
          <ArchivePhotoSlideshow photos={photos} />
        ) : (
          <ArchiveVideoPlayer videos={videos} />
        )}
      </div>
    </section>
  );
}
