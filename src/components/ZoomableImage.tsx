"use client";

import { useEffect, useState } from "react";

// A picture that opens full screen on click, where it can be enlarged and
// scrolled: needed for handwritten documents that are unreadable when fitted
// to the page.
export default function ZoomableImage({
  src,
  fullSrc = src,
  alt,
  hint = "Suurenna napauttamalla",
}: {
  src: string; // shown on the page (a medium-size copy)
  fullSrc?: string; // opened in the zoom view (the original)
  alt: string;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(z + 0.5, 4));
      if (e.key === "-") setZoom((z) => Math.max(z - 0.5, 1));
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const btn =
    "rounded-md border border-white/30 bg-black/40 px-3 py-1.5 text-sm text-white hover:bg-black/60 disabled:opacity-40";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setZoom(1);
          setOpen(true);
        }}
        className="group relative block w-full cursor-zoom-in"
        aria-label={`${alt} – suurenna`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="w-full rounded-md border border-[color:var(--border)]"
        />
        <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-1 text-xs text-white">
          🔍 {hint}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          className="fixed inset-0 z-50 flex flex-col bg-neutral-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={btn}
                disabled={zoom <= 1}
                onClick={() => setZoom((z) => Math.max(z - 0.5, 1))}
                aria-label="Pienennä"
              >
                −
              </button>
              <span className="w-12 text-center text-sm text-white">
                {Math.round(zoom * 100)} %
              </span>
              <button
                type="button"
                className={btn}
                disabled={zoom >= 4}
                onClick={() => setZoom((z) => Math.min(z + 0.5, 4))}
                aria-label="Suurenna"
              >
                +
              </button>
              <a
                href={fullSrc}
                target="_blank"
                rel="noopener noreferrer"
                className={btn}
              >
                Avaa alkuperäinen ↗
              </a>
            </div>
            <button
              type="button"
              className={btn}
              onClick={() => setOpen(false)}
              autoFocus
            >
              Sulje ✕
            </button>
          </div>
          <div className="flex-1 overflow-auto px-3 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fullSrc}
              alt={alt}
              className="mx-auto h-auto max-w-none"
              style={{ width: `${zoom * 100}%` }}
            />
          </div>
        </div>
      )}
    </>
  );
}
