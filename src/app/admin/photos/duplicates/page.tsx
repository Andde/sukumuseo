import Link from "next/link";
import DuplicatePair, { type PairSide } from "@/components/admin/DuplicatePair";
import DuplicateScan from "@/components/admin/DuplicateScan";
import { hashDistance } from "@/lib/phash";
import { isDocument } from "@/lib/photoKind";
import { readPhotos, readPlaces } from "@/lib/storage";
import type { Photo } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kaksoiskappaleet · Ylläpito" };

const LEVELS = [
  { key: "same", label: "Täsmälleen samat", max: 2 },
  { key: "normal", label: "Samanlaiset", max: 8 },
  { key: "loose", label: "Löyhät (voi sisältää vääriä)", max: 14 },
] as const;

// More filled-in information wins: that is the copy worth keeping.
function richness(p: Photo): number {
  return (
    (p.faces ?? []).filter((f) => f.personId).length * 2 +
    (p.personIds?.length ?? 0) +
    (p.title?.trim() ? 2 : 0) +
    (p.year ? 1 : 0) +
    (p.placeId ? 1 : 0) +
    (p.description ? 1 : 0) +
    (p.tags?.length ?? 0) +
    (p.originalImageUrl ? 1 : 0)
  );
}

type PageProps = { searchParams: Promise<{ level?: string }> };

export default async function DuplicatesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const level = LEVELS.find((l) => l.key === sp.level) ?? LEVELS[1];
  const [photos, places] = await Promise.all([readPhotos(), readPlaces()]);
  const placeName = new Map(places.map((p) => [p.id, p.name]));

  const withImage = photos.filter((p) => p.imageUrl);
  const hashed = withImage.filter((p) => p.hash);
  const missing = withImage.length - hashed.length;

  const pairs: { a: Photo; b: Photo; distance: number }[] = [];
  for (let i = 0; i < hashed.length; i++) {
    for (let j = i + 1; j < hashed.length; j++) {
      const a = hashed[i];
      const b = hashed[j];
      if (a.notDuplicateOf?.includes(b.id) || b.notDuplicateOf?.includes(a.id)) continue;
      const distance = hashDistance(a.hash!, b.hash!);
      // Pages of scanned forms look alike, so documents only pair up when the
      // very same file was uploaded twice.
      const docs = isDocument(a) || isDocument(b);
      const same =
        !!a.originalFilename &&
        a.originalFilename.toLowerCase() === b.originalFilename?.toLowerCase();
      if (docs ? isDocument(a) && isDocument(b) && same : distance <= level.max) {
        pairs.push({ a, b, distance });
      }
    }
  }
  pairs.sort((x, y) => x.distance - y.distance);

  const side = (p: Photo, other: Photo): PairSide => ({
    id: p.id,
    title: p.title,
    imageUrl: p.imageUrl!,
    recommended: richness(p) > richness(other),
    details: [
      [p.year, p.placeId ? placeName.get(p.placeId) : undefined].filter(Boolean).join(" · "),
      `${(p.faces ?? []).filter((f) => f.personId).length} nimettyä kasvoa, ${
        p.personIds?.length ?? 0
      } henkilöä`,
      p.originalFilename ? `Tiedosto: ${p.originalFilename}` : "",
      p.uploadedAt ? `Ladattu ${p.uploadedAt.slice(0, 10)}` : "",
      p.originalImageUrl ? "Tekoälyllä parannettu" : "",
    ].filter(Boolean),
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/admin/photos"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Kuviin
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Kaksoiskappaleet</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Kuvat, jotka näyttävät samalta, vierekkäin. Valitse, kumpi säilyy: toisen
        tiedot (nimi, vuosi, paikka, henkilöt, aiheet) siirtyvät sille, ja toinen
        poistuu. Yhdistämisen voi perua Muutoshistoriasta.
      </p>

      <DuplicateScan missing={missing} />

      <nav className="mt-4 flex flex-wrap gap-2 text-sm">
        {LEVELS.map((l) => (
          <Link
            key={l.key}
            href={`/admin/photos/duplicates?level=${l.key}`}
            className={`rounded-full border px-3 py-1.5 ${
              l.key === level.key
                ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-white"
                : "border-[color:var(--border)] hover:border-[color:var(--accent)]"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>

      {pairs.length === 0 ? (
        <p className="mt-6 text-[color:var(--muted)]">
          {hashed.length < 2
            ? "Vertailtavia kuvia ei vielä ole."
            : "Kaksoiskappaleita ei löytynyt tällä tarkkuudella."}
        </p>
      ) : (
        <>
          <p className="mt-6 text-sm">{pairs.length} paria</p>
          <ul className="mt-2 grid gap-4">
            {pairs.map(({ a, b, distance }) => (
              <DuplicatePair
                key={`${a.id}-${b.id}`}
                a={side(a, b)}
                b={side(b, a)}
                distance={distance}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
