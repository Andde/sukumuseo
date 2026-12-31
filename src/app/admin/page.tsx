import Link from "next/link";
import { thumbOf } from "@/lib/photoUrl";
import {
  getBranches,
  getPersonsFull,
  getPhotos,
  getPlaces,
  getSettings,
  getStories,
} from "@/lib/data";
import { isFaceTagged, needsNaming } from "@/lib/photoStatus";
import { getAdminCode } from "@/lib/access";
import { readSuggestions } from "@/lib/storage";
import AdminLogout from "@/components/admin/AdminLogout";
import AdminTile from "@/components/admin/AdminTile";
import HeroPicker from "@/components/admin/HeroPicker";
import { adminTitle } from "@/lib/photoTitle";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ylläpito · Timovaaran Hirvosten sukumuseo" };

export default async function AdminPage() {
  const [persons, places, photos, stories, branches, settings, suggestions] =
    await Promise.all([
      getPersonsFull(),
      getPlaces(),
      getPhotos(),
      getStories(),
      getBranches(),
      getSettings(),
      readSuggestions().catch(() => []),
    ]);
  const newSuggestions = suggestions.filter((s) => s.status === "new").length;
  const adminProtected = Boolean(getAdminCode());
  const claude = Boolean(process.env.ANTHROPIC_API_KEY);

  const withImage = photos.filter((p) => !!p.imageUrl);
  const untagged = withImage.filter((p) => !isFaceTagged(p));
  const unnamed = withImage.filter(needsNaming).length;
  const unenhanced = withImage.filter((p) => !p.originalImageUrl);
  const queue = [...untagged]
    .sort((a, b) => (b.uploadedAt ?? "").localeCompare(a.uploadedAt ?? ""))
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-bold">Ylläpito</h1>
        {adminProtected && <AdminLogout />}
      </div>
      {!adminProtected && process.env.NODE_ENV === "production" && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900"
        >
          Ylläpidolla ei ole vielä omaa salasanaa: kuka tahansa, jolla on
          sivuston pääsykoodi, voi muokata sisältöä. Lisää Verceliin
          ympäristömuuttuja <code>ADMIN_CODE</code> ja deployaa uudelleen.
        </p>
      )}
      <p className="mt-2 text-[color:var(--muted)]">
        <span className="rounded-full bg-[color:var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
          AI
        </span>{" "}
        = tekoälyavusteinen. Tarkistat aina tuloksen ennen tallennusta.
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold mb-3">Lisää uutta</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminTile
            href="/admin/photos/new"
            icon="📷"
            title="Valokuva"
            desc="Lataa kuva tiedostosta tai kameralla ja liitä siihen henkilöt, paikka ja aiheet."
          />
          <AdminTile
            href="/admin/photos/bulk"
            icon="🗂️"
            title="Useita kuvia kerralla"
            desc="Lataa kuvakansio: henkilöt, paikka ja vuosi luetaan tiedostonimestä."
          />
          <AdminTile
            href="/admin/persons/import"
            icon="🧾"
            title="Perhekunta kuvasta"
            desc="Kuvaa perhekuntalehti: henkilöt ja sukulinkit luodaan automaattisesti."
            ai
            missingKey={!claude}
          />
          <AdminTile
            href="/admin/stories/new?ocr=1"
            icon="📜"
            title="Tarina kuvasta"
            desc="Litteroi kirje, muistelma tai lehtileike tekstiksi. Käsinkirjoitus vaatii Clauden."
            ai
          />
          <AdminTile
            href="/admin/persons/new"
            icon="👤"
            title="Henkilö käsin"
            desc="Lisää henkilö ja hänen sukulaisensa lomakkeella."
          />
          <AdminTile
            href="/admin/stories/new"
            icon="✍️"
            title="Tarina käsin"
            desc="Kirjoita tarina tai artikkeli itse."
          />
          <AdminTile
            href="/admin/places/new"
            icon="📍"
            title="Paikka"
            desc="Lisää kotitila, kylä tai kaupunki."
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold mb-3">Käsittele kuvia tekoälyllä</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminTile
            href="/admin/photos?filter=untagged"
            icon="🙂"
            title="Merkitse kasvot"
            desc="Tunnista kuvien kasvot ja liitä ne henkilöihin."
            ai
            meta={
              [
                untagged.length ? `${untagged.length} kuvaa odottaa` : "",
                unnamed ? `${unnamed} kuvassa ei nimettyjä henkilöitä` : "",
              ]
                .filter(Boolean)
                .join(" · ") || "Kaikki kuvat käsitelty"
            }
          />
          <AdminTile
            href="/admin/photos?filter=unenhanced"
            icon="✨"
            title="Paranna vanhoja kuvia"
            desc="Terävöitä ja korjaa kasvoja. Alkuperäinen säilyy."
            ai
            meta={
              unenhanced.length
                ? `${unenhanced.length} kuvaa parantamatta`
                : "Kaikki kuvat parannettu"
            }
          />
        </div>

        {queue.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs text-[color:var(--muted)]">
              Kasvot merkitsemättä, uusimmat:
            </p>
            <ul className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {queue.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/photos/${p.id}`}
                    title={adminTitle(p)}
                    className="block overflow-hidden rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbOf(p)}
                      alt={adminTitle(p)}
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold mb-3">Hallinta</h2>
        <nav className="flex flex-wrap gap-3 text-sm">
          {[
            {
              href: "/admin/suggestions",
              label: `Ehdotukset${newSuggestions ? ` (${newSuggestions} uutta)` : ""}`,
            },
            { href: "/admin/texts", label: "Sivujen tekstit" },
            { href: "/admin/ohje", label: "Käyttöohje" },
            { href: "/admin/history", label: "Muutoshistoria" },
            { href: "/admin/photos", label: `Kuvat (${withImage.length})` },
            { href: "/admin/persons", label: `Henkilöt (${persons.length})` },
            { href: "/admin/places", label: `Paikat (${places.length})` },
            { href: "/admin/stories", label: `Tarinat (${stories.length})` },
            { href: "/admin/branches", label: `Sukuhaarat (${branches.length})` },
            { href: "/tree", label: "Sukupuu →" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="px-4 py-2 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)]"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </section>

      {withImage.length > 0 && (
        <details className="mt-10 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Etusivun kuva
          </summary>
          <div className="mt-4">
            <HeroPicker
              photos={withImage.map((p) => ({
                id: p.id,
                title: adminTitle(p),
                imageUrl: p.imageUrl!,
              }))}
              initial={settings.heroPhotoId ?? ""}
            />
          </div>
        </details>
      )}
    </div>
  );
}
