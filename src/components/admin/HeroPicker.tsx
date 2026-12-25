"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import PhotoPicker, { type PickerPhoto } from "./PhotoPicker";

// Chooses the photo shown as the home page hero image.
export default function HeroPicker({
  photos,
  initial,
}: {
  photos: PickerPhoto[];
  initial: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroPhotoId: value }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <PhotoPicker
        label="Etusivun kuva"
        hint="Kuva näkyy etusivun yläosassa."
        photos={photos}
        value={value}
        onChange={(id) => {
          setValue(id);
          setSaved(false);
        }}
        emptyText="Lataa ensin valokuvia."
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={busy || value === initial}
          className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white text-sm disabled:opacity-60"
        >
          {busy ? "Tallennetaan…" : "Tallenna etusivun kuva"}
        </button>
        {saved && <span className="text-sm text-green-600">Tallennettu ✓</span>}
        {error && (
          <span className="text-sm text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
