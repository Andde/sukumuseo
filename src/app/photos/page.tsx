import Link from "next/link";
import { getGalleryPhotos, getPersons, getPlaces, getSettings } from "@/lib/data";
import { textsOf } from "@/lib/siteTexts";
import {
  decadeOf,
  filterPhotos,
  filterQuery,
  hasUnknownPersons,
  inPhoto,
  isFiltered,
  parseFilter,
  sortGallery,
  UNKNOWN_PERSONS,
} from "@/lib/gallery";
import GalleryFilters, { type FilterOption } from "@/components/GalleryFilters";
import PhotoCard from "@/components/PhotoCard";

export const metadata = {
  title: "Kuvat – Timovaaran Hirvosten sukumuseo",
};

export const dynamic = "force-dynamic";

const UNKNOWN_LABEL = "Tuntemattomia henkilöitä";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PhotosPage({ searchParams }: PageProps) {
  const filter = parseFilter(await searchParams);
  const [all, persons, places, settings] = await Promise.all([
    getGalleryPhotos(),
    getPersons(),
    getPlaces(),
    getSettings(),
  ]);
  const t = textsOf(settings);
  const sorted = sortGallery(all);
  const photos = filterPhotos(sorted, filter);

  // Filter choices come from the photos themselves, so every option leads to
  // at least one picture.
  const unknownCount = sorted.filter(hasUnknownPersons).length;
  const personOptions: FilterOption[] = [
    ...(unknownCount > 0
      ? [{ value: UNKNOWN_PERSONS, label: UNKNOWN_LABEL, count: unknownCount }]
      : []),
    ...persons
      .map((p) => ({
        value: p.id,
        label: p.fullName + (p.maidenName ? ` (o.s. ${p.maidenName})` : ""),
        count: sorted.filter((ph) => inPhoto(ph, p.id)).length,
      }))
      .filter((o) => o.count > 0)
      .sort((a, b) => a.label.localeCompare(b.label, "fi")),
  ];
  const placeOptions: FilterOption[] = places
    .map((p) => ({
      value: p.id,
      label: p.name,
      count: sorted.filter((ph) => ph.placeId === p.id).length,
    }))
    .filter((o) => o.count > 0)
    .sort((a, b) => a.label.localeCompare(b.label, "fi"));
  const decadeCounts = new Map<string, number>();
  for (const ph of sorted) {
    const d = decadeOf(ph);
    decadeCounts.set(d, (decadeCounts.get(d) ?? 0) + 1);
  }
  const decadeOptions: FilterOption[] = [...decadeCounts]
    .sort(([a], [b]) => (a === "none" ? 1 : b === "none" ? -1 : a.localeCompare(b)))
    .map(([d, count]) => ({
      value: d,
      label: d === "none" ? "Vuosi tuntematon" : `${d}-luku`,
      count,
    }));

  const qs = filterQuery(filter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">{t("photos.title")}</h1>
      <p className="text-[color:var(--muted)] mb-6 max-w-prose">
        {t("photos.intro")}
      </p>

      <GalleryFilters
        filter={filter}
        persons={personOptions}
        places={placeOptions}
        decades={decadeOptions}
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[color:var(--muted)]">
        <span aria-live="polite">
          {isFiltered(filter)
            ? `${photos.length} / ${sorted.length} kuvaa`
            : `${photos.length} kuvaa`}
        </span>
        {unknownCount > 0 && filter.person !== UNKNOWN_PERSONS && (
          <Link
            href={`/photos?person=${UNKNOWN_PERSONS}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] px-3 py-1.5 text-[color:var(--foreground)] hover:border-[color:var(--accent)]"
          >
            <span aria-hidden="true">📁</span>
            {UNKNOWN_LABEL} ({unknownCount})
          </Link>
        )}
        {isFiltered(filter) && (
          <Link
            href="/photos"
            className="text-[color:var(--accent)] hover:underline"
          >
            Tyhjennä suodatus
          </Link>
        )}
      </div>

      {photos.length === 0 ? (
        <p className="italic text-[color:var(--muted)]">
          Ei kuvia näillä valinnoilla.
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {photos.map((p) => (
            <PhotoCard key={p.id} photo={p} query={qs} />
          ))}
        </div>
      )}
    </div>
  );
}
