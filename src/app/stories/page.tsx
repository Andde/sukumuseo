import { getDocuments, getStories, getPhotos } from "@/lib/data";
import { folderAnchor, groupByFolder, groupDocuments, sortItems } from "@/lib/documentSeries";
import { isObituary } from "@/lib/photoKind";
import { coverMap } from "@/lib/portrait";
import DocumentCard from "@/components/DocumentCard";
import StoryCard from "@/components/StoryCard";

export const metadata = {
  title: "Historia – Timovaaran Hirvosten sukumuseo",
};

export const dynamic = "force-dynamic";

// Total pages of the documents in a folder: "3 sivua".
function pages(items: { pageCount: number }[]): string {
  const n = items.reduce((sum, d) => sum + d.pageCount, 0);
  return `${n} ${n === 1 ? "sivu" : "sivua"}`;
}

export default async function StoriesPage() {
  const [allStories, photos, documents] = await Promise.all([
    getStories(),
    getPhotos(),
    getDocuments(),
  ]);
  // A multi-page document is one card, a single document one card each.
  const sortedDocuments = sortItems(groupDocuments(documents.filter((d) => !isObituary(d))));
  // Documents filed under folders ("kansio"); the rest are listed last.
  const folders = groupByFolder(sortedDocuments);
  const hasFolders = folders.some((f) => f.name);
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
          {hasFolders ? (
            <div className="grid gap-4">
              {folders.map((f) => (
                <details
                  key={f.name ?? "muut"}
                  id={f.name ? folderAnchor(f.name) : "muut-asiakirjat"}
                  open={folders.length <= 4}
                  className="scroll-mt-6 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4"
                >
                  <summary className="cursor-pointer text-lg font-semibold">
                    {f.name ?? "Muut"}
                    <span className="ml-2 text-sm font-normal text-[color:var(--muted)]">
                      {pages(f.items)}
                    </span>
                  </summary>
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {f.items.map((d) => (
                      <DocumentCard
                        key={d.cover.id}
                        photo={d.cover}
                        series={d.series}
                        pageCount={d.pageCount}
                      />
                    ))}
                  </div>
                </details>
              ))}
            </div>
          ) : (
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
          )}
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
