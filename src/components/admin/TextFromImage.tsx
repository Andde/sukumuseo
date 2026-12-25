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
}: {
  claudeAvailable: boolean;
  onText: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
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
      const image = await downscale(file, 2400);
      let text: string;
      if (engine === "claude") {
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
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("fin+swe", 1, {
          logger: (m) => {
            if (m.status === "recognizing text") {
              setStatus(`Tunnistetaan… ${Math.round(m.progress * 100)} %`);
            } else if (m.status) {
              setStatus("Ladataan tunnistusmallia…");
            }
          },
        });
        try {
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
