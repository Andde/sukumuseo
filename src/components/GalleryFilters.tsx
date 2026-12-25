"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GalleryFilter } from "@/lib/gallery";

export type FilterOption = { value: string; label: string; count: number };

// Filter bar of the photo gallery. Every change updates the URL right away.
export default function GalleryFilters({
  filter,
  persons,
  places,
  decades,
}: {
  filter: GalleryFilter;
  persons: FilterOption[];
  places: FilterOption[];
  decades: FilterOption[];
}) {
  const router = useRouter();
  const [q, setQ] = useState(filter.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow the URL when it changes from elsewhere (e.g. "Tyhjennä").
  useEffect(() => {
    setQ(filter.q ?? "");
  }, [filter.q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: GalleryFilter) => {
    const p = new URLSearchParams();
    for (const k of ["person", "place", "decade", "q"] as const) {
      if (next[k]) p.set(k, next[k]!);
    }
    const qs = p.toString();
    router.replace(qs ? `/photos?${qs}` : "/photos", { scroll: false });
  };

  const selectCls =
    "min-w-0 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-2 text-sm focus:outline-none focus:border-[color:var(--accent)]";

  const select = (
    key: "person" | "place" | "decade",
    label: string,
    allLabel: string,
    options: FilterOption[],
  ) => (
    <label className="grid gap-1 min-w-0">
      <span className="text-xs font-medium text-[color:var(--muted)]">
        {label}
      </span>
      <select
        value={filter[key] ?? ""}
        onChange={(e) => go({ ...filter, q, [key]: e.target.value || undefined })}
        className={selectCls}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({o.count})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 p-4 rounded-md border border-[color:var(--border)] bg-[color:var(--card)]">
      <label className="grid gap-1 min-w-0">
        <span className="text-xs font-medium text-[color:var(--muted)]">Haku</span>
        <input
          type="search"
          value={q}
          placeholder="Otsikko, kuvaus tai aihe…"
          onChange={(e) => {
            const v = e.target.value;
            setQ(v);
            clearTimeout(timer.current);
            timer.current = setTimeout(
              () => go({ ...filter, q: v.trim() || undefined }),
              300,
            );
          }}
          className={selectCls}
        />
      </label>
      {select("person", "Henkilö", "Kaikki henkilöt", persons)}
      {select("place", "Paikka", "Kaikki paikat", places)}
      {select("decade", "Vuosikymmen", "Kaikki vuodet", decades)}
    </div>
  );
}
