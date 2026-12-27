import Link from "next/link";
import type { Photo } from "@/lib/types";
import { thumbOf } from "@/lib/photoUrl";
import { photoAlt } from "@/lib/photoTitle";
import PhotoPlaceholder from "./PhotoPlaceholder";

// `query` carries the gallery filter along, so the photo page can step to the
// previous/next photo of the same selection.
export default function PhotoCard({
  photo,
  query = "",
}: {
  photo: Photo;
  query?: string;
}) {
  return (
    <Link
      href={`/photos/${photo.id}${query ? `?${query}` : ""}`}
      className="group block rounded-md border border-[color:var(--border)] bg-[color:var(--card)] overflow-hidden hover:shadow-md transition-shadow"
    >
      {photo.imageUrl ? (
        // The whole picture is shown (object-contain) in a 4:3 frame, so old
        // portraits and group photos are never cropped.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbOf(photo)}
          alt={photoAlt(photo)}
          loading="lazy"
          className="aspect-[4/3] w-full object-contain bg-[color:var(--border)]/30"
        />
      ) : (
        <PhotoPlaceholder label={photo.title || undefined} aspect="landscape" />
      )}
      <div className="p-3">
        {photo.title && (
          <h3 className="font-medium text-sm group-hover:text-[color:var(--accent)]">
            {photo.title}
          </h3>
        )}
        {photo.year && (
          <p className="text-xs text-[color:var(--muted)] mt-1">{photo.year}</p>
        )}
      </div>
    </Link>
  );
}
