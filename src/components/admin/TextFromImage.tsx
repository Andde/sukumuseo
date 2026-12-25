"use client";

import { useState } from "react";
import WebcamCapture from "./WebcamCapture";

type Engine = "tesseract" | "claude";

// Reads text from a photo (file or webcam) and hands it to the story editor.
// Tesseract runs in the browser (free, printed text only); Claude runs via
// /api/ocr and also reads handwriting, when ANTHROPIC_API_KEY is set.
export default function TextFromImage({
  claudeAvailable,
  onText,
  defaultOpen = false,
}: {
  claudeAvailable: boolean;
  onText: (text: string) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [engine, setEngine] = useState<Engine>(
    claudeAvailable ? "claude" : "tesseract",
  );
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(file: File) {
    setError(null);
    setBusy(true);
    setStatus("Valmistellaan kuvaa…");
    try {
      let text: string;
      if (engine === "claude") {
        const image = await downscale(file, 2400);
        setStatus("Claude lukee tekstiä…");
        const res = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: await toBase64(image),
            mediaType: "image/jpeg",
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          text?: string;
          truncated?: boolean;
          error?: string;
        } | null;
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        text = data?.text ?? "";
        if (data?.truncated) text += "\n\n[teksti katkesi – jatka seuraavasta kuvasta]";
      } else {
        const image = await prepareForOcr(file);
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("fin", 1, {
          logger: (m) => {
            if (m.status === "recognizing text") {
              setStatus(`Tunnistetaan… ${Math.round(m.progress * 100)} %`);
            } else if (m.status) {
              setStatus("Ladataan tunnistusmallia…");
            }
          },
        });
        try {
          await worker.setParameters({ preserve_interword_spaces: "1" });
          const { data } = await worker.recognize(image);
          text = tidy(data.text);
        } finally {
          await worker.terminate();
        }
      }
      if (!text.trim()) throw new Error("Kuvasta ei löytynyt tekstiä.");
      onText(text);
      setStatus("Teksti lisätty Teksti-kenttään. Tarkista ja korjaa se.");
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="justify-self-start px-3 py-1.5 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)] text-sm"
      >
        📄 Tuo teksti kuvasta
      </button>
    );
  }

  return (
    <div className="grid gap-3 rounded-md border border-[color:var(--border)] p-3 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <span className="font-medium">Tunnistus:</span>
        <label className="flex items-center gap-1">
          <input
            type="radio"
            checked={engine === "claude"}
            disabled={!claudeAvailable || busy}
            onChange={() => setEngine("claude")}
          />
          Claude (myös käsiala)
        </label>
        <label className="flex items-center gap-1">
          <input
            type="radio"
            checked={engine === "tesseract"}
            disabled={busy}
            onChange={() => setEngine("tesseract")}
          />
          Tesseract (painettu teksti, ilmainen)
        </label>
      </div>
      {!claudeAvailable && (
        <p className="text-xs text-[color:var(--muted)]">
          Claude-tunnistus otetaan käyttöön lisäämällä ANTHROPIC_API_KEY
          palvelimen ympäristömuuttujiin.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) run(f);
          }}
          className="text-sm"
        />
        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          disabled={busy || cameraOpen}
          className="px-3 py-1.5 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)] disabled:opacity-60"
        >
          📷 Kuvaa kameralla
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setCameraOpen(false);
          }}
          disabled={busy}
          className="px-3 py-1.5 rounded-md border border-[color:var(--border)] disabled:opacity-60"
        >
          Sulje
        </button>
      </div>

      {cameraOpen && (
        <WebcamCapture
          onCapture={(f) => {
            setCameraOpen(false);
            run(f);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}

      {status && <p className="text-xs text-[color:var(--muted)]">{status}</p>}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-[color:var(--muted)]">
        Monisivuisen tekstin voi tuoda sivu kerrallaan: jokainen tunnistettu
        sivu lisätään Teksti-kentän loppuun.
      </p>
    </div>
  );
}

// Scales the long edge down to `max` px and re-encodes as JPEG, keeping the
// request under Vercel's 4.5 MB body limit.
async function downscale(file: File, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Kuvan käsittely epäonnistui."))),
      "image/jpeg",
      0.9,
    ),
  );
}

// Tesseract wants dark text on an evenly lit page with letters ~30 px tall.
// A webcam or phone photo of a page has small text and uneven light, so:
// scale the long edge to ~3500 px (up to 2x upscale), go grayscale, and
// divide each pixel by a heavily blurred copy (its local background), which
// flattens shadows and light falloff before Tesseract binarizes the image.
async function prepareForOcr(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const long = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(2, 3500 / long);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Kuvan käsittely epäonnistui.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    gray[j] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  }

  // Background estimate: blur a small copy (cheap) and scale it back up.
  const bw = Math.max(1, Math.round(w / 8));
  const bh = Math.max(1, Math.round(h / 8));
  const bg = document.createElement("canvas");
  bg.width = bw;
  bg.height = bh;
  const bctx = bg.getContext("2d", { willReadFrequently: true });
  bctx?.drawImage(canvas, 0, 0, bw, bh);
  let background: Uint8ClampedArray | null = null;
  if (bctx) {
    bctx.filter = "blur(6px)";
    if (bctx.filter === "blur(6px)") {
      bctx.drawImage(bg, 0, 0);
      const big = document.createElement("canvas");
      big.width = w;
      big.height = h;
      const gctx = big.getContext("2d", { willReadFrequently: true });
      if (gctx) {
        gctx.drawImage(bg, 0, 0, w, h);
        background = gctx.getImageData(0, 0, w, h).data;
      }
    }
  }

  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    let v = gray[j];
    if (background) {
      const b =
        0.299 * background[i] + 0.587 * background[i + 1] + 0.114 * background[i + 2];
      v = b > 0 ? Math.min(255, (v / b) * 255) : v;
    }
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

// Tesseract keeps the page's line breaks: join lines within a paragraph and
// undo end-of-line hyphenation, keeping blank lines as paragraph breaks.
function tidy(raw: string): string {
  return raw
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .replace(/-\n(?=\p{Ll})/gu, "")
        .replace(/\s*\n\s*/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join("\n\n");
}
