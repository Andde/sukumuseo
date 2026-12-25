"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Crop } from "@/lib/portrait";

// Shows `box` (a face) of a photo as a head-and-shoulders crop in a frame of
// the given aspect ratio (width / height). Without a box it is a plain
// object-cover thumbnail. The crop needs the image's pixel size, so until the
// image has loaded it falls back to object-cover centred on the face.
export default function PhotoCrop({
  src,
  box,
  alt = "",
  aspect = 3 / 4,
  className = "",
}: {
  src: string;
  box?: Crop;
  alt?: string;
  aspect?: number;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth) {
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
    }
  }, [src]);

  // A face crop needs the image size. Until it is known the image stays
  // invisible, so it never flashes uncropped and then jumps into place.
  const pending = !!box && !dims;
  let style: CSSProperties;
  if (box && dims) {
    style = cropStyle(box, dims, aspect);
  } else if (box) {
    style = {
      objectFit: "cover",
      objectPosition: `${(box.x + box.w / 2) * 100}% ${(box.y + box.h / 2) * 100}%`,
      width: "100%",
      height: "100%",
    };
  } else {
    style = { objectFit: "cover", width: "100%", height: "100%" };
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-[color:var(--border)]/40 ${className}`}
      style={{ aspectRatio: aspect }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={(e) =>
          setDims({
            w: e.currentTarget.naturalWidth,
            h: e.currentTarget.naturalHeight,
          })
        }
        className="absolute transition-opacity duration-200"
        style={{
          maxWidth: "none",
          left: 0,
          top: 0,
          opacity: pending ? 0 : 1,
          ...style,
        }}
      />
    </div>
  );
}

// Positions the full image inside the frame so the chosen region fills it.
function cropStyle(
  box: Crop,
  dims: { w: number; h: number },
  aspect: number,
): CSSProperties {
  const fw = box.w * dims.w;
  const fh = box.h * dims.h;
  const cx = (box.x + box.w / 2) * dims.w;
  // Centre a little below the face midpoint so shoulders get some room.
  const cy = (box.y + box.h / 2) * dims.h + fh * 0.15;

  // Crop region in pixels: ~2.8 face-heights tall, at least ~1.8 face-widths.
  let ch = fh * 2.8;
  let cw = ch * aspect;
  if (cw < fw * 1.8) {
    cw = fw * 1.8;
    ch = cw / aspect;
  }
  // Never larger than the image.
  if (cw > dims.w) {
    cw = dims.w;
    ch = cw / aspect;
  }
  if (ch > dims.h) {
    ch = dims.h;
    cw = ch * aspect;
  }
  const left = Math.min(Math.max(cx - cw / 2, 0), dims.w - cw);
  const top = Math.min(Math.max(cy - ch / 2, 0), dims.h - ch);

  return {
    width: `${(dims.w / cw) * 100}%`,
    height: `${(dims.h / ch) * 100}%`,
    left: `${(-left / cw) * 100}%`,
    top: `${(-top / ch) * 100}%`,
  };
}
