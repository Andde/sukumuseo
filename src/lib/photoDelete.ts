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

const without = (ids: string[] | undefined, id: string) => {
  const next = (ids ?? []).filter((x) => x !== id);
  return next.length ? next : undefined;
};

// Removes a photo record and every reference to it (portraits, place covers,
// story covers, the home page hero). The image files stay in storage so that
// "Muutoshistoria" can still bring the photo back.
export async function deletePhotoEverywhere(id: string): Promise<boolean> {
  const photos = await readPhotos();
  if (!photos.some((p) => p.id === id)) return false;
  await writePhotos(photos.filter((p) => p.id !== id));

  const persons = await readPersons();
  if (persons.some((p) => p.photoIds?.includes(id) || p.portraitPhotoId === id)) {
    await writePersons(
      persons.map((p) =>
        p.photoIds?.includes(id) || p.portraitPhotoId === id
          ? {
              ...p,
              photoIds: without(p.photoIds, id),
              portraitPhotoId: p.portraitPhotoId === id ? undefined : p.portraitPhotoId,
            }
          : p,
      ),
    );
  }

  const places = await readPlaces();
  if (places.some((p) => p.photoIds?.includes(id) || p.coverPhotoId === id)) {
    await writePlaces(
      places.map((p) =>
        p.photoIds?.includes(id) || p.coverPhotoId === id
          ? {
              ...p,
              photoIds: without(p.photoIds, id),
              coverPhotoId: p.coverPhotoId === id ? undefined : p.coverPhotoId,
            }
          : p,
      ),
    );
  }

  const stories = await readStories();
  if (stories.some((s) => s.coverPhotoId === id)) {
    await writeStories(
      stories.map((s) =>
        s.coverPhotoId === id ? { ...s, coverPhotoId: undefined } : s,
      ),
    );
  }

  const settings = await readSettings();
  if (settings.heroPhotoId === id) {
    await writeSettings({ ...settings, heroPhotoId: undefined });
  }
  return true;
}
