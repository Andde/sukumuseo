"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sized, MEDIUM_WIDTH } from "@/lib/photoUrl";

export type PairSide = {
  id: string;
  title: string;
  imageUrl: string;
  details: string[];
  recommended: boolean;
};

// Two photos that look the same: choose which one stays (the other is folded
// into it) or say they are different pictures.
export default function DuplicatePair({
  a,
  b,
  distance,
}: {
  a: PairSide;
  b: PairSide;
  distance: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  function merge(keep: PairSide, drop: PairSide) {
    if (
      !window.confirm(
        `Säilytetäänkö "${keep.title || "(nimetön kuva)"}" ja yhdistetäänkö toinen siihen?\n\nPuuttuvat tiedot (nimi, vuosi, paikka, henkilöt, aiheet) siirtyvät säilytettävälle kuvalle, ja viittaukset toiseen kuvaan osoitetaan siihen. Toinen kuva poistuu. Voit perua Muutoshistoriasta.`,
      )
    ) {
      return;
    }
    void call("/api/photos/merge", { keepId: keep.id, removeId: drop.id });
  }

  return (
    <li className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          [a, b],
          [b, a],
        ].map(([side, other]) => (
          <div key={side.id} className="grid content-start gap-2 text-sm">
            <Link href={`/admin/photos/${side.id}`} target="_blank">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sized(side.imageUrl, MEDIUM_WIDTH)}
                alt={side.title}
                loading="lazy"
                className="max-h-72 w-full rounded border border-[color:var(--border)] object-contain bg-black/5"
              />
            </Link>
            <div>
              <div className="font-medium">
                {side.title || "(nimetön kuva)"}
                {side.recommended && (
                  <span className="ml-2 rounded-full bg-green-600/15 px-2 py-0.5 text-xs font-normal text-green-700">
                    suositus: säilytä
                  </span>
                )}
              </div>
              <ul className="text-xs text-[color:var(--muted)]">
                {side.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => merge(side, other)}
              className="justify-self-start rounded-md bg-[color:var(--accent)] px-3 py-1.5 text-white disabled:opacity-60"
            >
              Säilytä tämä, yhdistä toinen siihen
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
        <span>{distance === 0 ? "Täsmälleen sama kuva" : `Samankaltaisuus: ${64 - distance}/64`}</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void call("/api/photos/not-duplicate", { a: a.id, b: b.id })}
          className="text-[color:var(--accent)] hover:underline disabled:opacity-60"
        >
          Nämä ovat eri kuvia
        </button>
        {error && (
          <span className="text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </li>
  );
}
