import type { Person, Photo } from "@/lib/types";
import { mediumOf, sized, MEDIUM_WIDTH } from "@/lib/photoUrl";

// Normalized (0..1) region of a photo.
export type Crop = { x: number; y: number; w: number; h: number };

// What to render for a person's portrait: a photo, cropped to their face box
// when one exists.
export type Portrait = { src: string; box?: Crop };

export function faceBoxFor(photo: Photo, personId: string): Crop | undefined {
  const f = photo.faces?.find((x) => x.personId === personId);
  return f ? { x: f.x, y: f.y, w: f.w, h: f.h } : undefined;
}

// Photos a person can be chosen from: the ones they are tagged in.
export function photosOfPerson(photos: Photo[], personId: string): Photo[] {
  return photos.filter(
    (p) =>
      !!p.imageUrl &&
      (p.personIds?.includes(personId) ||
        p.faces?.some((f) => f.personId === personId)),
  );
}

export function portraitOf(
  person: Person,
  photo: Photo | undefined,
): Portrait | undefined {
  if (!photo?.imageUrl) return undefined;
  return { src: mediumOf(photo)!, box: faceBoxFor(photo, person.id) };
}

export function portraitMap(
  persons: Person[],
  photos: Photo[],
): Record<string, Portrait> {
  const byId = new Map(photos.map((p) => [p.id, p]));
  const out: Record<string, Portrait> = {};
  for (const person of persons) {
    if (!person.portraitPhotoId) continue;
    const portrait = portraitOf(person, byId.get(person.portraitPhotoId));
    if (portrait) out[person.id] = portrait;
  }
  return out;
}

export function coverUrl(
  photoId: string | undefined,
  photos: Photo[],
): string | undefined {
  if (!photoId) return undefined;
  return sized(
    photos.find((p) => p.id === photoId)?.imageUrl,
    MEDIUM_WIDTH,
  );
}

export function coverMap(
  items: { id: string; coverPhotoId?: string }[],
  photos: Photo[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const item of items) {
    const url = coverUrl(item.coverPhotoId, photos);
    if (url) out[item.id] = url;
  }
  return out;
}
