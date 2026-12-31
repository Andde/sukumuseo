import { getPlaces, getPhotos, getSettings } from "@/lib/data";
import { textsOf } from "@/lib/siteTexts";
import { coverMap } from "@/lib/portrait";
import PlaceCard from "@/components/PlaceCard";
import PlacesMap from "@/components/PlacesMap";

export const metadata = {
  title: "Paikat – Timovaaran Hirvosten sukumuseo",
};

export const dynamic = "force-dynamic";

export default async function PlacesPage() {
  const [places, photos, settings] = await Promise.all([getPlaces(), getPhotos(), getSettings()]);
  const t = textsOf(settings);
  const covers = coverMap(places, photos);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">{t("places.title")}</h1>
      <p className="text-[color:var(--muted)] mb-8">
        {t("places.intro")}
      </p>
      <PlacesMap
        markers={places
          .filter((p) => p.lat != null && p.lng != null)
          .map((p) => ({
            id: p.id,
            lat: p.lat!,
            lng: p.lng!,
            title: p.name,
            subtitle: p.municipality,
            href: `/places/${p.id}`,
          }))}
        missing={places.filter((p) => p.lat == null || p.lng == null).length}
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {places.map((p) => (
          <PlaceCard key={p.id} place={p} cover={covers[p.id]} />
        ))}
      </div>
    </div>
  );
}
