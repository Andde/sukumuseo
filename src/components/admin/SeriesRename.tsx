"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Rename a multi-page document. A name that already exists joins the two.
export default function SeriesRename({
  name,
  folder,
  folders,
}: {
  name: string;
  folder: string;
  folders: string[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [folderValue, setFolderValue] = useState(folder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim() || (value.trim() === name && folderValue.trim() === folder)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/photos/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: name, to: value, folder: folderValue }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2 text-sm">
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={120}
        aria-label="Asiakirjan nimi"
        className="min-w-0 flex-1 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-1.5"
      />
      <input
        type="text"
        value={folderValue}
        onChange={(e) => setFolderValue(e.target.value)}
        list="series-folder-names"
        placeholder="Kansio"
        maxLength={120}
        aria-label="Kansio"
        className="w-48 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-1.5"
      />
      <datalist id="series-folder-names">
        {folders.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <button
        type="submit"
        disabled={
          busy || !value.trim() || (value.trim() === name && folderValue.trim() === folder)
        }
        className="rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)] disabled:opacity-50"
      >
        {busy ? "Tallennetaan…" : "Tallenna"}
      </button>
      {error && (
        <span className="text-red-600" role="alert">
          {error}
        </span>
      )}
    </form>
  );
}
