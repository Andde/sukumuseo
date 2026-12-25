"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import PersonPicker from "@/components/admin/PersonPicker";
import { makeFilenameParser, type PersonLite } from "@/lib/filenameInfo";
import { uploadPhotoFile, type UploadMode } from "@/lib/uploadClient";

type PersonOption = PersonLite & { detail: string };
type Option = { id: string; name: string };

type Row = {
  key: string;
  file: File;
  previewUrl: string;
  title: string;
  year: string;
  placeId: string;
  newPlace: string;
  placeSuggestions: string[];
  tags: string;
  // People who are certainly the ones named in the file name.
  picked: string[];
  // Namesakes: the file name matches several people, the user chooses.
  choices: { text: string; candidateIds: string[]; chosen: string }[];
  // Names that are not in the register yet.
  newNames: { name: string; on: boolean }[];
  addOpen: boolean;
  status: "ready" | "uploading" | "done" | "error";
  error?: string;
  photoId?: string;
};

export default function BulkUploadForm({
  persons,
  places,
  tags,
  mode,
}: {
  persons: PersonOption[];
  places: Option[];
  tags: string[];
  mode: UploadMode;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [defaultPlace, setDefaultPlace] = useState("");
  const [sharedTags, setSharedTags] = useState("");
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const rowsRef = useRef<Row[]>([]);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const personById = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const parse = useMemo(
    () => makeFilenameParser({ persons, places, tags }),
    [persons, places, tags],
  );
  const pickOptions = useMemo(
    () => persons.map((p) => ({ id: p.id, name: p.fullName, detail: p.detail })),
    [persons],
  );

  // Preview URLs are released when the page closes.
  useEffect(() => {
    return () => rowsRef.current.forEach((r) => URL.revokeObjectURL(r.previewUrl));
  }, []);

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const fresh: Row[] = [...list]
      .filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, "fi", { numeric: true }))
      .map((file, i) => {
        const info = parse(file.name);
        const picked: string[] = [];
        const choices: Row["choices"] = [];
        for (const p of info.people) {
          if (p.candidateIds.length === 1) {
            if (!picked.includes(p.candidateIds[0])) picked.push(p.candidateIds[0]);
          } else {
            choices.push({ text: p.text, candidateIds: p.candidateIds, chosen: "" });
          }
        }
        return {
          key: `${Date.now()}-${i}-${file.name}`,
          file,
          previewUrl: URL.createObjectURL(file),
          title: info.title,
          year: info.year ? String(info.year) : "",
          placeId: info.placeId ?? "",
          newPlace: "",
          placeSuggestions: info.newPlaceSuggestions,
          tags: info.tags.join(", "),
          picked,
          choices,
          newNames: info.newPeople.map((n) => ({ name: n.name, on: n.likely })),
          addOpen: false,
          status: "ready" as const,
        };
      });
    setRows((prev) => [...prev, ...fresh]);
  }

  function patch(key: string, change: Partial<Row> | ((r: Row) => Partial<Row>)) {
    setRows((prev) =>
      prev.map((r) =>
        r.key === key ? { ...r, ...(typeof change === "function" ? change(r) : change) } : r,
      ),
    );
  }

  function removeRow(key: string) {
    setRows((prev) => {
      const gone = prev.find((r) => r.key === key);
      if (gone) URL.revokeObjectURL(gone.previewUrl);
      return prev.filter((r) => r.key !== key);
    });
  }

  async function run() {
    stopRef.current = false;
    setRunning(true);
    // One at a time: every upload rewrites the shared photo/person lists.
    for (const r of rowsRef.current) {
      if (stopRef.current) break;
      if (r.status === "done") continue;
      patch(r.key, { status: "uploading", error: undefined });
      try {
        const personIds = [
          ...new Set([...r.picked, ...r.choices.map((c) => c.chosen).filter(Boolean)]),
        ];
        const tagList = [...r.tags.split(","), ...sharedTags.split(",")]
          .map((t) => t.trim())
          .filter(Boolean);
        const id = await uploadPhotoFile(
          r.file,
          {
            title: r.title.trim(),
            year: r.year.trim(),
            placeId: r.placeId || defaultPlace,
            newPlaceName: r.newPlace.trim(),
            personIds: personIds.join(","),
            newPersonNames: r.newNames
              .filter((n) => n.on && n.name.trim())
              .map((n) => n.name.trim().replace(/,/g, " "))
              .join(","),
            tags: [...new Set(tagList)].join(","),
          },
          mode,
        );
        patch(r.key, { status: "done", photoId: id });
      } catch (e) {
        patch(r.key, {
          status: "error",
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    setRunning(false);
  }

  const waiting = rows.filter((r) => r.status !== "done");
  const done = rows.filter((r) => r.status === "done").length;
  const unresolved = rows.reduce(
    (n, r) => n + r.choices.filter((c) => !c.chosen).length,
    0,
  );

  return (
    <div className="grid gap-6">
      <div className="rounded-md border border-dashed border-[color:var(--border)] bg-[color:var(--card)] p-4 grid gap-2 text-sm">
        <label className="font-medium" htmlFor="bulk-files">
          Valitse kuvat
        </label>
        <input
          id="bulk-files"
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          disabled={running}
        />
        <p className="text-xs text-[color:var(--muted)]">
          Henkilöt, paikka, vuosi ja aiheet luetaan tiedostonimestä, esim.{" "}
          <em>Anders ja Eva Hirvonen Virsto 1925.jpg</em>. Voit tarkistaa ja
          korjata ne ennen latausta. Mitään ei luoda ennen kuin painat
          &ldquo;Lataa&rdquo;.
        </p>
      </div>

      {rows.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <label className="grid gap-1">
              <span className="font-medium">Oletuspaikka kuville, joille nimi ei kerro paikkaa</span>
              <select
                value={defaultPlace}
                onChange={(e) => setDefaultPlace(e.target.value)}
                className={inputCls}
              >
                <option value="">— ei oletusta —</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="font-medium">Aiheet kaikille (pilkulla erotettuna)</span>
              <input
                type="text"
                value={sharedTags}
                onChange={(e) => setSharedTags(e.target.value)}
                placeholder="esim. sukukokous"
                className={inputCls}
              />
            </label>
          </div>

          <ul className="grid gap-4">
            {rows.map((r) => (
              <RowCard
                key={r.key}
                row={r}
                places={places}
                pickOptions={pickOptions}
                personById={personById}
                disabled={running}
                onPatch={(change) => patch(r.key, change)}
                onRemove={() => removeRow(r.key)}
              />
            ))}
          </ul>

          <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-[color:var(--border)] bg-[color:var(--background)] px-4 py-3">
            <button
              type="button"
              onClick={() => void run()}
              disabled={running || waiting.length === 0}
              className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white text-sm font-medium disabled:opacity-60"
            >
              {running
                ? `Ladataan… ${done}/${rows.length}`
                : waiting.length === rows.length
                  ? `Lataa ${rows.length} kuvaa`
                  : `Lataa loput (${waiting.length})`}
            </button>
            {running && (
              <button
                type="button"
                onClick={() => {
                  stopRef.current = true;
                }}
                className="px-3 py-2 rounded-md border border-[color:var(--border)] text-sm"
              >
                Keskeytä
              </button>
            )}
            {unresolved > 0 && !running && (
              <span className="text-xs text-amber-700 dark:text-amber-400">
                {unresolved} samannimistä henkilöä odottaa valintaa. Ilman
                valintaa heitä ei liitetä kuvaan.
              </span>
            )}
            {done > 0 && !running && (
              <Link
                href="/admin/photos?filter=untagged"
                className="text-sm text-[color:var(--accent)] hover:underline"
              >
                Merkitse kasvot ladatuista kuvista →
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function RowCard({
  row: r,
  places,
  pickOptions,
  personById,
  disabled,
  onPatch,
  onRemove,
}: {
  row: Row;
  places: Option[];
  pickOptions: { id: string; name: string; detail: string }[];
  personById: Map<string, PersonOption>;
  disabled: boolean;
  onPatch: (change: Partial<Row> | ((r: Row) => Partial<Row>)) => void;
  onRemove: () => void;
}) {
  const locked = disabled || r.status === "uploading" || r.status === "done";
  const tone =
    r.status === "done"
      ? "border-green-500/60"
      : r.status === "error"
        ? "border-red-500/60"
        : "border-[color:var(--border)]";

  return (
    <li className={`rounded-md border ${tone} bg-[color:var(--card)] p-3 grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]`}>
      <div className="grid gap-1 content-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={r.previewUrl}
          alt=""
          className="aspect-square w-full rounded object-cover"
        />
        <span className="text-[10px] text-[color:var(--muted)] break-all">
          {r.file.name}
        </span>
      </div>

      <div className="grid gap-2 text-sm">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_90px]">
          <input
            type="text"
            value={r.title}
            disabled={locked}
            onChange={(e) => onPatch({ title: e.target.value })}
            placeholder="Otsikko (tyhjänä käytetään tiedostonimeä)"
            aria-label="Otsikko"
            className={inputCls}
          />
          <input
            type="number"
            value={r.year}
            disabled={locked}
            onChange={(e) => onPatch({ year: e.target.value })}
            placeholder="Vuosi"
            aria-label="Vuosi"
            className={inputCls}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {r.picked.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-full border border-[color:var(--accent)] bg-[color:var(--accent)]/10 px-2 py-0.5 text-xs"
              title={personById.get(id)?.detail}
            >
              {personById.get(id)?.fullName ?? id}
              {!locked && (
                <button
                  type="button"
                  aria-label="Poista"
                  onClick={() => onPatch({ picked: r.picked.filter((x) => x !== id) })}
                  className="text-red-600"
                >
                  ×
                </button>
              )}
            </span>
          ))}
          {!locked && (
            <button
              type="button"
              onClick={() => onPatch({ addOpen: !r.addOpen })}
              className="text-xs text-[color:var(--accent)] hover:underline"
            >
              + henkilö
            </button>
          )}
        </div>

        {r.choices.map((c, i) => (
          <label key={i} className="grid gap-1 rounded border border-amber-400/60 bg-amber-500/10 p-2 text-xs">
            <span>
              Nimellä <strong>{c.text}</strong> löytyy useita henkilöitä. Kuka heistä?
            </span>
            <select
              value={c.chosen}
              disabled={locked}
              onChange={(e) =>
                onPatch({
                  choices: r.choices.map((x, k) =>
                    k === i ? { ...x, chosen: e.target.value } : x,
                  ),
                })
              }
              className={inputCls}
            >
              <option value="">— ei ketään / päätän myöhemmin —</option>
              {c.candidateIds.map((id) => (
                <option key={id} value={id}>
                  {personById.get(id)?.fullName}
                  {personById.get(id)?.detail ? ` · ${personById.get(id)?.detail}` : ""}
                </option>
              ))}
            </select>
          </label>
        ))}

        {r.newNames.length > 0 && (
          <div className="grid gap-1">
            {r.newNames.map((n, i) => (
              <label key={i} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={n.on}
                  disabled={locked}
                  onChange={(e) =>
                    onPatch({
                      newNames: r.newNames.map((x, k) =>
                        k === i ? { ...x, on: e.target.checked } : x,
                      ),
                    })
                  }
                />
                <span className="text-[color:var(--muted)]">Luo uusi henkilö:</span>
                <input
                  type="text"
                  value={n.name}
                  disabled={locked}
                  onChange={(e) =>
                    onPatch({
                      newNames: r.newNames.map((x, k) =>
                        k === i ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                  className={`${inputCls} py-1 flex-1`}
                />
              </label>
            ))}
          </div>
        )}

        {r.addOpen && !locked && (
          <PersonPicker
            persons={pickOptions.filter((p) => !r.picked.includes(p.id))}
            recentIds={[]}
            onPick={(id) =>
              onPatch({ picked: [...r.picked, id], addOpen: false })
            }
            onCreate={async (text) =>
              onPatch({
                newNames: [...r.newNames, { name: text, on: true }],
                addOpen: false,
              })
            }
          />
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-1">
            <select
              value={r.placeId}
              disabled={locked}
              onChange={(e) => onPatch({ placeId: e.target.value })}
              aria-label="Paikka"
              className={inputCls}
            >
              <option value="">— paikka —</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={r.newPlace}
              disabled={locked}
              onChange={(e) => onPatch({ newPlace: e.target.value })}
              placeholder="tai uusi paikka"
              aria-label="Uusi paikka"
              className={inputCls}
            />
            {!locked && !r.newPlace && r.placeSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1 text-xs">
                <span className="text-[color:var(--muted)]">Uusi paikka?</span>
                {r.placeSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onPatch({ newPlace: s, placeId: "" })}
                    className="rounded-full border border-[color:var(--border)] px-2 hover:border-[color:var(--accent)]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            type="text"
            value={r.tags}
            disabled={locked}
            onChange={(e) => onPatch({ tags: e.target.value })}
            placeholder="Aiheet, pilkulla erotettuna"
            aria-label="Aiheet"
            className={`${inputCls} self-start`}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span>
            {r.status === "uploading" && "Ladataan…"}
            {r.status === "done" && (
              <span className="text-green-600">
                Ladattu ✓{" "}
                <Link
                  href={`/admin/photos/${r.photoId}`}
                  className="text-[color:var(--accent)] hover:underline"
                >
                  avaa
                </Link>
              </span>
            )}
            {r.status === "error" && (
              <span className="text-red-600" role="alert">
                Epäonnistui: {r.error}
              </span>
            )}
          </span>
          {!locked && (
            <button type="button" onClick={onRemove} className="text-red-600 hover:underline">
              poista listalta
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

const inputCls =
  "px-2 py-1.5 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)] disabled:opacity-60";
