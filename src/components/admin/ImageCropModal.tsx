"use client";

import { useEffect, useRef, useState } from "react";

type Crop = { x: number; y: number; w: number; h: number };
// What was done to the picture, so face boxes drawn on the old one can follow:
// first `turns` quarter turns clockwise, then the `crop` of the turned picture.
export type CropInfo = { turns: number; crop: Crop };
type Mode =
  | { kind: "new"; sx: number; sy: number }
  | { kind: "move"; sx: number; sy: number; crop: Crop }
  | { kind: "resize"; sx: number; sy: number; crop: Crop; edges: string };

const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
const MIN = 0.03;
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
const HANDLE_POS: Record<string, string> = {
  nw: "left-0 top-0 cursor-nwse-resize",
  n: "left-1/2 top-0 cursor-ns-resize",
  ne: "left-full top-0 cursor-nesw-resize",
  e: "left-full top-1/2 cursor-ew-resize",
  se: "left-full top-full cursor-nwse-resize",
  s: "left-1/2 top-full cursor-ns-resize",
  sw: "left-0 top-full cursor-nesw-resize",
  w: "left-0 top-1/2 cursor-ew-resize",
};

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

// Crop (and turn) a photo in the browser before it is uploaded. Nothing is
// sent anywhere: "Käytä" hands back a new File made from the chosen area at
// the image's full resolution.
export default function ImageCropModal({
  file,
  onApply,
  onCancel,
}: {
  file: File;
  onApply: (file: File, info: CropInfo) => void;
  onCancel: () => void;
}) {
  // `work` is the file being cropped; turning replaces it with a rotated copy.
  const [work, setWork] = useState<File>(file);
  const [turned, setTurned] = useState(false);
  // Net quarter turns clockwise (counter-clockwise turns count negative).
  const [turns, setTurns] = useState(0);
  const [crop, setCrop] = useState<Crop>(FULL);
  const [loadState, setLoadState] = useState<"loading" | "ok" | "error">("loading");
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<Mode | null>(null);

  // The object URL is created and released by the same effect: creating it
  // during render breaks when React re-runs effects (it would be revoked
  // before the image loads).
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(work);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [work]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const isFull = crop.x <= 0.002 && crop.y <= 0.002 && crop.w >= 0.996 && crop.h >= 0.996;
  const outW = dims && loadState === "ok" ? Math.round(crop.w * dims.w) : 0;
  const outH = dims && loadState === "ok" ? Math.round(crop.h * dims.h) : 0;

  function point(e: React.PointerEvent) {
    const r = stageRef.current!.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) / r.width),
      y: clamp((e.clientY - r.top) / r.height),
    };
  }

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    if (loadState !== "ok") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e);
    const handle = (e.target as HTMLElement).dataset.handle;
    if (handle) {
      modeRef.current = { kind: "resize", sx: p.x, sy: p.y, crop, edges: handle };
    } else if (
      p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h && !isFull
    ) {
      modeRef.current = { kind: "move", sx: p.x, sy: p.y, crop };
    } else {
      modeRef.current = { kind: "new", sx: p.x, sy: p.y };
      setCrop({ x: p.x, y: p.y, w: 0, h: 0 });
    }
  }

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const m = modeRef.current;
    if (!m) return;
    const p = point(e);
    if (m.kind === "new") {
      setCrop({
        x: Math.min(m.sx, p.x),
        y: Math.min(m.sy, p.y),
        w: Math.abs(p.x - m.sx),
        h: Math.abs(p.y - m.sy),
      });
    } else if (m.kind === "move") {
      const c = m.crop;
      setCrop({
        ...c,
        x: clamp(c.x + p.x - m.sx, 0, 1 - c.w),
        y: clamp(c.y + p.y - m.sy, 0, 1 - c.h),
      });
    } else {
      const c = m.crop;
      let left = c.x;
      let top = c.y;
      let right = c.x + c.w;
      let bottom = c.y + c.h;
      if (m.edges.includes("w")) left = clamp(p.x, 0, right - MIN);
      if (m.edges.includes("e")) right = clamp(p.x, left + MIN, 1);
      if (m.edges.includes("n")) top = clamp(p.y, 0, bottom - MIN);
      if (m.edges.includes("s")) bottom = clamp(p.y, top + MIN, 1);
      setCrop({ x: left, y: top, w: right - left, h: bottom - top });
    }
  }

  function onUp() {
    modeRef.current = null;
    // A click without a drag leaves an empty box: treat it as "no crop".
    setCrop((c) => (c.w < MIN || c.h < MIN ? FULL : c));
  }

  async function turn(clockwise: boolean) {
    const el = imgRef.current;
    if (!el || loadState !== "ok") return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = el.naturalHeight;
      canvas.height = el.naturalWidth;
      const ctx = canvas.getContext("2d")!;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((clockwise ? 1 : -1) * (Math.PI / 2));
      ctx.drawImage(el, -el.naturalWidth / 2, -el.naturalHeight / 2);
      const next = await toFile(canvas, work);
      setLoadState("loading");
      setCrop(FULL);
      setTurned(true);
      setTurns((t) => (t + (clockwise ? 1 : 3)) % 4);
      setWork(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    const el = imgRef.current;
    if (!el || loadState !== "ok") return;
    if (isFull && !turned) {
      onCancel();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const sx = Math.round(crop.x * el.naturalWidth);
      const sy = Math.round(crop.y * el.naturalHeight);
      const sw = Math.max(1, Math.round(crop.w * el.naturalWidth));
      const sh = Math.max(1, Math.round(crop.h * el.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      canvas.getContext("2d")!.drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh);
      onApply(await toFile(canvas, file), { turns, crop });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Rajaa kuva"
    >
      <div className="grid max-h-full w-full max-w-4xl gap-3 overflow-auto rounded-md bg-[color:var(--background)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Rajaa kuva</h2>
          <span className="text-xs text-[color:var(--muted)]">
            Vedä kuvaan rajaus. Liikuta tai muuta kokoa kulmista ja reunoista.
          </span>
        </div>

        <div className="flex justify-center">
          <div
            ref={stageRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="relative inline-block max-w-full touch-none select-none overflow-hidden bg-black"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={url ?? undefined}
              alt="Rajattava kuva"
              draggable={false}
              onLoad={(e) => {
                setDims({
                  w: e.currentTarget.naturalWidth,
                  h: e.currentTarget.naturalHeight,
                });
                setLoadState("ok");
              }}
              onError={() => setLoadState("error")}
              className="block max-h-[65vh] max-w-full"
            />
            {loadState === "ok" && !isFull && (
              <div
                className="absolute border border-white"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
                  cursor: "move",
                }}
              >
                {HANDLES.map((h) => (
                  <span
                    key={h}
                    data-handle={h}
                    className={`absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-black/60 bg-white ${HANDLE_POS[h]}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {loadState === "error" && (
          <p className="text-sm text-red-600" role="alert">
            Selain ei pysty avaamaan tätä kuvaa rajattavaksi (esim. HEIC). Lataa
            se rajaamatta tai muunna se ensin JPEG-muotoon.
          </p>
        )}
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => void turn(false)}
            disabled={busy || loadState !== "ok"}
            className="rounded-md border border-[color:var(--border)] px-3 py-1.5 disabled:opacity-60"
          >
            ↺ Käännä
          </button>
          <button
            type="button"
            onClick={() => void turn(true)}
            disabled={busy || loadState !== "ok"}
            className="rounded-md border border-[color:var(--border)] px-3 py-1.5 disabled:opacity-60"
          >
            ↻ Käännä
          </button>
          <button
            type="button"
            onClick={() => setCrop(FULL)}
            disabled={isFull}
            className="rounded-md border border-[color:var(--border)] px-3 py-1.5 disabled:opacity-60"
          >
            Nollaa rajaus
          </button>
          {loadState === "ok" && (
            <span className="text-xs text-[color:var(--muted)]">
              {outW} × {outH} px
            </span>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[color:var(--border)] px-3 py-1.5"
          >
            Peruuta
          </button>
          <button
            type="button"
            onClick={() => void apply()}
            disabled={busy || loadState !== "ok"}
            className="rounded-md bg-[color:var(--accent)] px-4 py-1.5 font-medium text-white disabled:opacity-60"
          >
            {busy ? "Käsitellään…" : "Käytä"}
          </button>
        </div>
      </div>
    </div>
  );
}

// PNG stays PNG; everything else is saved as high-quality JPEG. The original
// file name is kept so title and people read from it still match.
function toFile(canvas: HTMLCanvasElement, source: File): Promise<File> {
  const png = source.type === "image/png";
  const type = png ? "image/png" : "image/jpeg";
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error("Kuvan käsittely epäonnistui."));
        const ext = png ? ".png" : ".jpg";
        const okExt = png ? /\.png$/i : /\.jpe?g$/i;
        const name = okExt.test(source.name)
          ? source.name
          : source.name.replace(/\.[^.]+$/, "") + ext;
        resolve(new File([blob], name, { type, lastModified: Date.now() }));
      },
      type,
      0.92,
    );
  });
}
