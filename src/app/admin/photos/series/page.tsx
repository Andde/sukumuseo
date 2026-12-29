import Link from "next/link";
import SeriesManager, { FolderManager, type ManagedSeries } from "@/components/admin/SeriesManager";
import SeriesSuggestions from "@/components/admin/SeriesSuggestions";
import { byPage, folderNames, seriesKey } from "@/lib/documentSeries";
import { groupNumbered, numberedName } from "@/lib/numbered";
import { readPhotos } from "@/lib/storage";
import { thumbOf } from "@/lib/photoUrl";
import type { Photo } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Monisivuiset asiakirjat · Ylläpito" };

export default async function SeriesPage() {
  const all = await readPhotos();
  const folders = folderNames(all);
  // Photos that are not yet part of a document but are named alike with a
  // running number: probably pages that were uploaded one by one.
  const suggestions = groupNumbered(
    all.filter((p) => p.imageUrl && !seriesKey(p.series)),
    numberedName,
  ).map((g) => ({
    key: g.prefix,
    prefix: g.prefix,
    pages: g.members.map((m) => ({ id: m.item.id, n: m.n, thumb: thumbOf(m.item) ?? "" })),
  }));
  const photos = all.filter((p) => seriesKey(p.series) && p.imageUrl);
  const groups = new Map<string, Photo[]>();
  for (const p of photos) {
    const key = seriesKey(p.series);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const list = [...groups.values()]
    .map((pages) => pages.sort(byPage))
    .sort((a, b) => a[0].series!.localeCompare(b[0].series!, "fi"));

  const managed: ManagedSeries[] = list.map((pages) => ({
    name: pages[0].series!.trim(),
    folder: pages.find((p) => p.folder)?.folder?.trim() ?? "",
    pages: pages.map((p) => ({ id: p.id, page: p.page, thumb: thumbOf(p) ?? "" })),
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/admin/photos" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Kuviin
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Monisivuiset asiakirjat</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Asiakirjat, jotka koostuvat useammasta sivusta. Valitse sivuja ruksilla (myös eri
        asiakirjoista) ja siirrä ne toiseen tai uuteen asiakirjaan, tai irrota ne yksittäisiksi.
        Nuolilla vaihdat sivujen järjestystä ja &quot;Yhdistä toiseen&quot; liittää koko asiakirjan
        toisen loppuun.
      </p>

      {suggestions.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">Ehdotetut asiakirjat nimien perusteella</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Näiden kuvien nimi tai tiedostonimi alkaa samalla tavalla ja päättyy juoksevaan numeroon, mutta ne eivät ole vielä
            yhtenä asiakirjana. Tarkista nimi ja luo asiakirja. Mitään ei muuteta ennen kuin
            painat nappia.
          </p>
          <SeriesSuggestions suggestions={suggestions} folders={folders} />
        </section>
      )}

      {list.length === 0 ? (
        <p className="mt-6 text-[color:var(--muted)]">
          Monisivuisia asiakirjoja ei ole vielä. Lisää asiakirjakuvalle nimi ja sivunumero
          latauksessa tai kuvan tiedoissa.
        </p>
      ) : (
        <SeriesManager series={managed} folders={folders} />
      )}
      <FolderManager folders={folders} />
    </div>
  );
}
