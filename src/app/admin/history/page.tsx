import Link from "next/link";
import { readHistory, summarizeLabels, type HistoryEntry } from "@/lib/storage";
import RestoreButton from "@/components/admin/RestoreButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Muutoshistoria · Ylläpito" };

const NAMES: Record<string, string> = {
  persons: "Henkilöt",
  photos: "Kuvat",
  places: "Paikat",
  stories: "Tarinat",
  branches: "Sukuhaarat",
  settings: "Asetukset",
};

const fmt = new Intl.DateTimeFormat("fi-FI", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Helsinki",
});

function Line({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <p className="text-sm">
      <span className="text-[color:var(--muted)]">{label}: </span>
      {summarizeLabels(items)}
    </p>
  );
}

export default async function HistoryPage() {
  const log: HistoryEntry[] = await readHistory().catch(() => []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/admin" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Ylläpitoon
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Muutoshistoria</h1>
      <p className="mt-2 max-w-prose text-[color:var(--muted)]">
        Jokainen tallennus säilyttää edellisen tilan. &quot;Palauta tähän&quot;
        asettaa koko kokoelman (esim. henkilöt) siihen tilaan, jossa se oli
        ennen kyseistä muutosta. Peräkkäiset muutokset samaan kokoelmaan
        muutaman minuutin sisällä näkyvät yhtenä rivinä. Kustakin kokoelmasta
        säilyy 40 viimeisintä kohtaa.
      </p>

      {log.length === 0 ? (
        <p className="mt-8 italic text-[color:var(--muted)]">
          Ei vielä kirjattuja muutoksia.
        </p>
      ) : (
        <ul className="mt-8 grid gap-3">
          {log.map((e) => (
            <li
              key={e.id}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {NAMES[e.collection] ?? e.collection}
                  {e.note && (
                    <span className="ml-2 text-sm font-normal text-[color:var(--muted)]">
                      ({e.note})
                    </span>
                  )}
                </p>
                <time className="text-sm text-[color:var(--muted)]" dateTime={e.at}>
                  {fmt.format(new Date(e.at))}
                </time>
              </div>
              <div className="mt-1 grid gap-0.5">
                <Line label="Lisätty" items={e.added} />
                <Line label="Muokattu" items={e.changed} />
                <Line label="Poistettu" items={e.removed} />
              </div>
              <div className="mt-3">
                <RestoreButton
                  id={e.id}
                  label={`kokoelma "${NAMES[e.collection] ?? e.collection}"`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
