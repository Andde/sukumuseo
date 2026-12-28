import { getDocuments, getStories, getPhotos } from "@/lib/data";
import { groupDocuments, sortItems } from "@/lib/documentSeries";
import { isObituary } from "@/lib/photoKind";
import { coverMap } from "@/lib/portrait";
import DocumentCard from "@/components/DocumentCard";
import StoryCard from "@/components/StoryCard";

export const metadata = {
  title: "Historia – Timovaaran Hirvosten sukumuseo",
};

export const dynamic = "force-dynamic";

export default async function StoriesPage() {
  const [allStories, photos, documents] = await Promise.all([
    getStories(),
    getPhotos(),
    getDocuments(),
  ]);
  // A multi-page document is one card, a single document one card each.
  const sortedDocuments = sortItems(groupDocuments(documents.filter((d) => !isObituary(d))));
  const obituaries = sortItems(groupDocuments(documents.filter(isObituary)));
  const stories = [...allStories].sort(
    (a, b) => (a.yearFrom ?? 0) - (b.yearFrom ?? 0),
  );
  const covers = coverMap(stories, photos);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">Suvun historia</h1>
      <p className="text-[color:var(--muted)] mb-8">
        Tarinoita ja artikkeleita suvun vaiheista aikakausien läpi.
      </p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} cover={covers[s.id]} />
        ))}
      </div>

      {sortedDocuments.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-semibold mb-2">Asiakirjat ja lähteet</h2>
          <p className="text-[color:var(--muted)] mb-6">
            Perhekuntalehtiä, kirjeitä, lehtileikkeitä ja muita alkuperäisiä
            asiakirjoja, joihin suvun tiedot perustuvat.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {sortedDocuments.map((d) => (
              <DocumentCard
                key={d.cover.id}
                photo={d.cover}
                series={d.series}
                pageCount={d.pageCount}
              />
            ))}
          </div>
        </section>
      )}

      {obituaries.length > 0 && (
        <section id="kuolinilmoitukset" className="mt-14 scroll-mt-6">
          <h2 className="text-2xl font-semibold mb-2">Kuolinilmoitukset</h2>
          <p className="text-[color:var(--muted)] mb-6">
            Lehdissä julkaistuja ja muita kuolinilmoituksia suvun jäsenistä.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {obituaries.map((d) => (
              <DocumentCard
                key={d.cover.id}
                photo={d.cover}
                series={d.series}
                pageCount={d.pageCount}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
