"use client";

import Image from "next/image";
import type { CSSProperties } from "react";

import { useFaceFocus } from "@/lib/birthday/face-focus";

/**
 * A `fill` + `object-cover` image whose crop is centred on the face(s) in the
 * photo (see `useFaceFocus`). Used for birthday photos and their thumbnails.
 */
export default function FaceCoverImage({
  src,
  alt,
  sizes,
  className = "",
  style,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  style?: CSSProperties;
}) {
  const focus = useFaceFocus(src);
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className={`object-cover ${className}`}
      style={{ objectPosition: `${focus.x}% ${focus.y}%`, transition: "object-position 600ms ease", ...style }}
      unoptimized
    />
  );
}
