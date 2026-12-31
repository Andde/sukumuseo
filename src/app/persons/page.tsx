import { getPersons, getBranches, getPhotos, getSettings } from "@/lib/data";
import { textsOf } from "@/lib/siteTexts";
import { portraitMap } from "@/lib/portrait";
import PersonsList from "./PersonsList";

export const metadata = {
  title: "Henkilöt – Timovaaran Hirvosten sukumuseo",
};

export const dynamic = "force-dynamic";

export default async function PersonsPage() {
  const [persons, branches, photos, settings] = await Promise.all([
    getPersons(),
    getBranches(),
    getPhotos(),
    getSettings(),
  ]);
  const t = textsOf(settings);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold mb-2">{t("persons.title")}</h1>
      <p className="text-[color:var(--muted)] mb-8">
        {t("persons.intro")}
      </p>
      <PersonsList
        persons={persons}
        branches={branches}
        portraits={portraitMap(persons, photos)}
      />
    </div>
  );
}
