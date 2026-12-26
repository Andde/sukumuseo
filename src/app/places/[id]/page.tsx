import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getPlaceById,
  getPersonById,
  getPhotoById,
  getDocumentsByPlace,
  getPhotosByPlace,
} from "@/lib/data";
import PlaceLocation from "@/components/PlaceLocation";
import SuggestButton from "@/components/SuggestButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import { mediumOf } from "@/lib/photoUrl";
import CoverImage from "@/components/CoverImage";
import DocumentCard from "@/components/DocumentCard";
import PhotoCard from "@/components/PhotoCard";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const place = await getPlaceById((await params).id);
  if (!place) return { title: "Paikkaa ei löytynyt – Timovaaran Hirvosten sukumuseo" };
  const description =
    place.description?.slice(0, 160) ||
    [place.municipality, "Paikka Timovaaran Hirvosten suvun historiassa"]
      .filter(Boolean)
      .join(" · ");
  return {
    title: `${place.name} – Timovaaran Hirvosten sukumuseo`,
    description,
    openGraph: { title: place.name, description },
  };
}

export default async function PlacePage({ params }: PageProps) {
  const { id } = await params;
  const place = await getPlaceById(id);
  if (!place) notFound();

  const cover = place.coverPhotoId
    ? mediumOf((await getPhotoById(place.coverPhotoId)) ?? {})
    : undefined;

  const [people, photos, documents] = await Promise.all([
    Promise.all(
      (place.personIds ?? []).map((pid) => getPersonById(pid)),
    ).then((rs) => rs.filter(Boolean)),
    getPhotosByPlace(place.id),
    getDocumentsByPlace(place.id),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs
        items={[{ label: "Paikat", href: "/places" }, { label: place.name }]}
      />

      <h1 className="text-3xl font-bold mt-4">{place.name}</h1>
      {place.municipality && (
        <p className="text-[color:var(--muted)] mt-1">{place.municipality}</p>
      )}
      <div className="mt-3">
        <SuggestButton
          targetType="place"
          targetId={place.id}
          targetLabel={place.name}
        />
      </div>

      {cover && (
        <CoverImage
          src={cover}
          alt={place.name}
          aspect="aspect-[21/9]"
          className="mt-6 rounded-md border border-[color:var(--border)]"
        />
      )}

      {place.lat != null && place.lng != null && (
        <div className="mt-6">
          <PlaceLocation lat={place.lat} lng={place.lng} name={place.name} />
        </div>
      )}

      {place.description && (
        <p className="mt-6 leading-relaxed max-w-3xl">{place.description}</p>
      )}

      {place.lat && place.lng && (
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Koordinaatit: {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
        </p>
      )}

      {people.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">Paikkaan liittyvät henkilöt</h2>
          <ul className="flex flex-wrap gap-2">
            {people.map((p) =>
              p ? (
                <li key={p.id}>
                  <Link
                    href={`/persons/${p.id}`}
                    className="px-3 py-1 rounded-full border border-[color:var(--border)] text-sm hover:border-[color:var(--accent)] hover:text-[color:var(--accent)]"
                  >
                    {p.fullName}
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        </section>
      )}

      {documents.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">Asiakirjat</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {documents.map((d) => (
              <DocumentCard key={d.id} photo={d} />
            ))}
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">Kuvat</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {photos.map((p) => (
              <PhotoCard key={p.id} photo={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
