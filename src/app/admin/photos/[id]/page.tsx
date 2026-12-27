import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getPhotoById,
  getPhotos,
  getPersonsWithFaces,
  getPlaces,
} from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import { isFaceTagged } from "@/lib/photoStatus";
import { portraitMap } from "@/lib/portrait";
import FaceTagger from "@/components/admin/FaceTagger";
import PhotoEnhancer from "@/components/admin/PhotoEnhancer";
import PhotoDetails from "@/components/admin/PhotoDetails";
import PhotoDeleteButton from "@/components/admin/PhotoDeleteButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Merkitse kasvot · Ylläpito" };

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminPhotoPage({ params }: PageProps) {
  const { id } = await params;
  const [photo, persons, places, photos] = await Promise.all([
    getPhotoById(id),
    getPersonsWithFaces(),
    getPlaces(),
    getPhotos(),
  ]);
  if (!photo || !photo.imageUrl) notFound();

  // Everything that tells namesakes apart: birth name, years, parents.
  const byId = new Map(persons.map((p) => [p.id, p]));
  const portraits = portraitMap(persons, photos);
  const knownPersons = persons.map((p) => {
    const parents = [p.fatherId, p.motherId]
      .map((pid) => (pid ? byId.get(pid)?.fullName : undefined))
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
      name: p.fullName,
      detail,
      portrait: portraits[p.id],
      faceDescriptors: p.faceDescriptors ?? [],
    };
  });

  const nextPhoto = photos
    .filter((p) => p.id !== photo.id && !!p.imageUrl && !isFaceTagged(p))
    .sort((a, b) => (b.uploadedAt ?? "").localeCompare(a.uploadedAt ?? ""))[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link
        href="/admin"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Ylläpitoon
      </Link>

      <h1 className="mt-4 text-2xl font-bold">{photo.title}</h1>
      <p className="text-sm text-[color:var(--muted)]">
        Merkitse kuvassa esiintyvät henkilöt. Kasvot etsitään automaattisesti;
        valitse jokaiselle henkilö hakemalla. Malli ehdottaa, sinä päätät.
      </p>

      <div className="mt-6">
        <FaceTagger
          photoId={photo.id}
          imageUrl={photo.imageUrl}
          initialFaces={photo.faces ?? []}
          persons={knownPersons}
          initialPersonIds={photo.personIds ?? []}
          nextPhotoId={nextPhoto?.id}
        />
      </div>
      <div className="mt-6">
        <PhotoDetails
          photo={photo}
          places={places.map((p) => ({ id: p.id, name: p.name }))}
        />
      </div>

      <div className="mt-6">
        <PhotoEnhancer
          photoId={photo.id}
          imageUrl={photo.imageUrl}
          originalImageUrl={photo.originalImageUrl}
        />
      </div>

      <div className="mt-6">
        <PhotoDeleteButton photoId={photo.id} title={photo.title} />
      </div>
    </div>
  );
}
