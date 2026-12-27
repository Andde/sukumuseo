import Link from "next/link";
import { sized, THUMB_WIDTH } from "@/lib/photoUrl";
import type { SimilarMatch } from "@/lib/similarClient";

// "This looks like a photo you already have": thumbnails with links.
export default function SimilarList({ matches }: { matches: SimilarMatch[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {matches.map((m) => (
        <li key={m.id}>
          <Link
            href={`/admin/photos/${m.id}`}
            target="_blank"
            className="flex items-center gap-2 rounded border border-amber-500/50 bg-[color:var(--background)] p-1 pr-2 text-xs hover:border-[color:var(--accent)]"
          >
            {m.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sized(m.imageUrl, THUMB_WIDTH)}
                alt=""
                className="h-12 w-12 rounded object-cover"
              />
            )}
            <span>
              {m.title || "(nimetön kuva)"}
              {m.year ? ` · ${m.year}` : ""}
              <span className="block text-[color:var(--muted)]">
                {m.distance === 0 ? "täsmälleen sama" : "hyvin samanlainen"} ↗
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
