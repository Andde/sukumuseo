import type {
  Person,
  Photo,
  Place,
  Story,
  FamilyBranch,
  SiteSettings,
} from "@/lib/types";
import { isDocument } from "@/lib/photoKind";
import { maskPerson } from "@/lib/privacy";
import {
  readForPages,
  readPersonsWithFaces,
} from "@/lib/storage";

// Page reads come from a shared cache that every write invalidates (see
// storage.ts); face embeddings are not part of it.
const readPersons = () => readForPages("persons");
const readPhotos = () => readForPages("photos");
const readPlaces = () => readForPages("places");
const readStories = () => readForPages("stories");
const readBranches = () => readForPages("branches");
const readSettings = async (): Promise<SiteSettings> => {
  try {
    return await readForPages("settings");
  } catch {
    return {};
  }
};

// With the face embeddings; only the face tagger needs these.
export const getPersonsWithFaces = readPersonsWithFaces;

// All read helpers are async. Pages that show data must opt out of static
// rendering (`export const dynamic = "force-dynamic"`); the shared cache keeps
// them fast and edits invalidate it immediately.

// Public getters: people presumed to be alive only show their birth year (see
// privacy.ts). The admin area needs the real dates and uses getPersonsFull.
export async function getPersons(): Promise<Person[]> {
  return (await readPersons()).map((p) => maskPerson(p));
}

export async function getPersonsFull(): Promise<Person[]> {
  return readPersons();
}

export async function getPersonById(id: string): Promise<Person | undefined> {
  const p = (await readPersons()).find((x) => x.id === id);
  return p ? maskPerson(p) : undefined;
}

export async function getPhotos(): Promise<Photo[]> {
  return readPhotos();
}

export async function getPhotoById(id: string): Promise<Photo | undefined> {
  return (await readPhotos()).find((p) => p.id === id);
}

// Photos for the public gallery: documents are left out.
export async function getGalleryPhotos(): Promise<Photo[]> {
  return (await readPhotos()).filter((p) => !isDocument(p));
}

export async function getDocuments(): Promise<Photo[]> {
  return (await readPhotos()).filter((p) => isDocument(p) && !!p.imageUrl);
}

export async function getPhotosByPerson(personId: string): Promise<Photo[]> {
  return (await readPhotos()).filter(
    (p) => !isDocument(p) && p.personIds?.includes(personId),
  );
}

export async function getDocumentsByPerson(personId: string): Promise<Photo[]> {
  return (await getDocuments()).filter((p) => p.personIds?.includes(personId));
}

export async function getPhotosByPlace(placeId: string): Promise<Photo[]> {
  return (await readPhotos()).filter(
    (p) => !isDocument(p) && p.placeId === placeId,
  );
}

export async function getDocumentsByPlace(placeId: string): Promise<Photo[]> {
  return (await getDocuments()).filter((p) => p.placeId === placeId);
}

export async function getPlaces(): Promise<Place[]> {
  return readPlaces();
}

export async function getPlaceById(id: string): Promise<Place | undefined> {
  return (await readPlaces()).find((p) => p.id === id);
}

export async function getStories(): Promise<Story[]> {
  return readStories();
}

export async function getStoryBySlug(slug: string): Promise<Story | undefined> {
  return (await readStories()).find((s) => s.slug === slug);
}

export async function getBranches(): Promise<FamilyBranch[]> {
  return readBranches();
}

export async function getBranchById(
  id: string,
): Promise<FamilyBranch | undefined> {
  return (await readBranches()).find((b) => b.id === id);
}

export async function getPersonsByBranch(branchId: string): Promise<Person[]> {
  return (await readPersons())
    .filter((p) => p.familyBranchId === branchId)
    .map((p) => maskPerson(p));
}

export async function getRecentPhotos(limit = 4): Promise<Photo[]> {
  return (await readPhotos())
    .filter((p) => !isDocument(p))
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, limit);
}

export async function getFeaturedPersons(limit = 4): Promise<Person[]> {
  return (await readPersons()).slice(0, limit).map((p) => maskPerson(p));
}

export async function getSettings(): Promise<SiteSettings> {
  return readSettings();
}

export { formatLifeSpan } from "@/lib/format";
