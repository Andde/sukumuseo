import type { SiteSettings } from "@/lib/types";

// Headings and introductions of the public pages that the admin can edit
// (/admin/texts). The text written here is the default; an edited text is kept
// in the site settings and wins when it is not empty.
export type SiteText = {
  key: string;
  page: string;
  label: string;
  def: string;
  multiline?: boolean;
};

export const SITE_TEXTS: SiteText[] = [
  { key: "home.title", page: "Etusivu", label: "Otsikko", def: "Suvun tarinat, kasvot ja juuret" },
  {
    key: "home.intro",
    page: "Etusivu",
    label: "Johdanto",
    multiline: true,
    def: "Tervetuloa suvun digitaaliseen museoon. Täältä löydät henkilöiden tarinat, vanhat valokuvat, paikat ja historian — matkalta 1800-luvun Karjalan tiloilta nykypäivään.",
  },
  { key: "persons.title", page: "Henkilöt", label: "Otsikko", def: "Henkilöt" },
  {
    key: "persons.intro",
    page: "Henkilöt",
    label: "Johdanto",
    multiline: true,
    def: "Suvun jäsenet aikakausien läpi. Suodata nimellä, syntymävuodella tai sukuhaaralla.",
  },
  {
    key: "tree.intro",
    page: "Sukupuu",
    label: "Johdanto",
    multiline: true,
    def: "Valitse lähtöhenkilö ja suunta. Nimeä napsauttamalla pääset henkilön sivulle.",
  },
  { key: "photos.title", page: "Kuvat", label: "Otsikko", def: "Kuvagalleria" },
  {
    key: "photos.intro",
    page: "Kuvat",
    label: "Johdanto",
    multiline: true,
    def: "Suvun valokuvat vuosikymmenten ajalta. Asiakirjat, kirjeet ja perhekuntalehdet löytyvät Historia-sivulta.",
  },
  { key: "stories.title", page: "Historia", label: "Otsikko", def: "Suvun historia" },
  {
    key: "stories.intro",
    page: "Historia",
    label: "Johdanto",
    multiline: true,
    def: "Tarinoita ja artikkeleita suvun vaiheista aikakausien läpi.",
  },
  {
    key: "stories.documents.title",
    page: "Historia",
    label: "Asiakirjaosion otsikko",
    def: "Asiakirjat ja lähteet",
  },
  {
    key: "stories.documents.intro",
    page: "Historia",
    label: "Asiakirjaosion johdanto",
    multiline: true,
    def: "Perhekuntalehtiä, kirjeitä, lehtileikkeitä ja muita alkuperäisiä asiakirjoja, joihin suvun tiedot perustuvat.",
  },
  {
    key: "stories.obituaries.title",
    page: "Historia",
    label: "Kuolinilmoitusosion otsikko",
    def: "Kuolinilmoitukset",
  },
  {
    key: "stories.obituaries.intro",
    page: "Historia",
    label: "Kuolinilmoitusosion johdanto",
    multiline: true,
    def: "Lehdissä julkaistuja ja muita kuolinilmoituksia suvun jäsenistä.",
  },
  { key: "places.title", page: "Paikat", label: "Otsikko", def: "Paikat" },
  {
    key: "places.intro",
    page: "Paikat",
    label: "Johdanto",
    multiline: true,
    def: "Suvun kotitilat, kaupungit ja kylät. Jokaisen paikan takaa löydät siihen liittyvät henkilöt ja kuvat.",
  },
];

export const MAX_TEXT_LENGTH = 2000;

const byKey = new Map(SITE_TEXTS.map((t) => [t.key, t]));

export const isTextKey = (key: string): boolean => byKey.has(key);

// A text lookup for a page: `t("home.title")` is the edited text or the default.
export function textsOf(settings: Pick<SiteSettings, "texts">): (key: string) => string {
  return (key) => {
    const edited = settings.texts?.[key]?.trim();
    return edited || byKey.get(key)?.def || "";
  };
}
