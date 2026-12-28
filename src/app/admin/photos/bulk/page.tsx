import Link from "next/link";
import { getPersonsFull, getPhotos, getPlaces } from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import { directUploadMode } from "@/lib/storage";
import { folderNames, seriesNames } from "@/lib/documentSeries";
import { isDocument } from "@/lib/photoKind";
import BulkUploadForm from "@/components/admin/BulkUploadForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Useita kuvia · Ylläpito" };

export default async function BulkUploadPage() {
  const [persons, places, photos] = await Promise.all([
    getPersonsFull(),
    getPlaces(),
    getPhotos(),
  ]);

  // Namesakes are told apart by birth name, years and parents.
  const byId = new Map(persons.map((p) => [p.id, p]));
  const personOptions = persons.map((p) => {
    const parents = [p.fatherId, p.motherId]
      .map((id) => (id ? byId.get(id)?.fullName : undefined))
      .filter(Boolean);
    const detail = [
      formatMaidenName(p),
      p.birthDate || p.deathDate ? formatLifeSpan(p) : "",
      parents.length ? `vanhemmat: ${parents.join(" & ")}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      fullName: p.fullName,
      maidenName: p.maidenName,
      detail,
    };
  });
  const tags = [...new Set(photos.flatMap((p) => p.tags ?? []))];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/admin/photos"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Kuviin
      </Link>
      <h1 className="mt-4 mb-2 text-3xl font-bold">Useita kuvia kerralla</h1>
      <p className="mb-6 text-[color:var(--muted)]">
        Kuvan nimi kertoo henkilöt, paikan, vuoden ja aiheen. Tarkista ehdotukset
        ja lataa kaikki kerralla. Kasvot merkitään vasta jälkeenpäin.
      </p>
      <BulkUploadForm
        persons={personOptions}
        places={places.map((p) => ({ id: p.id, name: p.name }))}
        tags={tags}
        seriesNames={seriesNames(photos)}
        folderNames={folderNames(photos)}
        storedDocumentNames={photos
          .filter((p) => isDocument(p) && p.originalFilename)
          .map((p) => p.originalFilename!.toLowerCase())}
        mode={directUploadMode()}
      />
    </div>
  );
}
