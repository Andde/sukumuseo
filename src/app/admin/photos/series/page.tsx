import Link from "next/link";
import SeriesRename from "@/components/admin/SeriesRename";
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/admin/photos" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Kuviin
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Monisivuiset asiakirjat</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Asiakirjat, jotka koostuvat useammasta sivusta. Sivun numeron ja asiakirjan
        voi vaihtaa kuvan omalla sivulla (&quot;Kuvan tiedot&quot;). Jos nimeät asiakirjan
        toisen asiakirjan nimellä, ne yhdistyvät.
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
        <ul className="mt-6 grid gap-4">
          {list.map((pages) => (
            <li
              key={seriesKey(pages[0].series)}
              className="grid gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3"
            >
              <SeriesRename
                name={pages[0].series!.trim()}
                folder={pages.find((p) => p.folder)?.folder?.trim() ?? ""}
                folders={folders}
              />
              <p className="text-xs text-[color:var(--muted)]">{pages.length} sivua</p>
              <ul className="flex flex-wrap gap-2">
                {pages.map((p, i) => (
                  <li key={p.id}>
                    <Link
                      href={`/admin/photos/${p.id}`}
                      className="block w-20 overflow-hidden rounded border border-[color:var(--border)] text-center text-xs hover:border-[color:var(--accent)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbOf(p)}
                        alt=""
                        loading="lazy"
                        className="aspect-[3/4] w-full object-cover object-top"
                      />
                      <span className="block py-0.5">
                        {p.page ? `s. ${p.page}` : `(${i + 1}, ei numeroa)`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
