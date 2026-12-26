import Link from "next/link";
import { getPersons } from "@/lib/data";
import { describeRelation } from "@/lib/kinship";
import { toSearchPersons } from "@/lib/searchPersons";
import { buildIndex } from "@/lib/tree";
import TreeRootPicker from "@/components/TreeRootPicker";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Sukulaisuuslaskuri – Timovaaran Hirvosten sukumuseo",
  description: "Valitse kaksi henkilöä ja katso, miten he ovat sukua toisilleen.",
};

type PageProps = {
  searchParams: Promise<{ a?: string; b?: string }>;
};

export default async function RelationPage({ searchParams }: PageProps) {
  const { a, b } = await searchParams;
  const persons = await getPersons();
  const idx = buildIndex(persons);
  const pa = a ? idx.byId.get(a) : undefined;
  const pb = b ? idx.byId.get(b) : undefined;
  const result = pa && pb ? describeRelation(idx, pa, pb) : undefined;

  const labelCls = "font-medium";
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">Sukulaisuuslaskuri</h1>
      <p className="text-[color:var(--muted)] mb-6 max-w-prose">
        Valitse kaksi henkilöä, niin näet miten he ovat sukua toisilleen.
        Laskuri käyttää sukupuun tietoja, joten tulos on niin hyvä kuin
        sukulinkit ovat.
      </p>

      <form
        method="get"
        className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4 text-sm"
      >
        <div className="grid gap-1">
          <label htmlFor="rel-a" className={labelCls}>
            Ensimmäinen henkilö
          </label>
          <TreeRootPicker
            name="a"
            inputId="rel-a"
            persons={toSearchPersons(persons)}
            initialId={pa?.id}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor="rel-b" className={labelCls}>
            Toinen henkilö
          </label>
          <TreeRootPicker
            name="b"
            inputId="rel-b"
            persons={toSearchPersons(persons)}
            initialId={pb?.id}
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-[color:var(--accent)] px-4 py-2 text-white"
        >
          Laske
        </button>
      </form>

      {a && b && !result && (
        <p className="mt-6 text-sm text-red-600" role="alert">
          Valitse molemmat henkilöt hakukentistä.
        </p>
      )}

      {result && pa && pb && (
        <section
          className="mt-8 rounded-md border border-[color:var(--accent)] bg-[color:var(--card)] p-5"
          aria-live="polite"
        >
          <p className="text-xl leading-snug">{result.sentence}</p>
          {result.detail && (
            <p className="mt-2 text-[color:var(--muted)]">{result.detail}</p>
          )}
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Link
              href={`/persons/${pa.id}`}
              className="text-[color:var(--accent)] hover:underline"
            >
              {pa.fullName} →
            </Link>
            <Link
              href={`/persons/${pb.id}`}
              className="text-[color:var(--accent)] hover:underline"
            >
              {pb.fullName} →
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
