import type { Photo } from "@/lib/types";

// A photo counts as handled in the face tagger once it has face boxes, or once
// someone has opened it there and saved (also when the photo simply has no
// faces to mark, e.g. a landscape or a group seen from behind).
export function isFaceTagged(photo: Photo): boolean {
  return !!photo.faces?.length || !!photo.facesReviewed;
}
