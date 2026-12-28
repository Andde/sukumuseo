import Link from "next/link";
import { getPhotos } from "@/lib/data";
import { isDocument, isObituary } from "@/lib/photoKind";
import { thumbOf } from "@/lib/photoUrl";
import { isFaceTagged, needsNaming } from "@/lib/photoStatus";
import { hasUnknownPersons } from "@/lib/gallery";
import MarkReviewedButton from "@/components/admin/MarkReviewedButton";
import type { Photo } from "@/lib/types";
import { adminTitle } from "@/lib/photoTitle";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kuvat · Ylläpito" };

const FILTERS = [
  { key: "all", label: "Kaikki" },
  { key: "untagged", label: "Kasvot tai nimet merkitsemättä" },
  { key: "unenhanced", label: "Parantamatta" },
  { key: "enhanced", label: "Parannetut" },
  { key: "documents", label: "Asiakirjat" },
  { key: "obituaries", label: "Kuolinilmoitukset" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

const match: Record<Filter, (p: Photo) => boolean> = {
  all: () => true,
  // Faces not marked yet, or marked but nobody named: both are work to finish,
  // and both land in the public "Tuntemattomia henkilöitä" folder.
  untagged: (p) => !isFaceTagged(p) || needsNaming(p),
  unenhanced: (p) => !p.originalImageUrl,
  enhanced: (p) => !!p.originalImageUrl,
  documents: (p) => isDocument(p) && !isObituary(p),
  obituaries: (p) => isObituary(p),
};

type PageProps = { searchParams: Promise<{ filter?: string }> };

export default async function AdminPhotosPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const filter: Filter = FILTERS.some((f) => f.key === sp.filter)
    ? (sp.filter as Filter)
    : "all";
  const all = (await getPhotos()).filter((p) => !!p.imageUrl);
  const photos = all
    .filter(match[filter])
    .sort((a, b) => (b.uploadedAt ?? "").localeCompare(a.uploadedAt ?? ""));

  const withPeopleOnly = all.filter(
    (p) => !isFaceTagged(p) && !!p.personIds?.length,
  ).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/admin"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Ylläpitoon
      </Link>
      <div className="mt-4 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Kuvat</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/photos/series"
            className="px-4 py-2 rounded-md border border-[color:var(--border)] text-sm hover:border-[color:var(--accent)]"
          >
            Monisivuiset
          </Link>
          <Link
            href="/admin/photos/duplicates"
            className="px-4 py-2 rounded-md border border-[color:var(--border)] text-sm hover:border-[color:var(--accent)]"
          >
            Kaksoiskappaleet
          </Link>
          <Link
            href="/admin/photos/bulk"
            className="px-4 py-2 rounded-md border border-[color:var(--border)] text-sm hover:border-[color:var(--accent)]"
          >
            Useita kuvia
          </Link>
          <Link
            href="/admin/photos/new"
            className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white text-sm font-medium"
          >
            Uusi valokuva
          </Link>
        </div>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2 text-sm">
        {FILTERS.map((f) => {
          const count = all.filter(match[f.key]).length;
          const active = f.key === filter;
          return (
            <Link
              key={f.key}
              href={f.key === "all" ? "/admin/photos" : `/admin/photos?filter=${f.key}`}
              className={`px-3 py-1.5 rounded-full border ${
                active
                  ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-white"
                  : "border-[color:var(--border)] hover:border-[color:var(--accent)]"
              }`}
            >
              {f.label} ({count})
            </Link>
          );
        })}
      </nav>

      {filter === "untagged" && withPeopleOnly > 0 && (
        <MarkReviewedButton count={withPeopleOnly} />
      )}

      {photos.length === 0 ? (
        <p className="mt-6 text-[color:var(--muted)]">Ei kuvia tässä näkymässä.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {photos.map((p) => (
            <li key={p.id}>
              <Link
                href={`/admin/photos/${p.id}`}
                className="block overflow-hidden rounded-md border border-[color:var(--border)] bg-[color:var(--card)] hover:border-[color:var(--accent)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbOf(p)}
                  alt={adminTitle(p)}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
                <div className="p-2 text-xs grid gap-1">
                  <div className="font-medium truncate">{adminTitle(p)}</div>
                  <div className="flex flex-wrap gap-1">
                    {!isDocument(p) && (
                    <Chip ok={isFaceTagged(p)}>
                      {p.faces?.length
                        ? `${p.faces.length} kasvoa`
                        : p.facesReviewed
                          ? "käsitelty"
                          : "merkitsemättä"}
                    </Chip>
                    )}
                    {!isDocument(p) && hasUnknownPersons(p) && (
                      <Chip ok={false}>ei nimettyjä</Chip>
                    )}
                    {!!p.personIds?.length && (
                      <Chip ok>{p.personIds.length} henkilöä</Chip>
                    )}
                    {isObituary(p) ? (
                      <Chip ok>kuolinilmoitus</Chip>
                    ) : (
                      isDocument(p) && <Chip ok>asiakirja</Chip>
                    )}
                    {p.originalImageUrl && <Chip ok>parannettu</Chip>}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Chip({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] ${
        ok
          ? "bg-green-600/15 text-green-700 dark:text-green-400"
          : "bg-[color:var(--border)] text-[color:var(--muted)]"
      }`}
    >
      {children}
    </span>
  );
}
