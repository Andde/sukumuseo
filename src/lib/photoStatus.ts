import { hasUnknownPersons } from "@/lib/gallery";
import { isDocument } from "@/lib/photoKind";
import type { Photo } from "@/lib/types";

// A photo counts as handled in the face tagger once it has face boxes, or once
// someone has opened it there and saved (also when the photo simply has no
// faces to mark, e.g. a landscape or a group seen from behind).
// Documents never need faces marked, so they count as handled.
export function isFaceTagged(photo: Photo): boolean {
  return !!photo.faces?.length || !!photo.facesReviewed || isDocument(photo);
}

// Faces marked (or the photo reviewed) but nobody named in it. These photos sit
// in the public "Tuntemattomia henkilöitä" folder until names are added.
export function needsNaming(photo: Photo): boolean {
  return !isDocument(photo) && isFaceTagged(photo) && hasUnknownPersons(photo);
}
