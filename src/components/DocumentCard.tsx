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
}: {
  photo: Photo;
  // Name of the multi-page document this card stands for, and its page count.
  series?: string;
  pageCount?: number;
}) {
  const name = series || photo.title;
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
        {(photo.year || pageCount > 1) && (
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            {[photo.year, pageCount > 1 ? `${pageCount} sivua` : ""].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    </Link>
  );
}
