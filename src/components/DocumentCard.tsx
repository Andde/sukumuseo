import Link from "next/link";
import type { Photo } from "@/lib/types";
import { thumbOf } from "@/lib/photoUrl";
import { photoAlt } from "@/lib/photoTitle";

// A scanned document: shown tall and from the top, not cropped square like a
// snapshot.
export default function DocumentCard({
  photo,
  series,
  pageCount = 1,
  caption,
}: {
  photo: Photo;
  // Set when the card stands for a multi-page document, with its page count.
  // Such a card shows no name: the picture, year and page count identify it
  // inside its folder.
  series?: string;
  pageCount?: number;
  // Small line under the picture, e.g. the folder name outside the folder list.
  caption?: string;
}) {
  const name = series ? undefined : photo.title;
  return (
    <Link
      href={`/photos/${photo.id}`}
      className="group block overflow-hidden rounded-md border border-[color:var(--border)] bg-[color:var(--card)] transition-shadow hover:shadow-md"
    >
      {photo.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbOf(photo)}
          alt={photoAlt(photo)}
          loading="lazy"
          className="aspect-[3/4] w-full object-cover object-top"
        />
      )}
      <div className="p-3">
        {name && (
          <h3 className="text-sm font-medium group-hover:text-[color:var(--accent)]">
            {name}
          </h3>
        )}
        {caption && <p className="text-xs text-[color:var(--muted)]">{caption}</p>}
        {(photo.year || pageCount > 1) && (
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            {[photo.year, pageCount > 1 ? `${pageCount} sivua` : ""].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    </Link>
  );
}
