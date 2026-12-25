import type { Photo } from "@/lib/types";

// Documents (family sheets, letters, clippings, ...) are images too, but they
// belong on the History page, not in the photo gallery. Older family-sheet
// uploads were only tagged, so the tag counts as well.
export const DOCUMENT_TAG = "lähdeasiakirja";

export function isDocument(photo: Photo): boolean {
  return photo.kind === "document" || !!photo.tags?.includes(DOCUMENT_TAG);
}
