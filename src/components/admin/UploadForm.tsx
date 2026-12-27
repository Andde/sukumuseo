"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { uploadPhotoFile, type UploadMode } from "@/lib/uploadClient";
import type { KindValue } from "@/lib/photoKind";
import ImageCropModal from "./ImageCropModal";
import WebcamCapture from "./WebcamCapture";

type Option = { id: string; name: string };

export default function UploadForm({
  places,
  mode,
}: {
  places: Option[];
  mode: UploadMode;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [year, setYear] = useState("");
  const [placeId, setPlaceId] = useState("");
  const [newPlaceName, setNewPlaceName] = useState("");
  const [tags, setTags] = useState("");
  const [kind, setKind] = useState<KindValue>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("Valitse kuvatiedosto tai ota kuva kameralla.");
      return;
    }
    const fields: Record<string, string> = {
      title: title.trim(),
      description: description.trim(),
      year: year.trim(),
      placeId,
      newPlaceName: newPlaceName.trim(),
      tags: tags.trim(),
      kind,
    };

    setBusy(true);
    try {
      const id = await uploadPhotoFile(file, fields, mode);
      router.push(`/admin/photos/${id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-2 text-sm">
        <span className="font-medium">Kuva</span>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setCameraOpen(false);
            }}
            className="text-sm"
          />
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            disabled={cameraOpen}
            className="px-3 py-1.5 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)] text-sm disabled:opacity-60"
          >
            📷 Ota kuva kameralla
          </button>
        </div>
        {cameraOpen && (
          <WebcamCapture
            onCapture={(f) => {
              if (fileInputRef.current) fileInputRef.current.value = "";
              setFile(f);
              setCameraOpen(false);
            }}
            onClose={() => setCameraOpen(false)}
          />
        )}
        {previewUrl && !cameraOpen && (
          <div className="grid gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Valitun kuvan esikatselu"
              className="max-h-64 w-auto rounded border border-[color:var(--border)] object-contain"
            />
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[color:var(--muted)]">
                {file?.name}
              </span>
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                className="px-3 py-1 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)] text-sm"
              >
                ✂ Rajaa tai käännä
              </button>
            </div>
          </div>
        )}
      </div>

      {cropOpen && file && (
        <ImageCropModal
          file={file}
          onCancel={() => setCropOpen(false)}
          onApply={(cropped) => {
            setFile(cropped);
            setCropOpen(false);
          }}
        />
      )}

      <label className="grid gap-1 text-sm">
        <span className="font-medium">Otsikko</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="esim. Kesäjuhannus Suomelan pihalla"
          className={inputCls}
        />
      </label>

      <label className="grid gap-1 text-sm">
        <span className="font-medium">Kuvaus</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className={inputCls}
        />
      </label>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Vuosi</span>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="1954"
            className={inputCls}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Paikka</span>
          <select
            value={placeId}
            onChange={(e) => setPlaceId(e.target.value)}
            className={inputCls}
          >
            <option value="">— ei valittu —</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newPlaceName}
            onChange={(e) => setNewPlaceName(e.target.value)}
            placeholder="tai kirjoita uusi paikka"
            className={inputCls}
          />
        </label>
      </div>



      <label className="grid gap-1 text-sm">
        <span className="font-medium">Aiheet (pilkulla erotettuna)</span>
        <input
          type="text"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="häät, kesä, mökki"
          className={inputCls}
        />
      </label>

      <label className="grid gap-1 text-sm">
        <span className="font-medium">Kuvan laji</span>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as KindValue)}
          className="px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm"
        >
          <option value="">Valokuva</option>
          <option value="document">Asiakirja (perhekuntalehti, kirje, lehtileike)</option>
          <option value="obituary">Kuolinilmoitus</option>
        </select>
        <span className="text-xs text-[color:var(--muted)]">
          Asiakirjat ja kuolinilmoitukset näytetään Historia-sivulla eivätkä
          kuvagalleriassa.
        </span>
      </label>

      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white text-sm font-medium disabled:opacity-60"
        >
          {busy ? "Ladataan…" : "Lataa ja merkitse kasvot"}
        </button>
        {busy && (
          <span className="text-xs text-[color:var(--muted)]">
            Kuva tallennetaan…
          </span>
        )}
      </div>
    </form>
  );
}

const inputCls =
  "px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] text-sm focus:outline-none focus:border-[color:var(--accent)]";
