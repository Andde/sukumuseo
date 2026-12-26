import type { Photo } from "@/lib/types";
import { matchesAll, tokensOf } from "@/lib/search";

// Gallery filters. They live in the URL (?person=&place=&decade=&q=) so a
// filtered view can be shared, and so the photo page can step to the previous
// and next photo of the same selection.
export type GalleryFilter = {
  person?: string;
  place?: string;
  decade?: string; // "1860", or "none" for photos without a year
  q?: string;
};

type Params = Record<string, string | string[] | undefined>;

export function parseFilter(sp: Params): GalleryFilter {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s?.trim() || undefined;
  };
  return {
    person: one("person"),
    place: one("place"),
    decade: one("decade"),
    q: one("q"),
  };
}

export function filterQuery(f: GalleryFilter): string {
  const p = new URLSearchParams();
  for (const k of ["person", "place", "decade", "q"] as const) {
    if (f[k]) p.set(k, f[k]!);
  }
  return p.toString();
}

export const isFiltered = (f: GalleryFilter) => filterQuery(f) !== "";

export const decadeOf = (p: Photo) =>
  p.year ? String(Math.floor(p.year / 10) * 10) : "none";

export const inPhoto = (p: Photo, personId: string) =>
  !!p.personIds?.includes(personId) ||
  !!p.faces?.some((f) => f.personId === personId);

// Value of the person filter that opens the "Tuntemattomia henkilöitä" folder.
export const UNKNOWN_PERSONS = "unknown";

// Photos with nobody identified in them. A photo that went through the face
// tagger and has no faces at all (a landscape, a building) is not a picture of
// unknown people, so it stays in the main gallery.
export const hasUnknownPersons = (p: Photo) =>
  !p.personIds?.length &&
  !p.faces?.some((f) => f.personId) &&
  !(p.facesReviewed && !p.faces?.length);

// Oldest first; photos without a year last.
export function sortGallery(photos: Photo[]): Photo[] {
  return [...photos].sort(
    (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id),
  );
}

export function filterPhotos(photos: Photo[], f: GalleryFilter): Photo[] {
  const tokens = f.q ? tokensOf(f.q) : [];
  // The plain gallery leaves the unknown-persons folder out; any filter or
  // search looks through everything.
  const plain = !isFiltered(f);
  return photos.filter((p) => {
    if (plain && hasUnknownPersons(p)) return false;
    if (f.person === UNKNOWN_PERSONS) {
      if (!hasUnknownPersons(p)) return false;
    } else if (f.person && !inPhoto(p, f.person)) return false;
    if (f.place && p.placeId !== f.place) return false;
    if (f.decade && decadeOf(p) !== f.decade) return false;
    if (
      tokens.length &&
      !matchesAll(
        `${p.title} ${p.description ?? ""} ${(p.tags ?? []).join(" ")}`,
        tokens,
      )
    ) {
      return false;
    }
    return true;
  });
}
