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
import { directUploadMode, readSuggestions } from "@/lib/storage";
import { portraitMap } from "@/lib/portrait";
import FaceTagger from "@/components/admin/FaceTagger";
import PhotoCropper from "@/components/admin/PhotoCropper";
import PhotoEnhancer from "@/components/admin/PhotoEnhancer";
import PhotoDetails from "@/components/admin/PhotoDetails";
import PhotoDeleteButton from "@/components/admin/PhotoDeleteButton";
import SuggestionActions from "@/components/admin/SuggestionActions";
import FaceSuggestionInfo from "@/components/admin/FaceSuggestionInfo";
import { adminTitle } from "@/lib/photoTitle";
import { folderNames, seriesNames } from "@/lib/documentSeries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Merkitse kasvot · Ylläpito" };

type PageProps = { params: Promise<{ id: string }> };

const fmt = new Intl.DateTimeFormat("fi-FI", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Helsinki",
});

export default async function AdminPhotoPage({ params }: PageProps) {
  const { id } = await params;
  const [photo, persons, places, photos, suggestions] = await Promise.all([
    getPhotoById(id),
    getPersonsWithFaces(),
    getPlaces(),
    getPhotos(),
    readSuggestions().catch(() => []),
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

  // Open proposals from visitors about this photo.
  const photoSuggestions = suggestions
    .filter((x) => x.targetType === "photo" && x.targetId === photo.id && x.status === "new")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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

      <h1 className="mt-4 text-2xl font-bold">{adminTitle(photo)}</h1>
      <p className="text-sm text-[color:var(--muted)]">
        Merkitse kuvassa esiintyvät henkilöt. Kasvot etsitään automaattisesti;
        valitse jokaiselle henkilö hakemalla. Malli ehdottaa, sinä päätät.
      </p>

      {photoSuggestions.length > 0 && (
        <section
          aria-label="Ehdotukset tästä kuvasta"
          className="mt-6 rounded-md border border-[color:var(--accent)] bg-[color:var(--card)] p-4"
        >
          <h2 className="font-semibold">
            Ehdotukset tästä kuvasta ({photoSuggestions.length})
          </h2>
          <ul className="mt-3 grid gap-3">
            {photoSuggestions.map((x) => (
              <li
                key={x.id}
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--background)] p-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[color:var(--muted)]">
                  <span>{x.name ? x.name : "Nimetön"}</span>
                  <time dateTime={x.createdAt}>{fmt.format(new Date(x.createdAt))}</time>
                </div>
                <p className="mt-1 whitespace-pre-line">{x.message}</p>
                {x.face && (
                  <FaceSuggestionInfo
                    suggestionId={x.id}
                    face={x.face}
                    imageUrl={photo.imageUrl}
                    status={x.status}
                  />
                )}
                <div className="mt-3">
                  <SuggestionActions id={x.id} status={x.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6">
        <FaceTagger
          key={photo.imageUrl}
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
          seriesNames={seriesNames(photos)}
          folderNames={folderNames(photos)}
        />
      </div>

      <div className="mt-6">
        <PhotoCropper
          photoId={photo.id}
          imageUrl={photo.imageUrl}
          faces={photo.faces ?? []}
          enhanced={!!photo.originalImageUrl}
          mode={directUploadMode()}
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
        <PhotoDeleteButton photoId={photo.id} title={adminTitle(photo)} />
      </div>
    </div>
  );
}
