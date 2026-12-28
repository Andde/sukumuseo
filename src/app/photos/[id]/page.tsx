import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getDocuments,
  getGalleryPhotos,
  getPhotoById,
  getPersonById,
  getPersons,
  getPlaceById,
} from "@/lib/data";
import {
  filterPhotos,
  filterQuery,
  parseFilter,
  sortGallery,
} from "@/lib/gallery";
import { isDocument, kindLabel } from "@/lib/photoKind";
import { mediumOf } from "@/lib/photoUrl";
import { photoAlt, seriesLabel } from "@/lib/photoTitle";
import { folderAnchor, hasSeries, pagesOf } from "@/lib/documentSeries";
import { thumbOf } from "@/lib/photoUrl";
import { toSearchPersons } from "@/lib/searchPersons";
import Breadcrumbs from "@/components/Breadcrumbs";
import PhotoPlaceholder from "@/components/PhotoPlaceholder";
import SuggestButton from "@/components/SuggestButton";
import ZoomableImage from "@/components/ZoomableImage";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const photo = await getPhotoById((await params).id);
  if (!photo) return { title: "Kuvaa ei löytynyt – Timovaaran Hirvosten sukumuseo" };
  const description =
    photo.description ||
    [photo.year, kindLabel(photo)]
      .filter(Boolean)
      .join(" · ");
  return {
    title: `${photo.title || seriesLabel(photo) || kindLabel(photo)} – Timovaaran Hirvosten sukumuseo`,
    description,
    openGraph: { title: photo.title || seriesLabel(photo) || kindLabel(photo), description },
  };
}

export default async function PhotoPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const filter = parseFilter(await searchParams);
  const photo = await getPhotoById(id);
  if (!photo) notFound();

  const place = photo.placeId ? await getPlaceById(photo.placeId) : undefined;
  const people = (
    await Promise.all((photo.personIds ?? []).map((pid) => getPersonById(pid)))
  ).filter(Boolean);

  const doc = isDocument(photo);
  // Pages of the same multi-page document, in order.
  const seriesPages =
    doc && hasSeries(photo) ? pagesOf(photo, await getDocuments()) : [];
  const pageIdx = seriesPages.findIndex((p) => p.id === photo.id);
  const prevPage = pageIdx > 0 ? seriesPages[pageIdx - 1] : undefined;
  const nextPage =
    pageIdx >= 0 && pageIdx < seriesPages.length - 1 ? seriesPages[pageIdx + 1] : undefined;
  // A page of a multi-page document shows no name next to the picture: its
  // place in the document ("Sivu 2 / 12") is what matters.
  const heading = seriesPages.length ? "" : photo.title;

  // Names for the tagged faces (a face may belong to someone not listed in
  // personIds).
  const known = new Map(people.flatMap((p) => (p ? [[p.id, p.fullName] as const] : [])));
  const faces = [];
  for (const f of photo.faces ?? []) {
    if (!f.personId) continue;
    let name = known.get(f.personId);
    if (!name) {
      name = (await getPersonById(f.personId))?.fullName;
      if (name) known.set(f.personId, name);
    }
    if (name) faces.push({ x: f.x, y: f.y, w: f.w, h: f.h, personId: f.personId, name });
  }

  // Face boxes nobody has named: a visitor may propose who they are.
  const unknownFaces = doc
    ? []
    : (photo.faces ?? [])
        .filter((f) => !f.personId)
        .map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h }));

  // Previous / next within the gallery selection the visitor came from (the
  // whole gallery when the photo is not part of it).
  let prev, next, position, total;
  let qs = filterQuery(filter);
  if (!doc) {
    const everything = sortGallery(await getGalleryPhotos());
    let list = filterPhotos(everything, filter);
    if (!list.some((p) => p.id === photo.id)) {
      list = everything;
      qs = "";
    }
    const i = list.findIndex((p) => p.id === photo.id);
    prev = i > 0 ? list[i - 1] : undefined;
    next = i >= 0 && i < list.length - 1 ? list[i + 1] : undefined;
    position = i + 1;
    total = list.length;
  }
  const hrefOf = (pid: string) => `/photos/${pid}${qs ? `?${qs}` : ""}`;
  const subtitle = [photo.year, place?.name].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
      <Breadcrumbs
        items={[
          doc
            ? { label: "Historia", href: "/stories" }
            : { label: "Kuvat", href: qs ? `/photos?${qs}` : "/photos" },
          ...(doc && photo.folder?.trim()
            ? [{ label: photo.folder.trim(), href: `/stories#${folderAnchor(photo.folder)}` }]
            : []),
          { label: photo.title || seriesLabel(photo) || (doc ? kindLabel(photo) : "Kuva") },
        ]}
      />

      <header className="mt-4">
        {heading ? (
          <h1 className="text-2xl md:text-3xl font-bold">{heading}</h1>
        ) : (
          <h1 className="sr-only">{seriesLabel(photo) || kindLabel(photo)}</h1>
        )}
        {seriesPages.length > 1 && (
          <p className="text-2xl md:text-3xl font-bold">
            Sivu {pageIdx + 1} / {seriesPages.length}
          </p>
        )}
        {subtitle && (
          <p className="mt-1 text-lg text-[color:var(--muted)]">{subtitle}</p>
        )}
      </header>

      {position && total && total > 1 && (
        <nav
          aria-label="Kuvien selaus"
          className="mt-4 flex items-center justify-between gap-3 text-sm"
        >
          {prev ? (
            <Link
              href={hrefOf(prev.id)}
              className="text-[color:var(--accent)] hover:underline py-1"
            >
              ← Edellinen
            </Link>
          ) : (
            <span />
          )}
          <span className="text-[color:var(--muted)]">
            {position} / {total}
          </span>
          {next ? (
            <Link
              href={hrefOf(next.id)}
              className="text-[color:var(--accent)] hover:underline py-1"
            >
              Seuraava →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}

      {seriesPages.length > 1 && (
        <nav aria-label="Asiakirjan sivut" className="mt-4 grid gap-3">
          <div className="flex items-center justify-between gap-3 text-sm">
            {prevPage ? (
              <Link
                href={`/photos/${prevPage.id}`}
                className="text-[color:var(--accent)] hover:underline py-1"
              >
                ← Edellinen sivu
              </Link>
            ) : (
              <span />
            )}
            {nextPage ? (
              <Link
                href={`/photos/${nextPage.id}`}
                className="text-[color:var(--accent)] hover:underline py-1"
              >
                Seuraava sivu →
              </Link>
            ) : (
              <span />
            )}
          </div>
          <ul className="flex flex-wrap gap-2">
            {seriesPages.map((p, i) => (
              <li key={p.id}>
                <Link
                  href={`/photos/${p.id}`}
                  aria-label={`Sivu ${i + 1}`}
                  aria-current={p.id === photo.id ? "page" : undefined}
                  className={`block w-14 overflow-hidden rounded border text-center text-xs ${
                    p.id === photo.id
                      ? "border-[color:var(--accent)] ring-2 ring-[color:var(--accent)]"
                      : "border-[color:var(--border)] hover:border-[color:var(--accent)]"
                  }`}
                >
                  {p.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbOf(p)}
                      alt=""
                      loading="lazy"
                      className="aspect-[3/4] w-full object-cover object-top"
                    />
                  )}
                  <span className="block py-0.5">{i + 1}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        <div>
          {photo.imageUrl ? (
            <ZoomableImage
              src={mediumOf(photo)!}
              fullSrc={photo.imageUrl}
              alt={photoAlt(photo)}
              faces={faces}
              unknownFaces={unknownFaces}
              suggest={
                !doc
                  ? {
                      photoId: photo.id,
                      label: photo.title || "Kuva",
                      persons: toSearchPersons(await getPersons()),
                    }
                  : undefined
              }
              hint={doc ? "Suurenna ja lue" : "Suurenna"}
            />
          ) : (
            <PhotoPlaceholder label={photo.title || undefined} aspect="landscape" />
          )}
        </div>

        <div className="md:sticky md:top-6">
          {photo.description && (
            <p className="leading-relaxed whitespace-pre-line max-w-prose">
              {photo.description}
            </p>
          )}

          <dl
            className={`grid grid-cols-[auto_1fr] gap-y-2 gap-x-4 text-sm ${
              photo.description ? "mt-5" : ""
            }`}
          >
            {place && (
              <>
                <dt className="text-[color:var(--muted)]">Paikka</dt>
                <dd>
                  <Link
                    href={`/places/${place.id}`}
                    className="text-[color:var(--accent)] hover:underline"
                  >
                    {place.name}
                  </Link>
                </dd>
              </>
            )}
            {photo.tags && photo.tags.length > 0 && (
              <>
                <dt className="text-[color:var(--muted)]">Aiheet</dt>
                <dd>{photo.tags.join(", ")}</dd>
              </>
            )}
          </dl>

          {people.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold mb-3">
                {doc ? "Asiakirjassa mainitut" : "Kuvassa"}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {people.map((p) =>
                  p ? (
                    <li key={p.id}>
                      <Link
                        href={`/persons/${p.id}`}
                        className="inline-block px-3 py-1.5 rounded-full border border-[color:var(--border)] text-sm hover:border-[color:var(--accent)] hover:text-[color:var(--accent)]"
                      >
                        {p.fullName}
                      </Link>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          )}

          <div className="mt-8">
            <SuggestButton
              targetType="photo"
              targetId={photo.id}
              targetLabel={photo.title || "Kuva"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
