import Link from "next/link";
import { readPhotos, readSuggestions } from "@/lib/storage";
import SuggestionActions from "@/components/admin/SuggestionActions";
import FaceSuggestionInfo from "@/components/admin/FaceSuggestionInfo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ehdotukset · Ylläpito" };

const fmt = new Intl.DateTimeFormat("fi-FI", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Helsinki",
});

const PUBLIC = { person: "persons", photo: "photos", place: "places" } as const;
const ADMIN = { person: "persons", photo: "photos", place: "places", story: "stories" } as const;

export default async function SuggestionsPage() {
  const items = [...(await readSuggestions())].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const imageOf = new Map(
    (await readPhotos().catch(() => [])).map((p) => [p.id, p.imageUrl] as const),
  );
  const fresh = items.filter((s) => s.status === "new");
  const done = items.filter((s) => s.status === "done");

  const Card = ({ s }: { s: (typeof items)[number] }) => {
    const pub =
      s.targetId && s.targetType in PUBLIC
        ? `/${PUBLIC[s.targetType as keyof typeof PUBLIC]}/${s.targetId}`
        : undefined;
    const adm =
      s.targetId && s.targetType in ADMIN
        ? `/admin/${ADMIN[s.targetType as keyof typeof ADMIN]}/${s.targetId}`
        : undefined;
    return (
      <li className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold">
            {s.targetLabel ?? "Yleinen ehdotus"}
          </span>
          <time className="text-[color:var(--muted)]" dateTime={s.createdAt}>
            {fmt.format(new Date(s.createdAt))}
            {s.name ? ` · ${s.name}` : ""}
          </time>
        </div>
        <p className="mt-2 whitespace-pre-line">{s.message}</p>
        {s.face && (
          <FaceSuggestionInfo
            suggestionId={s.id}
            face={s.face}
            imageUrl={s.targetId ? imageOf.get(s.targetId) : undefined}
            status={s.status}
          />
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {pub && (
            <Link href={pub} className="text-[color:var(--accent)] hover:underline">
              Avaa sivu
            </Link>
          )}
          {adm && (
            <Link href={adm} className="text-[color:var(--accent)] hover:underline">
              Muokkaa
            </Link>
          )}
          <SuggestionActions id={s.id} status={s.status} />
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/admin" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Ylläpitoon
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Ehdotukset</h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Kävijöiden lähettämät korjaukset, lisäykset ja muistot.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Uudet ({fresh.length})</h2>
      {fresh.length === 0 ? (
        <p className="mt-3 italic text-[color:var(--muted)]">Ei uusia ehdotuksia.</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {fresh.map((s) => (
            <Card key={s.id} s={s} />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold">Käsitellyt ({done.length})</h2>
          <ul className="mt-3 grid gap-3 opacity-80">
            {done.map((s) => (
              <Card key={s.id} s={s} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
