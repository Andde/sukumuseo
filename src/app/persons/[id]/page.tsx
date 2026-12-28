import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getPersonById,
  getPersons,
  getPlaceById,
  getBranchById,
  getDocuments,
  getDocumentsByPerson,
  getPhotosByPerson,
  getPhotoById,
} from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import { portraitOf } from "@/lib/portrait";
import { buildIndex, childrenOf, parentsOf, spousesOf } from "@/lib/tree";
import type { Person } from "@/lib/types";
import PrintButton from "@/components/PrintButton";
import SuggestButton from "@/components/SuggestButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import PhotoCrop from "@/components/PhotoCrop";
import PersonPlaceholder from "@/components/PersonPlaceholder";
import DocumentCard from "@/components/DocumentCard";
import PhotoCard from "@/components/PhotoCard";
import { groupDocuments, sortItems } from "@/lib/documentSeries";
import { isObituary } from "@/lib/photoKind";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};


const clip = (s: string, n = 160) =>
  s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;

// A full date worth showing as its own row; a bare year is already in the
// subtitle.
const fullDate = (d?: string) => (d && d.trim().length > 4 ? d : undefined);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const person = await getPersonById((await params).id);
  if (!person) return { title: "Henkilöä ei löytynyt – Timovaaran Hirvosten sukumuseo" };
  const title = `${person.fullName} (${formatLifeSpan(person)})`;
  const description = clip(
    person.bio ||
      [
        person.maidenName ? formatMaidenName(person) : "",
        person.occupation,
        "Timovaaran Hirvosten suvun jäsen",
      ]
        .filter(Boolean)
        .join(" · "),
  );
  return {
    title: `${title} – Timovaaran Hirvosten sukumuseo`,
    description,
    openGraph: { title, description },
  };
}

export default async function PersonPage({ params }: PageProps) {
  const { id } = await params;
  const person = await getPersonById(id);
  if (!person) notFound();

  const [birthPlace, branch, everyone, photos, documents, allDocuments] = await Promise.all([
    person.birthPlaceId ? getPlaceById(person.birthPlaceId) : undefined,
    person.familyBranchId ? getBranchById(person.familyBranchId) : undefined,
    getPersons(),
    getPhotosByPerson(person.id),
    getDocumentsByPerson(person.id),
    getDocuments(),
  ]);
  // Pages of one multi-page document are one card (page counts from the whole
  // series, not only the pages this person is named on).
  const docItems = sortItems(
    groupDocuments(documents.filter((d) => !isObituary(d)), allDocuments),
  );
  const obituaryItems = sortItems(groupDocuments(documents.filter(isObituary), allDocuments));

  // Family links are read from both sides, exactly like the tree does.
  const idx = buildIndex(everyone);
  const parents = parentsOf(idx, person.id);
  const spouses = spousesOf(idx, person.id);
  const children = childrenOf(idx, person.id);
  const hasFamily = parents.length + spouses.length + children.length > 0;

  const portrait = portraitOf(
    person,
    person.portraitPhotoId ? await getPhotoById(person.portraitPhotoId) : undefined,
  );

  const birthRow = birthPlace || fullDate(person.birthDate);
  const deathRow = fullDate(person.deathDate);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-10">
      <Breadcrumbs
        items={[
          { label: "Henkilöt", href: "/persons" },
          { label: person.fullName },
        ]}
      />

      {/* Otsikko: pieni muotokuva + perustiedot */}
      <header className="mt-5 flex gap-4 sm:gap-6 items-start">
        <div className="w-24 sm:w-36 shrink-0">
          {portrait ? (
            <PhotoCrop
              src={portrait.src}
              box={portrait.box}
              alt={person.fullName}
              className="rounded-md border border-[color:var(--border)]"
            />
          ) : (
            <PersonPlaceholder
              name={person.fullName}
              className="rounded-md border border-[color:var(--border)]"
            />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold">{person.fullName}</h1>
          {person.maidenName && (
            <p className="text-[color:var(--muted)] mt-1">
              {formatMaidenName(person)}
            </p>
          )}
          <p className="text-lg text-[color:var(--muted)] mt-1">
            {formatLifeSpan(person)}
            {person.occupation ? ` · ${person.occupation}` : ""}
          </p>

          <dl className="grid grid-cols-[auto_1fr] gap-y-1 gap-x-4 mt-3 text-sm">
            {birthRow && (
              <>
                <dt className="text-[color:var(--muted)]">Syntynyt</dt>
                <dd>
                  {fullDate(person.birthDate)}
                  {fullDate(person.birthDate) && birthPlace ? " · " : ""}
                  {birthPlace && (
                    <Link
                      href={`/places/${birthPlace.id}`}
                      className="text-[color:var(--accent)] hover:underline"
                    >
                      {birthPlace.name}
                    </Link>
                  )}
                </dd>
              </>
            )}
            {deathRow && (
              <>
                <dt className="text-[color:var(--muted)]">Kuollut</dt>
                <dd>{deathRow}</dd>
              </>
            )}
            {branch && (
              <>
                <dt className="text-[color:var(--muted)]">Sukuhaara</dt>
                <dd>{branch.name}</dd>
              </>
            )}
          </dl>

          {person.geniUrl && (
            <a
              href={person.geniUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-3 text-sm text-[color:var(--accent)] hover:underline"
            >
              Näytä Genissä ↗
            </a>
          )}
        </div>
      </header>

      <div className="mt-5">
        <SuggestButton
          targetType="person"
          targetId={person.id}
          targetLabel={person.fullName}
        />
      </div>

      {/* Perhesuhteet heti otsikon alla */}
      <section className="mt-8" aria-labelledby="perhesuhteet">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 id="perhesuhteet" className="text-xl font-semibold">
            Perhe
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm print:hidden">
            <Link
              href={`/tree?root=${person.id}`}
              className="text-[color:var(--accent)] hover:underline"
            >
              Jälkeläiset sukupuussa →
            </Link>
            <Link
              href={`/tree?root=${person.id}&mode=anc`}
              className="text-[color:var(--accent)] hover:underline"
            >
              Esivanhemmat →
            </Link>
            <PrintButton />
          </div>
        </div>
        {hasFamily ? (
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            {parents.length > 0 && (
              <RelationBox title="Vanhemmat" people={parents} />
            )}
            {spouses.length > 0 && (
              <RelationBox
                title={spouses.length > 1 ? "Puolisot" : "Puoliso"}
                people={spouses}
              />
            )}
            {children.length > 0 && (
              <RelationBox title="Lapset" people={children} />
            )}
          </div>
        ) : (
          <p className="text-sm italic text-[color:var(--muted)]">
            Perhesuhteita ei ole vielä lisätty.
          </p>
        )}
      </section>

      {person.bio && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold mb-2">Elämäntarina</h2>
          <p className="leading-relaxed whitespace-pre-line max-w-prose">
            {person.bio}
          </p>
        </section>
      )}

      {/* Kuvat */}
      {docItems.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">Asiakirjat</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {docItems.map((d) => (
              <DocumentCard
                key={d.cover.id}
                photo={d.cover}
                series={d.series}
                pageCount={d.pageCount}
                caption={d.folder}
              />
            ))}
          </div>
        </section>
      )}

      {obituaryItems.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">Kuolinilmoitus</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {obituaryItems.map((d) => (
              <DocumentCard
                key={d.cover.id}
                photo={d.cover}
                series={d.series}
                pageCount={d.pageCount}
                caption={d.folder}
              />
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

function RelationBox({
  title,
  people,
}: {
  title: string;
  people: Person[];
}) {
  return (
    <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4">
      <h3 className="text-xs uppercase tracking-wide text-[color:var(--muted)] mb-2">
        {title}
      </h3>
      <ul className="space-y-1.5">
        {people.map((p) => (
          <li key={p.id}>
            <Link
              href={`/persons/${p.id}`}
              className="text-[color:var(--accent)] hover:underline"
            >
              {p.fullName}
            </Link>
            <span className="ml-1.5 text-xs text-[color:var(--muted)]">
              {formatLifeSpan(p)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
