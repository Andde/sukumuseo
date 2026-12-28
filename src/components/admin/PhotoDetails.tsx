"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DOCUMENT_TAG, kindOf, type KindValue } from "@/lib/photoKind";
import SeriesFields from "@/components/admin/SeriesFields";
import type { Photo } from "@/lib/types";

type Option = { id: string; name: string };

// Edits a photo's display name and other descriptive fields. Faces/persons
// are handled by FaceTagger, the image itself by PhotoEnhancer.
export default function PhotoDetails({
  photo,
  places,
  seriesNames,
  folderNames,
}: {
  photo: Photo;
  places: Option[];
  seriesNames: string[];
  folderNames: string[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(photo.title);
  const [description, setDescription] = useState(photo.description ?? "");
  const [year, setYear] = useState(photo.year?.toString() ?? "");
  const [placeId, setPlaceId] = useState(photo.placeId ?? "");
  const [tags, setTags] = useState((photo.tags ?? []).join(", "));
  const [kind, setKind] = useState<KindValue>(kindOf(photo));
  const doc = kind !== "";
  const [series, setSeries] = useState(photo.series ?? "");
  const [page, setPage] = useState(photo.page?.toString() ?? "");
  const [folder, setFolder] = useState(photo.folder ?? "");
  const [noPeople, setNoPeople] = useState(!!photo.noPeople);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          year: year.trim() ? Number(year) : null,
          placeId,
          kind,
          // Multi-page series only apply to documents.
          series: doc ? series : "",
          page: doc && page.trim() ? Number(page) : null,
          folder: doc ? folder : "",
          noPeople,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            // Old family sheets were marked with this tag; the toggle below
            // is the one source of truth now.
            .filter((t) => doc || t !== DOCUMENT_TAG),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const touch = () => setSaved(false);

  return (
    <form
      onSubmit={save}
      className="grid gap-4 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4 text-sm"
    >
      <h2 className="font-semibold">Kuvan tiedot</h2>

      <label className="grid gap-1">
        <span className="font-medium">Nimi</span>
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            touch();
          }}
          placeholder="Ei näyttönimeä"
          className={inputCls}
        />
        {photo.originalFilename && photo.originalFilename !== title && (
          <span className="text-xs text-[color:var(--muted)]">
            Tiedoston alkuperäinen nimi: {photo.originalFilename}
          </span>
        )}
      </label>

      <label className="grid gap-1">
        <span className="font-medium">Kuvaus</span>
        <textarea
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            touch();
          }}
          rows={3}
          className={inputCls}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-medium">Vuosi</span>
          <input
            type="number"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              touch();
            }}
            placeholder="1954"
            className={inputCls}
          />
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Paikka</span>
          <select
            value={placeId}
            onChange={(e) => {
              setPlaceId(e.target.value);
              touch();
            }}
            className={inputCls}
          >
            <option value="">— ei valittu —</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="grid gap-1">
        <span className="font-medium">Aiheet (pilkulla erotettuna)</span>
        <input
          type="text"
          value={tags}
          onChange={(e) => {
            setTags(e.target.value);
            touch();
          }}
          placeholder="häät, kesä, mökki"
          className={inputCls}
        />
      </label>

      <label className="grid gap-1">
        <span className="font-medium">Kuvan laji</span>
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as KindValue);
            touch();
          }}
          className={inputCls}
        >
          <option value="">Valokuva</option>
          <option value="document">Asiakirja (perhekuntalehti, kirje, lehtileike)</option>
          <option value="obituary">Kuolinilmoitus</option>
        </select>
        <span className="text-xs text-[color:var(--muted)]">
          Asiakirjat ja kuolinilmoitukset näytetään Historia-sivulla eivätkä
          kuvagalleriassa.
        </span>
      </label>

      {doc && (
        <SeriesFields
          names={seriesNames}
          folders={folderNames}
          folder={folder}
          onFolder={(v) => {
            setFolder(v);
            touch();
          }}
          series={series}
          page={page}
          onSeries={(v) => {
            setSeries(v);
            touch();
          }}
          onPage={(v) => {
            setPage(v);
            touch();
          }}
        />
      )}

      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={noPeople}
          onChange={(e) => {
            setNoPeople(e.target.checked);
            touch();
          }}
          className="mt-1"
        />
        <span>
          <span className="font-medium">Kuvassa ei ole henkilöitä</span>
          <span className="block text-xs text-[color:var(--muted)]">
            Maisema, rakennus tms. Muuten kuva, jossa ei ole nimettyjä
            henkilöitä, näkyy galleriassa kansiossa &quot;Tuntemattomia
            henkilöitä&quot;.
          </span>
        </span>
      </label>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white disabled:opacity-60"
        >
          {busy ? "Tallennetaan…" : "Tallenna tiedot"}
        </button>
        {saved && <span className="text-green-600">Tallennettu ✓</span>}
        {error && (
          <span className="text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}

const inputCls =
  "px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)]";
