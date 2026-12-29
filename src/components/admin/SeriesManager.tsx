"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import SeriesRename from "@/components/admin/SeriesRename";

export type ManagedSeries = {
  name: string;
  folder: string;
  pages: { id: string; page?: number; thumb: string }[];
};

async function post(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
}

const field =
  "rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-1.5 text-sm";
const button =
  "rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm hover:border-[color:var(--accent)] disabled:opacity-50";

// Management of the multi-page documents: pick pages (from any document) and
// move them to another or a new document, take them out of a document, join
// whole documents, put pages in order.
export default function SeriesManager({
  series,
  folders,
}: {
  series: ManagedSeries[];
  folders: string[];
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const names = series.map((s) => s.name);
  const exists = names.some((n) => n.trim().toLowerCase() === target.trim().toLowerCase());
  // Picked pages in the order they are shown.
  const ordered = series.flatMap((s) => s.pages.map((p) => p.id)).filter((id) => picked.includes(id));

  async function run(action: () => Promise<void>, clear = true) {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (clear) setPicked([]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  function move(s: ManagedSeries, index: number, by: -1 | 1) {
    const ids = s.pages.map((p) => p.id);
    const j = index + by;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    void run(() => post("/api/photos/series/reorder", { ids }), false);
  }

  function join(s: ManagedSeries, into: string) {
    if (!into) return;
    if (!window.confirm(`Yhdistetäänkö "${s.name}" asiakirjaan "${into}"? Sivut tulevat sen loppuun.`)) return;
    void run(() => post("/api/photos/series/move", { ids: s.pages.map((p) => p.id), to: into }));
  }

  return (
    <div className="mt-6">
      {picked.length > 0 && (
        <div className="sticky top-0 z-10 mb-4 grid gap-2 rounded-md border border-[color:var(--accent)] bg-[color:var(--card)] p-3 shadow">
          <p className="text-sm font-medium">
            {picked.length} {picked.length === 1 ? "sivu valittu" : "sivua valittu"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              list="manage-series-names"
              placeholder="Asiakirja, johon siirretään (uusi tai olemassa oleva)"
              aria-label="Kohdeasiakirja"
              maxLength={120}
              className={`${field} min-w-0 flex-1`}
            />
            <datalist id="manage-series-names">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            {!exists && target.trim() && (
              <>
                <input
                  type="text"
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  list="manage-folder-names"
                  placeholder="Uuden asiakirjan kansio"
                  aria-label="Uuden asiakirjan kansio"
                  maxLength={120}
                  className={`${field} w-52`}
                />
                <datalist id="manage-folder-names">
                  {folders.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </>
            )}
            <button
              type="button"
              disabled={busy || !target.trim()}
              onClick={() =>
                void run(() =>
                  post("/api/photos/series/move", { ids: ordered, to: target, folder }),
                )
              }
              className="rounded-md bg-[color:var(--accent)] px-3 py-1.5 text-sm text-white disabled:opacity-60"
            >
              {exists ? "Siirrä asiakirjaan" : "Luo uusi asiakirja"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => post("/api/photos/series/move", { ids: ordered, to: "" }))}
              className={button}
            >
              Irrota asiakirjasta (yksittäisiksi)
            </button>
            <button type="button" disabled={busy} onClick={() => setPicked([])} className={button}>
              Tyhjennä valinta
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mb-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <ul className="grid gap-4">
        {series.map((s) => (
          <li
            key={s.name}
            className="grid gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3"
          >
            <SeriesRename name={s.name} folder={s.folder} folders={folders} />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--muted)]">
              <span>{s.pages.length} sivua</span>
              <button
                type="button"
                className="underline"
                onClick={() => setPicked((cur) => [...new Set([...cur, ...s.pages.map((p) => p.id)])])}
              >
                valitse kaikki
              </button>
              {names.length > 1 && (
                <label className="ml-auto flex items-center gap-2">
                  Yhdistä toiseen:
                  <select
                    value=""
                    disabled={busy}
                    onChange={(e) => join(s, e.target.value)}
                    className={`${field} py-1`}
                  >
                    <option value="">valitse asiakirja…</option>
                    {names
                      .filter((n) => n !== s.name)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
            <ul className="flex flex-wrap gap-3">
              {s.pages.map((p, i) => (
                <li key={p.id} className="w-24 text-center text-xs">
                  <label className="relative block cursor-pointer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumb}
                      alt=""
                      loading="lazy"
                      className={`aspect-[3/4] w-full rounded border object-cover object-top ${
                        picked.includes(p.id)
                          ? "border-[color:var(--accent)] ring-2 ring-[color:var(--accent)]"
                          : "border-[color:var(--border)]"
                      }`}
                    />
                    <input
                      type="checkbox"
                      checked={picked.includes(p.id)}
                      onChange={() => toggle(p.id)}
                      aria-label={`Valitse sivu ${i + 1}`}
                      className="absolute left-1 top-1 h-5 w-5"
                    />
                  </label>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={busy || i === 0}
                      onClick={() => move(s, i, -1)}
                      aria-label="Siirrä sivua aiemmaksi"
                      className="rounded border border-[color:var(--border)] px-1.5 disabled:opacity-30"
                    >
                      ←
                    </button>
                    <Link href={`/admin/photos/${p.id}`} className="hover:underline">
                      s. {p.page ?? i + 1}
                    </Link>
                    <button
                      type="button"
                      disabled={busy || i === s.pages.length - 1}
                      onClick={() => move(s, i, 1)}
                      aria-label="Siirrä sivua myöhemmäksi"
                      className="rounded border border-[color:var(--border)] px-1.5 disabled:opacity-30"
                    >
                      →
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Rename or remove the folders of the History page. A name that exists joins
// the two folders.
export function FolderManager({ folders }: { folders: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  if (folders.length === 0) return null;

  async function save(from: string, to: string) {
    setBusy(true);
    setError(null);
    try {
      await post("/api/photos/folder", { from, to });
      setValues((cur) => ({ ...cur, [from]: to }));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Kansiot</h2>
      <p className="mt-1 text-sm text-[color:var(--muted)]">
        Kansion nimen vaihto koskee kaikkia sen asiakirjoja. Jos annat nimeksi jo olemassa olevan
        kansion nimen, kansiot yhdistyvät. Tyhjä nimi poistaa kansion, ja asiakirjat siirtyvät
        kohtaan &quot;Muut asiakirjat&quot;.
      </p>
      <ul className="mt-3 grid gap-2">
        {folders.map((f) => {
          const value = values[f] ?? f;
          return (
            <li key={f} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={value}
                onChange={(e) => setValues((cur) => ({ ...cur, [f]: e.target.value }))}
                maxLength={120}
                aria-label={`Kansion ${f} nimi`}
                className={`${field} min-w-0 flex-1`}
              />
              <button
                type="button"
                disabled={busy || value.trim() === f}
                onClick={() => {
                  if (value.trim() === "" && !window.confirm(`Poistetaanko kansio "${f}"? Asiakirjat säilyvät.`)) return;
                  void save(f, value);
                }}
                className={button}
              >
                {value.trim() === "" ? "Poista kansio" : "Tallenna"}
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
