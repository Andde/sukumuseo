"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Long edge of the copy sent for enhancement. Keeps the request under
// Vercel's 4.5 MB body cap and the Space's GPU time reasonable; the result is
// upscaled again by the model.
const MAX_EDGE = 1600;

export default function PhotoEnhancer({
  photoId,
  imageUrl,
  originalImageUrl,
}: {
  photoId: string;
  imageUrl: string;
  originalImageUrl?: string;
}) {
  const router = useRouter();
  // Always enhance from the untouched original, never from an earlier result.
  const sourceUrl = originalImageUrl ?? imageUrl;
  const [fidelity, setFidelity] = useState(0.7);
  const [background, setBackground] = useState(true);
  const [upscale, setUpscale] = useState<1 | 2>(2);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [split, setSplit] = useState(50);

  async function run() {
    setBusy(true);
    setError(null);
    setEnhancedUrl(null);
    try {
      const file = await downscale(sourceUrl);
      const form = new FormData();
      form.set("file", file);
      form.set("fidelity", String(fidelity));
      form.set("background", background ? "1" : "0");
      form.set("upscale", String(upscale));
      const res = await fetch(`/api/photos/${photoId}/enhance`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(await errorText(res, "Parannus"));
      const { imageUrl: url } = (await res.json()) as { imageUrl: string };
      setSplit(50);
      setEnhancedUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function patch(body: Record<string, string>) {
    setApplying(true);
    setError(null);
    try {
      const res = await fetch(`/api/photos/${photoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await errorText(res, "Tallennus"));
      setEnhancedUrl(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setApplying(false);
    }
  }

  const apply = () =>
    enhancedUrl && patch({ imageUrl: enhancedUrl, originalImageUrl: sourceUrl });
  const revert = () =>
    originalImageUrl && patch({ imageUrl: originalImageUrl, originalImageUrl: "" });

  return (
    <details className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Paranna kuvaa tekoälyllä
        {originalImageUrl && (
          <span className="ml-2 text-xs font-normal text-green-600">
            (parannettu versio käytössä)
          </span>
        )}
      </summary>

      <div className="mt-4 grid gap-4 text-sm">
        <p className="text-xs text-[color:var(--muted)]">
          Korjaa kasvoja ja terävöittää taustan (CodeFormer, Hugging Face).
          Malli arvaa puuttuvat yksityiskohdat, joten kasvot voivat muuttua —
          alkuperäinen säilyy aina, ja tulos otetaan käyttöön vasta kun
          hyväksyt sen. Käsittely voi kestää minuutin tai pari.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1">
            <span className="font-medium">
              Uskollisuus alkuperäiselle: {fidelity.toFixed(2)}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={fidelity}
              onChange={(e) => setFidelity(Number(e.target.value))}
            />
            <span className="text-xs text-[color:var(--muted)]">
              Pieni = siistimpi, suuri = näköisempi
            </span>
          </label>
          <label className="grid gap-1">
            <span className="font-medium">Suurennus</span>
            <select
              value={upscale}
              onChange={(e) => setUpscale(Number(e.target.value) as 1 | 2)}
              className="px-2 py-1 rounded border border-[color:var(--border)] bg-[color:var(--card)]"
            >
              <option value={2}>2×</option>
              <option value={1}>1× (ei suurennusta)</option>
            </select>
          </label>
          <label className="flex items-center gap-2 self-end">
            <input
              type="checkbox"
              checked={background}
              onChange={(e) => setBackground(e.target.checked)}
            />
            Paranna myös tausta
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={run}
            disabled={busy || applying}
            className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white disabled:opacity-60"
          >
            {busy ? "Käsitellään…" : "Paranna kuva"}
          </button>
          {originalImageUrl && (
            <button
              type="button"
              onClick={revert}
              disabled={busy || applying}
              className="px-3 py-2 rounded-md border border-[color:var(--border)] disabled:opacity-60"
            >
              Palauta alkuperäinen
            </button>
          )}
          {busy && (
            <span className="text-xs text-[color:var(--muted)]">
              Odotetaan Hugging Facen palvelinta, älä sulje sivua…
            </span>
          )}
        </div>

        {error && (
          <p className="text-red-600" role="alert">
            {error}
          </p>
        )}

        {enhancedUrl && (
          <div className="grid gap-3">
            <div className="relative inline-block max-w-full overflow-hidden rounded-md border border-[color:var(--border)] bg-black select-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sourceUrl} alt="Alkuperäinen" className="block w-full h-auto" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={enhancedUrl}
                alt="Parannettu"
                className="absolute inset-0 w-full h-full"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              />
              <div
                className="absolute inset-y-0 w-0.5 bg-white/80 pointer-events-none"
                style={{ left: `${split}%` }}
              />
              <span className="absolute top-2 left-2 text-[10px] px-1 bg-black/70 text-white">
                parannettu
              </span>
              <span className="absolute top-2 right-2 text-[10px] px-1 bg-black/70 text-white">
                alkuperäinen
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              aria-label="Vertailu: parannettu / alkuperäinen"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={apply}
                disabled={applying}
                className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white disabled:opacity-60"
              >
                {applying ? "Tallennetaan…" : "Käytä parannettua kuvaa"}
              </button>
              <button
                type="button"
                onClick={() => setEnhancedUrl(null)}
                disabled={applying}
                className="px-3 py-2 rounded-md border border-[color:var(--border)] disabled:opacity-60"
              >
                Hylkää
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}

// Loads the photo (same origin, so the access cookie is sent) and redraws it
// at MAX_EDGE as a JPEG.
async function downscale(url: string): Promise<File> {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    throw new Error("Kuvaa ei voitu ladata.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kuvan pienennys epäonnistui.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("Kuvan pienennys epäonnistui.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

async function errorText(res: Response, what: string): Promise<string> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      detail = (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {
      detail = text;
    }
  } catch {}
  return `${what} epäonnistui (HTTP ${res.status})${
    detail ? `: ${detail.slice(0, 300)}` : ""
  }`;
}
