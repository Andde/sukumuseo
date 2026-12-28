"use client";

import { useId } from "react";

// Series name + page number of a multi-page document. The name autocompletes
// from the series that already exist, so pages end up under one spelling.
export default function SeriesFields({
  names,
  series,
  page,
  onSeries,
  onPage,
  disabled,
}: {
  names: string[];
  series: string;
  page: string;
  onSeries: (v: string) => void;
  onPage: (v: string) => void;
  disabled?: boolean;
}) {
  const listId = useId();
  const cls =
    "px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)] disabled:opacity-60";
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
      <label className="grid gap-1">
        <span className="font-medium">Monisivuisen asiakirjan nimi</span>
        <input
          type="text"
          list={listId}
          value={series}
          disabled={disabled}
          onChange={(e) => onSeries(e.target.value)}
          placeholder="esim. Perhekuntalehti Hirvonen 1925"
          maxLength={120}
          className={cls}
        />
        <datalist id={listId}>
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <span className="text-xs text-[color:var(--muted)]">
          Jätä tyhjäksi, jos asiakirja on yksi sivu. Saman nimen sivut näytetään
          yhtenä kokonaisuutena.
        </span>
      </label>
      <label className="grid gap-1">
        <span className="font-medium">Sivu</span>
        <input
          type="number"
          min={1}
          value={page}
          disabled={disabled || !series.trim()}
          onChange={(e) => onPage(e.target.value)}
          placeholder="1"
          className={cls}
        />
      </label>
    </div>
  );
}
