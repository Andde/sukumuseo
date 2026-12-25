import Link from "next/link";
import type { Place } from "@/lib/types";
import CoverImage from "./CoverImage";

export default function PlaceCard({
  place,
  cover,
}: {
  place: Place;
  cover?: string;
}) {
  return (
    <Link
      href={`/places/${place.id}`}
      className="group block rounded-md border border-[color:var(--border)] bg-[color:var(--card)] overflow-hidden hover:shadow-md transition-shadow"
    >
      {cover && <CoverImage src={cover} alt={place.name} aspect="aspect-[16/9]" />}
      <div className="p-5">
        <h3 className="text-lg font-semibold group-hover:text-[color:var(--accent)]">
          {place.name}
        </h3>
        {place.municipality && (
          <p className="text-sm text-[color:var(--muted)] mt-1">
            {place.municipality}
          </p>
        )}
        {place.description && (
          <p className="text-sm mt-3 line-clamp-3">{place.description}</p>
        )}
      </div>
    </Link>
  );
}
