import Link from "next/link";
import { getPersonsFull } from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import FamilyImport from "@/components/admin/FamilyImport";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tuo kuvasta · Ylläpito" };

export default async function ImportPersonsPage() {
  const persons = await getPersonsFull();
  const existing = persons.map((p) => ({
    id: p.id,
    label: `${p.fullName}${p.maidenName ? ` (${formatMaidenName(p)})` : ""}, ${formatLifeSpan(p)}`,
  }));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/admin/persons"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Henkilöt
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Tuo perhekunta kuvasta</h1>
      <p className="mt-2 mb-8 text-[color:var(--muted)]">
        Lataa kuva perhekuntalehdestä. Claude lukee vanhemmat, lapset ja
        puolisot, ja sinä tarkistat tiedot ennen tallennusta. Naisille
        tallennetaan puolison sukunimi ja lehden sukunimi kenttään &ldquo;Omaa
        sukua&rdquo;.
      </p>
      <FamilyImport
        existing={existing}
        enabled={Boolean(process.env.ANTHROPIC_API_KEY)}
      />
    </div>
  );
}
