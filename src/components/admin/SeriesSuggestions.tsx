"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type Suggestion = {
  key: string;
  prefix: string;
  pages: { id: string; n: number; thumb: string }[];
};

// Photos whose file names share a prefix and a running number: one click
// turns them into a multi-page document.
export default function SeriesSuggestions({
  suggestions,
  folders,
}: {
  suggestions: Suggestion[];
  folders: string[];
}) {
  return (
    <ul className="mt-4 grid gap-3">
      {suggestions.map((s) => (
        <Row key={s.key} s={s} folders={folders} />
      ))}
    </ul>
  );
}

function Row({ s, folders }: { s: Suggestion; folders: string[] }) {
  const router = useRouter();
  const [name, setName] = useState(s.prefix);
  const [folder, setFolder] = useState("");
  const [makeDocument, setMakeDocument] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/photos/series/group", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: s.pages.map((p) => p.id),
          name,
          folder,
          makeDocument,
        }),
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

  const cls =
    "rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-1.5 text-sm";
  return (
    <li className="grid gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
      <ul className="flex flex-wrap gap-2">
        {s.pages.map((p) => (
          <li key={p.id}>
            <a
              href={`/admin/photos/${p.id}`}
              target="_blank"
              rel="noreferrer"
              className="block w-16 overflow-hidden rounded border border-[color:var(--border)] bg-[color:var(--card)] text-center text-xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumb} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover object-top" />
              <span className="block py-0.5">{p.n}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Asiakirjan nimi"
          maxLength={120}
          className={`${cls} min-w-0 flex-1`}
        />
        <input
          type="text"
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          list="suggestion-folder-names"
          placeholder="Kansio"
          aria-label="Kansio"
          maxLength={120}
          className={`${cls} w-48`}
        />
        <datalist id="suggestion-folder-names">
          {folders.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={makeDocument} onChange={(e) => setMakeDocument(e.target.checked)} />
          Siirrä asiakirjoiksi
        </label>
        <button
          type="button"
          onClick={() => void create()}
          disabled={busy || !name.trim()}
          className="rounded-md bg-[color:var(--accent)] px-3 py-1.5 text-sm text-white disabled:opacity-60"
        >
          {busy ? "Luodaan…" : `Luo asiakirja (${s.pages.length} sivua)`}
        </button>
      </div>
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
