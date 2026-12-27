import type { Photo } from "@/lib/types";

// Documents (family sheets, letters, clippings, ...) are images too, but they
// belong on the History page, not in the photo gallery. Older family-sheet
// uploads were only tagged, so the tag counts as well.
export const DOCUMENT_TAG = "lähdeasiakirja";

// Death notices are documents too (kept out of the gallery, no faces to mark),
// but they get their own section.
export function isObituary(photo: Photo): boolean {
  return photo.kind === "obituary";
}

export function isDocument(photo: Photo): boolean {
  return (
    photo.kind === "document" ||
    isObituary(photo) ||
    !!photo.tags?.includes(DOCUMENT_TAG)
  );
}

// Value of the kind field in forms and APIs: "", "document" or "obituary".
export type KindValue = "" | "document" | "obituary";

export const kindOf = (photo: Photo): KindValue =>
  isObituary(photo) ? "obituary" : isDocument(photo) ? "document" : "";

export const kindLabel = (photo: Photo): string =>
  isObituary(photo) ? "Kuolinilmoitus" : isDocument(photo) ? "Asiakirja" : "Valokuva";
