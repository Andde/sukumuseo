import Link from "next/link";
import {
  getFeaturedPersons,
  getPersons,
  getPhotos,
  getRecentPhotos,
  getSettings,
} from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import { coverUrl, portraitMap } from "@/lib/portrait";
import CoverImage from "@/components/CoverImage";
import PersonCard from "@/components/PersonCard";
import PersonSearch from "@/components/PersonSearch";
import PhotoCard from "@/components/PhotoCard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [persons, everyone, photos, allPhotos, settings] = await Promise.all([
    getFeaturedPersons(4),
    getPersons(),
    getRecentPhotos(4),
    getPhotos(),
    getSettings(),
  ]);
  const portraits = portraitMap(persons, allPhotos);
  const hero = coverUrl(settings.heroPhotoId, allPhotos);
  const searchList = everyone.map((p) => ({
    id: p.id,
    name: p.fullName,
    detail: [p.maidenName ? formatMaidenName(p) : "", formatLifeSpan(p)]
      .filter(Boolean)
      .join(" · "),
  }));

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[color:var(--border)] bg-[color:var(--card)]">
        <div
          className={`mx-auto max-w-6xl px-4 py-10 md:py-14 grid gap-8 items-center ${
            hero ? "md:grid-cols-2" : ""
          }`}
        >
          <div className={hero ? "" : "max-w-2xl"}>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-[color:var(--accent)] leading-tight">
              Suvun tarinat, kasvot ja juuret
            </h1>
            <p className="mt-4 text-lg leading-relaxed">
              Tervetuloa suvun digitaaliseen museoon. Täältä löydät henkilöiden
              tarinat, vanhat valokuvat, paikat ja historian — matkalta 1800-luvun
              Karjalan tiloilta nykypäivään.
            </p>
            <div className="mt-6">
              <PersonSearch persons={searchList} />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/tree"
                className="px-5 py-2.5 rounded-md bg-[color:var(--accent)] text-white hover:opacity-90"
              >
                Tutki sukupuuta
              </Link>
              <Link
                href="/photos"
                className="text-[color:var(--accent)] hover:underline"
              >
                Katso kuvia
              </Link>
              <Link
                href="/stories"
                className="text-[color:var(--accent)] hover:underline"
              >
                Lue historiaa
              </Link>
              <a
                href="https://www.geni.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[color:var(--muted)] hover:underline"
              >
                Geni ↗
              </a>
            </div>
          </div>
          {hero && (
            <div>
              <CoverImage
                src={hero}
                alt="Timovaaran Hirvosten sukumuseo"
                aspect="aspect-[4/3]"
                className="rounded-md border border-[color:var(--border)]"
              />
            </div>
          )}
        </div>
      </section>

      {/* Viimeksi lisätyt henkilöt */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-baseline justify-between mb-6">
          <h2 className="text-2xl font-semibold">Henkilöitä</h2>
          <Link
            href="/persons"
            className="text-sm text-[color:var(--accent)] hover:underline"
          >
            Kaikki henkilöt →
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {persons.map((p) => (
            <PersonCard key={p.id} person={p} portrait={portraits[p.id]} />
          ))}
        </div>
      </section>

      {/* Viimeksi lisätyt kuvat */}
      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="flex items-baseline justify-between mb-6">
          <h2 className="text-2xl font-semibold">Kuvia</h2>
          <Link
            href="/photos"
            className="text-sm text-[color:var(--accent)] hover:underline"
          >
            Koko galleria →
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {photos.map((p) => (
            <PhotoCard key={p.id} photo={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
