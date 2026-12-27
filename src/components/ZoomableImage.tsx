"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import FaceSuggestDialog from "@/components/FaceSuggestDialog";
import type { SearchPerson } from "@/components/PersonCombobox";

// A tagged face: box in 0..1 image coordinates and the person it belongs to.
export type FaceLabel = {
  x: number;
  y: number;
  w: number;
  h: number;
  personId: string;
  name: string;
};

// A picture that opens full screen on click, where it can be enlarged and
// scrolled: needed for handwritten documents that are unreadable when fitted
// to the page.
export default function ZoomableImage({
  src,
  fullSrc = src,
  alt,
  hint = "Suurenna napauttamalla",
  faces = [],
  unknownFaces = [],
  suggest,
}: {
  src: string; // shown on the page (a medium-size copy)
  fullSrc?: string; // opened in the zoom view (the original)
  alt: string;
  hint?: string;
  faces?: FaceLabel[];
  // Face boxes nobody has named yet. With `suggest` set, a visitor can tap one
  // and propose a name (optional; the admin decides).
  unknownFaces?: { x: number; y: number; w: number; h: number }[];
  suggest?: { photoId: string; label?: string; persons: SearchPerson[] };
}) {
  const [open, setOpen] = useState(false);
  const [showNames, setShowNames] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [asking, setAsking] = useState<number | null>(null);
  const canSuggest = !!suggest && unknownFaces.length > 0;
  const hasOverlay = faces.length > 0 || canSuggest;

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
      <div className="relative">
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

      {hasOverlay && (
        <>
          <div className="pointer-events-none absolute inset-0">
            {canSuggest &&
              unknownFaces.map((f, i) => (
                <button
                  key={`unknown-${i}`}
                  type="button"
                  aria-label="Tunnetko tämän henkilön? Ehdota nimeä"
                  onClick={() => setAsking(i)}
                  className={`group/unknown pointer-events-auto absolute rounded-sm border-2 border-dashed transition-colors ${
                    showNames
                      ? "border-white/90"
                      : "border-transparent hover:border-white/90 focus-visible:border-white/90"
                  }`}
                  style={{
                    left: `${f.x * 100}%`,
                    top: `${f.y * 100}%`,
                    width: `${f.w * 100}%`,
                    height: `${f.h * 100}%`,
                  }}
                >
                  <span
                    className={`absolute left-0 whitespace-nowrap rounded bg-black/75 px-1.5 py-0.5 text-xs text-white ${
                      f.y < 0.12 ? "top-full mt-1" : "-top-7"
                    } ${
                      showNames
                        ? "opacity-100"
                        : "opacity-0 group-hover/unknown:opacity-100 group-focus-visible/unknown:opacity-100"
                    }`}
                  >
                    Kuka tämä on?
                  </span>
                </button>
              ))}
            {faces.map((f, i) => (
              <Link
                key={`${f.personId}-${i}`}
                href={`/persons/${f.personId}`}
                aria-label={f.name}
                className={`group/face pointer-events-auto absolute rounded-sm border-2 transition-colors ${
                  showNames
                    ? "border-white/90"
                    : "border-transparent hover:border-white/90 focus-visible:border-white/90"
                }`}
                style={{
                  left: `${f.x * 100}%`,
                  top: `${f.y * 100}%`,
                  width: `${f.w * 100}%`,
                  height: `${f.h * 100}%`,
                }}
              >
                <span
                  className={`absolute left-0 whitespace-nowrap rounded bg-black/75 px-1.5 py-0.5 text-xs text-white ${
                    f.y < 0.12 ? "top-full mt-1" : "-top-7"
                  } ${
                    showNames
                      ? "opacity-100"
                      : "opacity-0 group-hover/face:opacity-100 group-focus-visible/face:opacity-100"
                  }`}
                >
                  {f.name}
                </span>
              </Link>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={showNames}
            onClick={() => setShowNames((v) => !v)}
            className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white hover:bg-black/75"
          >
            👤{" "}
            {faces.length > 0
              ? showNames
                ? "Piilota nimet"
                : "Näytä nimet"
              : showNames
                ? "Piilota merkinnät"
                : "Tunnetko kuvan henkilöt?"}
          </button>
        </>
      )}
      </div>

      {asking !== null && suggest && unknownFaces[asking] && (
        <FaceSuggestDialog
          photoId={suggest.photoId}
          photoLabel={suggest.label}
          box={unknownFaces[asking]}
          persons={suggest.persons}
          onClose={() => setAsking(null)}
        />
      )}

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
