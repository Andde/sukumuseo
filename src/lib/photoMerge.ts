import sharp from "sharp";
import { readImageBytes } from "@/lib/phashServer";
import { deletePhotoEverywhere } from "@/lib/photoDelete";
import {
  readPersons,
  readPhotos,
  readPlaces,
  readSettings,
  readStories,
  writePersons,
  writePhotos,
  writePlaces,
  writeSettings,
  writeStories,
} from "@/lib/storage";
import type { Photo } from "@/lib/types";

const union = (a?: string[], b?: string[]) => {
  const all = [...new Set([...(a ?? []), ...(b ?? [])])];
  return all.length ? all : undefined;
};

// Width / height of a stored picture, for telling whether two copies share
// the same framing (then face boxes carry over).
async function aspectOf(url?: string): Promise<number | undefined> {
  if (!url) return undefined;
  const buf = await readImageBytes(url);
  if (!buf) return undefined;
  try {
    const m = await sharp(buf, { failOn: "none" }).rotate().metadata();
    // metadata() reports the stored size; with EXIF orientation 5-8 the
    // displayed size is swapped.
    const swap = (m.orientation ?? 1) >= 5;
    const w = swap ? m.height : m.width;
    const h = swap ? m.width : m.height;
    return w && h ? w / h : undefined;
  } catch {
    return undefined;
  }
}

// Folds the photo `removeId` into `keepId`: whatever the kept photo lacks
// (title, year, place, people, topics, face boxes) is taken from the other,
// every reference to the other points at the kept one, and the other record
// is deleted. Image files stay in storage, so "Muutoshistoria" can undo it.
export async function mergePhotos(keepId: string, removeId: string): Promise<Photo | undefined> {
  if (keepId === removeId) return undefined;
  const photos = await readPhotos();
  const keep = photos.find((p) => p.id === keepId);
  const drop = photos.find((p) => p.id === removeId);
  if (!keep || !drop) return undefined;

  const merged: Photo = {
    ...keep,
    title: keep.title?.trim() ? keep.title : (drop.title ?? ""),
    description: keep.description ?? drop.description,
    year: keep.year ?? drop.year,
    placeId: keep.placeId ?? drop.placeId,
    personIds: union(keep.personIds, drop.personIds),
    tags: union(keep.tags, drop.tags),
    kind: keep.kind ?? drop.kind,
    folder: keep.folder ?? drop.folder,
    series: keep.series ?? drop.series,
    page: keep.series ? keep.page : (drop.series ? drop.page : undefined),
    notDuplicateOf: union(keep.notDuplicateOf, drop.notDuplicateOf)?.filter(
      (x) => x !== keepId && x !== removeId,
    ),
  };

  // Face boxes only when the kept photo has none and both copies have the same
  // shape (a differently cropped copy would put the boxes in the wrong place).
  if (!keep.faces?.length && drop.faces?.length) {
    const [a, b] = await Promise.all([aspectOf(keep.imageUrl), aspectOf(drop.imageUrl)]);
    if (a && b && Math.abs(a / b - 1) < 0.02) {
      merged.faces = drop.faces;
      merged.facesReviewed = keep.facesReviewed || drop.facesReviewed || undefined;
    }
  }
  if (!merged.faces?.length && (keep.noPeople || drop.noPeople) && !merged.personIds?.length) {
    merged.noPeople = true;
  }

  await writePhotos(photos.map((p) => (p.id === keepId ? merged : p)));

  // Point references at the kept photo, then delete the other one.
  const swap = (ids: string[] | undefined) =>
    ids?.includes(removeId) ? union(ids.filter((x) => x !== removeId), [keepId]) : ids;
  const persons = await readPersons();
  if (persons.some((p) => p.photoIds?.includes(removeId) || p.portraitPhotoId === removeId)) {
    await writePersons(
      persons.map((p) => ({
        ...p,
        photoIds: swap(p.photoIds),
        portraitPhotoId: p.portraitPhotoId === removeId ? keepId : p.portraitPhotoId,
      })),
    );
  }
  const places = await readPlaces();
  if (places.some((p) => p.photoIds?.includes(removeId) || p.coverPhotoId === removeId)) {
    await writePlaces(
      places.map((p) => ({
        ...p,
        photoIds: swap(p.photoIds),
        coverPhotoId: p.coverPhotoId === removeId ? keepId : p.coverPhotoId,
      })),
    );
  }
  const stories = await readStories();
  if (stories.some((s) => s.coverPhotoId === removeId)) {
    await writeStories(
      stories.map((s) => (s.coverPhotoId === removeId ? { ...s, coverPhotoId: keepId } : s)),
    );
  }
  const settings = await readSettings();
  if (settings.heroPhotoId === removeId) {
    await writeSettings({ ...settings, heroPhotoId: keepId });
  }

  await deletePhotoEverywhere(removeId);
  return merged;
}
