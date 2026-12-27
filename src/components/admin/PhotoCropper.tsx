"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ImageCropModal, { type CropInfo } from "@/components/admin/ImageCropModal";
import { transformFaces } from "@/lib/faceTransform";
import { hashOfFile } from "@/lib/phashClient";
import { stagePhotoFile, type UploadMode } from "@/lib/uploadClient";
import type { FaceBox } from "@/lib/types";

// Crop or turn a photo that is already on the site. The new picture is stored
// as a separate file and the photo record is pointed at it; face boxes follow
// the crop. The earlier picture stays in storage, and "Muutoshistoria" undoes
// the change.
export default function PhotoCropper({
  photoId,
  imageUrl,
  faces,
  enhanced,
  mode,
}: {
  photoId: string;
  imageUrl: string;
  faces: FaceBox[];
  // An AI-enhanced copy is in use: cropping would no longer match the original.
  enhanced: boolean;
  mode: UploadMode;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(imageUrl);
      if (!res.ok) throw new Error(`Kuvaa ei voitu ladata (HTTP ${res.status}).`);
      const blob = await res.blob();
      const type = blob.type === "image/png" ? "image/png" : "image/jpeg";
      const ext = type === "image/png" ? ".png" : ".jpg";
      setFile(new File([blob], `photo${ext}`, { type: blob.type || type }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function apply(cut: File, info: CropInfo) {
    setFile(null);
    setBusy(true);
    setError(null);
    try {
      const hash = await hashOfFile(cut);
      const staged = await stagePhotoFile(cut, mode);
      let newUrl: string;
      if (staged.blobPathname) {
        newUrl = `/api/files/${staged.blobPathname}`;
      } else {
        const form = new FormData();
        form.set("file", cut);
        const up = await fetch(`/api/photos/${photoId}/image`, { method: "POST", body: form });
        if (!up.ok) throw new Error(await errorText(up));
        newUrl = ((await up.json()) as { imageUrl: string }).imageUrl;
      }
      const moved = transformFaces(faces, info.turns, info.crop);
      const res = await fetch(`/api/photos/${photoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: newUrl, faces: moved.faces, ...(hash ? { hash } : {}) }),
      });
      if (!res.ok) throw new Error(await errorText(res));
      setMessage(
        moved.dropped
          ? `Kuva tallennettu. ${moved.dropped} kasvolaatikkoa jäi rajauksen ulkopuolelle ja poistui.`
          : "Kuva tallennettu.",
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4 text-sm">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Rajaa tai käännä kuva</h2>
        <p className="text-xs text-[color:var(--muted)]">
          {enhanced
            ? "Tekoälyllä parannettu versio on käytössä. Palauta ensin alkuperäinen kuva (alla), rajaa se ja paranna tarvittaessa uudelleen."
            : "Rajaus tallennetaan uutena kuvana, ja kasvolaatikot siirtyvät mukana. Muutoksen voi perua Muutoshistoriasta."}
        </p>
        {message && (
          <p className="mt-1 text-green-700" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="mt-1 text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => void open()}
        disabled={busy || enhanced}
        className="rounded-md border border-[color:var(--border)] px-4 py-2 hover:border-[color:var(--accent)] disabled:opacity-60"
      >
        {busy ? "Odota…" : "✂ Rajaa tai käännä"}
      </button>
      {file && (
        <ImageCropModal
          file={file}
          onCancel={() => setFile(null)}
          onApply={(cut, info) => void apply(cut, info)}
        />
      )}
    </div>
  );
}

async function errorText(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      return (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {
      return text || `HTTP ${res.status}`;
    }
  } catch {
    return `HTTP ${res.status}`;
  }
}
