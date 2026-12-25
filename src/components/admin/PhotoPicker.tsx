"use client";

import type { Crop } from "@/lib/portrait";
import { sized, THUMB_WIDTH } from "@/lib/photoUrl";
import PhotoCrop from "@/components/PhotoCrop";

// A photo offered for selection. `box` (a person's face) makes the thumbnail
// show the actual portrait crop.
export type PickerPhoto = {
  id: string;
  title: string;
  imageUrl: string;
  box?: Crop;
};

export default function PhotoPicker({
  label,
  hint,
  photos,
  value,
  onChange,
  emptyText = "Ei valittavia kuvia.",
}: {
  label: string;
  hint?: string;
  photos: PickerPhoto[];
  value: string;
  onChange: (id: string) => void;
  emptyText?: string;
}) {
  const selected = photos.find((p) => p.id === value);
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="font-medium">{label}</legend>
      {hint && <p className="text-xs text-[color:var(--muted)]">{hint}</p>}

      {photos.length === 0 ? (
        <p className="text-[color:var(--muted)] italic">{emptyText}</p>
      ) : (
        <>
          <p className="text-xs text-[color:var(--muted)]">
            Valittu: {selected ? selected.title : "ei kuvaa"}
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="ml-3 text-red-600 hover:underline"
              >
                poista valinta
              </button>
            )}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-72 overflow-y-auto p-1 items-start">
            {photos.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => onChange(p.id)}
                aria-pressed={p.id === value}
                title={p.title}
                className={`overflow-hidden rounded-md border-2 transition-colors ${
                  p.id === value
                    ? "border-[color:var(--accent)]"
                    : "border-transparent hover:border-[color:var(--border)]"
                }`}
              >
                <PhotoCrop
                  src={sized(p.imageUrl, THUMB_WIDTH)}
                  box={p.box}
                  alt={p.title}
                  aspect={p.box ? 3 / 4 : 1}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </fieldset>
  );
}
