import Link from "next/link";
import {
  getDocuments,
  getGalleryPhotos,
  getPersons,
  getPlaces,
  getStories,
} from "@/lib/data";
import { yearOf } from "@/lib/format";
import { thumbOf } from "@/lib/photoUrl";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Aikajana – Timovaaran Hirvosten sukumuseo",
  description: "Suvun syntymät, kuolemat, kuvat, asiakirjat ja tarinat vuosien mukaan.",
};

type Kind = "birth" | "death" | "photo" | "document" | "story";
type Event = {
  year: number;
  kind: Kind;
  title: string;
  href: string;
  note?: string;
  thumb?: string;
};

const KINDS: { kind: Kind; label: string; plural: string }[] = [
  { kind: "birth", label: "Syntyi", plural: "Syntymät" },
  { kind: "death", label: "Kuoli", plural: "Kuolemat" },
  { kind: "photo", label: "Kuva", plural: "Kuvat" },
  { kind: "document", label: "Asiakirja", plural: "Asiakirjat" },
  { kind: "story", label: "Tarina", plural: "Tarinat" },
];
const ORDER = Object.fromEntries(KINDS.map((k, i) => [k.kind, i])) as Record<Kind, number>;

type PageProps = { searchParams: Promise<{ show?: string }> };

export default async function TimelinePage({ searchParams }: PageProps) {
  const { show } = await searchParams;
  const [persons, photos, documents, stories, places] = await Promise.all([
    getPersons(),
    getGalleryPhotos(),
    getDocuments(),
    getStories(),
    getPlaces(),
  ]);
  const placeName = new Map(places.map((p) => [p.id, p.name]));

  const events: Event[] = [];
  for (const p of persons) {
    const b = yearOf(p.birthDate);
    if (b) {
      events.push({
        year: Number(b),
        kind: "birth",
        title: p.fullName,
        href: `/persons/${p.id}`,
        note: p.birthPlaceId ? placeName.get(p.birthPlaceId) : undefined,
      });
    }
    const d = yearOf(p.deathDate);
    if (d) {
      events.push({
        year: Number(d),
        kind: "death",
        title: p.fullName,
        href: `/persons/${p.id}`,
      });
    }
  }
  for (const p of photos) {
    if (p.year && p.imageUrl) {
      events.push({
        year: p.year,
        kind: "photo",
        title: p.title,
        href: `/photos/${p.id}`,
        thumb: thumbOf(p),
        note: p.placeId ? placeName.get(p.placeId) : undefined,
      });
    }
  }
  for (const p of documents) {
    if (p.year) {
      events.push({
        year: p.year,
        kind: "document",
        title: p.title,
        href: `/photos/${p.id}`,
        thumb: thumbOf(p),
      });
    }
  }
  for (const s of stories) {
    if (s.yearFrom) {
      events.push({
        year: s.yearFrom,
        kind: "story",
        title: s.title,
        href: `/stories/${s.slug}`,
        note: s.yearTo && s.yearTo !== s.yearFrom ? `${s.yearFrom}–${s.yearTo}` : undefined,
      });
    }
  }

  const active = new Set(
    (show ? show.split(",") : KINDS.map((k) => k.kind)).filter((k): k is Kind => k in ORDER),
  );
  const shown = events
    .filter((e) => active.has(e.kind))
    .sort((a, b) => a.year - b.year || ORDER[a.kind] - ORDER[b.kind] || a.title.localeCompare(b.title, "fi"));

  const byYear = new Map<number, Event[]>();
  for (const e of shown) byYear.set(e.year, [...(byYear.get(e.year) ?? []), e]);
  const decades = [...new Set(shown.map((e) => Math.floor(e.year / 10) * 10))];

  // Toggle one kind on/off through the URL.
  const toggle = (kind: Kind) => {
    const next = new Set(active);
    if (next.has(kind)) next.delete(kind);
    else next.add(kind);
    const all = next.size === KINDS.length;
    return all || next.size === 0
      ? "/timeline"
      : `/timeline?show=${[...next].join(",")}`;
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">Aikajana</h1>
      <p className="text-[color:var(--muted)] mb-6 max-w-prose">
        Suvun tapahtumat vuosien mukaan: syntymät, kuolemat, kuvat, asiakirjat ja
        tarinat. Valitse alta, mitä näytetään.
      </p>

      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Näytettävät tapahtumat">
        {KINDS.map((k) => {
          const on = active.has(k.kind);
          return (
            <Link
              key={k.kind}
              href={toggle(k.kind)}
              aria-pressed={on}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                on
                  ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-white"
                  : "border-[color:var(--border)] hover:border-[color:var(--accent)]"
              }`}
            >
              {k.plural}
            </Link>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="italic text-[color:var(--muted)]">Ei tapahtumia valinnoilla.</p>
      ) : (
        <>
          <nav aria-label="Vuosikymmenet" className="mb-8 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {decades.map((d) => (
              <a key={d} href={`#v${d}`} className="text-[color:var(--accent)] hover:underline">
                {d}-luku
              </a>
            ))}
          </nav>

          <ol className="border-l-2 border-[color:var(--border)] pl-5">
            {[...byYear].map(([year, list]) => {
              const decade = Math.floor(year / 10) * 10;
              const first = byYear.get(
                [...byYear.keys()].find((y) => Math.floor(y / 10) * 10 === decade)!,
              )?.[0] === list[0];
              return (
                <li key={year} id={first ? `v${decade}` : undefined} className="relative pb-6 scroll-mt-4">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[1.72rem] top-1.5 h-3 w-3 rounded-full border-2 border-[color:var(--accent)] bg-[color:var(--background)]"
                  />
                  <h2 className="text-xl font-semibold">{year}</h2>
                  <ul className="mt-2 grid gap-2">
                    {list.map((e, i) => (
                      <li key={i}>
                        <Link
                          href={e.href}
                          className="flex items-center gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-2 hover:border-[color:var(--accent)]"
                        >
                          {e.thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={e.thumb}
                              alt=""
                              loading="lazy"
                              className="h-12 w-12 shrink-0 rounded object-cover"
                            />
                          ) : null}
                          <span className="min-w-0">
                            <span className="text-xs uppercase tracking-wide text-[color:var(--muted)]">
                              {KINDS.find((k) => k.kind === e.kind)!.label}
                            </span>
                            <span className="block truncate font-medium">{e.title}</span>
                            {e.note && (
                              <span className="block text-sm text-[color:var(--muted)]">{e.note}</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
