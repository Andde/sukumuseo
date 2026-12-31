import Link from "next/link";
import TextsEditor from "@/components/admin/TextsEditor";
import { getSettings } from "@/lib/data";
import { SITE_TEXTS, textsOf } from "@/lib/siteTexts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sivujen tekstit · Ylläpito" };

export default async function TextsPage() {
  const t = textsOf(await getSettings());
  const initial = Object.fromEntries(SITE_TEXTS.map((x) => [x.key, t(x.key)]));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/admin" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Ylläpito
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Sivujen tekstit</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Sivujen otsikot ja johdantotekstit. Muutos näkyy sivustolla heti tallennuksen jälkeen.
        Käyttöohjeen muokkaus on omalla sivullaan:{" "}
        <Link href="/admin/ohje" className="text-[color:var(--accent)] underline">
          Käyttöohje
        </Link>
        . Tarinat, henkilöt ja paikat muokataan omilta sivuiltaan.
      </p>
      <TextsEditor texts={SITE_TEXTS} initial={initial} />
    </div>
  );
}
