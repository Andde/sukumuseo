"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import FaceSuggestDialog, { type FaceBoxShape } from "@/components/FaceSuggestDialog";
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
  // and propose a name (optional; the admin decides). With `suggest` set a
  // visitor can also mark any face themselves, by tapping it or drawing a box.
  unknownFaces?: { x: number; y: number; w: number; h: number }[];
  suggest?: { photoId: string; label?: string; persons: SearchPerson[] };
}) {
  const [open, setOpen] = useState(false);
  const [showNames, setShowNames] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [asking, setAsking] = useState<FaceBoxShape | null>(null);
  const [marking, setMarking] = useState(false);
  const [draft, setDraft] = useState<FaceBoxShape | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const canSuggest = !!suggest;
  const hasOverlay = faces.length > 0 || canSuggest;

  // Pointer position as 0..1 image coordinates.
  function point(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1),
      y: Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1),
    };
  }
  function boxBetween(a: { x: number; y: number }, b: { x: number; y: number }): FaceBoxShape {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  }
  function finishMark(e: React.PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    dragStart.current = null;
    setDraft(null);
    if (!start) return;
    const end = point(e);
    let box = boxBetween(start, end);
    if (box.w < 0.02 && box.h < 0.02) {
      // A plain tap: a face-sized box around the tapped point.
      const w = 0.12;
      const h = 0.16;
      box = {
        x: Math.min(Math.max(end.x - w / 2, 0), 1 - w),
        y: Math.min(Math.max(end.y - h / 2, 0), 1 - h),
        w,
        h,
      };
    } else {
      box = {
        x: box.x,
        y: box.y,
        w: Math.max(box.w, 0.03),
        h: Math.max(box.h, 0.03),
      };
      box.w = Math.min(box.w, 1 - box.x);
      box.h = Math.min(box.h, 1 - box.y);
    }
    setMarking(false);
    setAsking(box);
  }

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
              !marking &&
              unknownFaces.map((f, i) => (
                <button
                  key={`unknown-${i}`}
                  type="button"
                  aria-label="Tunnetko tämän henkilön? Ehdota nimeä"
                  onClick={() => setAsking(unknownFaces[i])}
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
          {marking && (
            <div
              className="absolute inset-0 cursor-crosshair touch-none rounded-md bg-black/20"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragStart.current = point(e);
                setDraft(null);
              }}
              onPointerMove={(e) => {
                if (dragStart.current) setDraft(boxBetween(dragStart.current, point(e)));
              }}
              onPointerUp={finishMark}
              onPointerCancel={() => {
                dragStart.current = null;
                setDraft(null);
              }}
            >
              {draft && (
                <div
                  className="pointer-events-none absolute rounded-sm border-2 border-dashed border-white"
                  style={{
                    left: `${draft.x * 100}%`,
                    top: `${draft.y * 100}%`,
                    width: `${draft.w * 100}%`,
                    height: `${draft.h * 100}%`,
                  }}
                />
              )}
              <p className="pointer-events-none absolute left-2 right-2 top-2 rounded bg-black/75 px-2 py-1 text-center text-sm text-white">
                Napauta kasvoja tai rajaa ne vetämällä
              </p>
            </div>
          )}
          <div className="absolute bottom-2 left-2 flex flex-wrap gap-2">
            {(faces.length > 0 || unknownFaces.length > 0) && (
              <button
                type="button"
                aria-pressed={showNames}
                onClick={() => setShowNames((v) => !v)}
                className="rounded bg-black/60 px-2 py-1 text-xs text-white hover:bg-black/75"
              >
                👤{" "}
                {showNames
                  ? faces.length > 0
                    ? "Piilota nimet"
                    : "Piilota merkinnät"
                  : faces.length > 0
                    ? "Näytä nimet"
                    : "Näytä merkinnät"}
              </button>
            )}
            {canSuggest && (
              <button
                type="button"
                aria-pressed={marking}
                onClick={() => {
                  setMarking((v) => !v);
                  setDraft(null);
                  dragStart.current = null;
                }}
                className="rounded bg-black/60 px-2 py-1 text-xs text-white hover:bg-black/75"
              >
                {marking ? "✕ Peruuta" : "👤 Tunnetko kuvan henkilöt?"}
              </button>
            )}
          </div>
        </>
      )}
      </div>

      {asking && suggest && (
        <FaceSuggestDialog
          photoId={suggest.photoId}
          photoLabel={suggest.label}
          box={asking}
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
