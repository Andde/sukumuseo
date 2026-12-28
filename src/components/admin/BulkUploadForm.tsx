"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import ImageCropModal from "@/components/admin/ImageCropModal";
import PersonPicker from "@/components/admin/PersonPicker";
import { makeFilenameParser, type PersonLite } from "@/lib/filenameInfo";
import { registerPhoto, stagePhotoFile, type UploadMode } from "@/lib/uploadClient";
import { DUPLICATE_MAX_DISTANCE, hashDistance } from "@/lib/phash";
import { hashOfFile } from "@/lib/phashClient";
import { findSimilar, type SimilarMatch } from "@/lib/similarClient";
import { isPdf, renderPdf } from "@/lib/pdfPages";
import { groupNumbered } from "@/lib/numbered";
import SimilarList from "@/components/admin/SimilarList";
import type { KindValue } from "@/lib/photoKind";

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
  placeOpen: boolean;
  placeSuggestions: string[];
  tags: string;
  kind: KindValue;
  // Multi-page document: series name and page number (documents only).
  series: string;
  page: string;
  // Page text from a PDF's text layer (only when asked for).
  description: string;
  // Folder the file came from when a folder was chosen (the directory it is in),
  // and the folder above it in a nested folder pick: the collection ("kansio")
  // the document is filed under.
  folder?: string;
  collection?: string;
  // People who are certainly the ones named in the file name.
  picked: string[];
  // Namesakes: the file name matches several people, the user chooses.
  choices: { text: string; candidateIds: string[]; chosen: string }[];
  // Names that are not in the register yet.
  newNames: { name: string; on: boolean }[];
  addOpen: boolean;
  status: "ready" | "uploading" | "done" | "error";
  // Duplicate check: picture hash, stored photos that look the same, or an
  // earlier file of this batch that does. Such rows are left out of the upload
  // unless "Lataa silti" is ticked.
  hash?: string;
  similar: SimilarMatch[];
  inBatchWith?: string;
  allowDup: boolean;
  // A document whose file name is already stored as a document.
  nameDup?: boolean;
  error?: string;
  photoId?: string;
};

// Image bytes go to storage a few at a time; registering photos is one at a
// time because every registration rewrites the shared photo/person lists.
const PARALLEL_STAGING = 3;

export default function BulkUploadForm({
  persons,
  places,
  tags,
  seriesNames,
  folderNames,
  storedDocumentNames,
  mode,
}: {
  persons: PersonOption[];
  places: Option[];
  tags: string[];
  seriesNames: string[];
  folderNames: string[];
  // Lower-case original file names of documents already stored.
  storedDocumentNames: string[];
  mode: UploadMode;
}) {
  const storedNames = useMemo(() => new Set(storedDocumentNames), [storedDocumentNames]);
  const [rows, setRows] = useState<Row[]>([]);
  const [defaultPlace, setDefaultPlace] = useState("");
  const [sharedTags, setSharedTags] = useState("");
  const [running, setRunning] = useState(false);
  const [lastPhotoId, setLastPhotoId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [cropKey, setCropKey] = useState<string | null>(null);
  const [wholeName, setWholeName] = useState("");
  // Collection ("kansio") for all documents of this batch.
  const [sharedFolder, setSharedFolder] = useState("");
  // PDFs being turned into page images, and whether their text layer is kept.
  const [pdfJobs, setPdfJobs] = useState<
    { key: string; name: string; done: number; total: number; error?: string }[]
  >([]);
  const [pdfText, setPdfText] = useState(false);
  const pdfTextRef = useRef(false);
  useEffect(() => {
    pdfTextRef.current = pdfText;
  }, [pdfText]);
  const stopRef = useRef(false);
  const rowsRef = useRef<Row[]>([]);
  // Hash and arrival order of each row, kept outside state so that files
  // checked at the same moment still see each other.
  const hashByKey = useRef(new Map<string, string>());
  const seqByKey = useRef(new Map<string, number>());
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

  // Release preview images when the page closes.
  useEffect(() => {
    return () => rowsRef.current.forEach((r) => URL.revokeObjectURL(r.previewUrl));
  }, []);

  // Don't lose a running upload by accident.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  function addFiles(list: FileList | File[] | null) {
    const files = list ? [...list] : [];
    for (const pdf of files.filter(isPdf)) void addPdf(pdf);
    const images = files.filter(
      (f) =>
        !isPdf(f) &&
        (f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name)),
    );
    if (!images.length) return;
    const known = new Set(rowsRef.current.map((r) => `${r.file.name}:${r.file.size}`));
    const fresh: Row[] = images
      .filter((f) => !known.has(`${f.name}:${f.size}`))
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
          placeOpen: false,
          placeSuggestions: info.newPlaceSuggestions,
          tags: info.tags.join(", "),
          kind: info.obituary ? "obituary" : info.document ? "document" : "",
          series: info.series ?? "",
          page: info.page ? String(info.page) : "",
          description: "",
          folder: folderOf(file),
          collection: collectionOf(file),
          picked,
          choices,
          newNames: info.newPeople.map((n) => ({ name: n.name, on: n.likely })),
          addOpen: false,
          status: "ready" as const,
          similar: [],
          allowDup: false,
          nameDup: storedNames.has(file.name.toLowerCase()),
        };
      });
    setRows((prev) => [...prev, ...fresh]);
    for (const r of fresh) {
      seqByKey.current.set(r.key, seqByKey.current.size);
      void checkDuplicate(r.key, r.file);
    }
  }

  // A PDF becomes one document row per page (a single page: a plain
  // document). The file name gives the document's name, year, people and place.
  async function addPdf(pdf: File) {
    const job = `${Date.now()}-${pdf.name}`;
    setPdfJobs((prev) => [...prev, { key: job, name: pdf.name, done: 0, total: 0 }]);
    try {
      const pages = await renderPdf(pdf, (done, total) =>
        setPdfJobs((prev) => prev.map((j) => (j.key === job ? { ...j, done, total } : j))),
      );
      if (!pages.length) throw new Error("PDF:ssä ei ole sivuja.");
      const info = parse(pdf.name);
      const picked: string[] = [];
      const choices: Row["choices"] = [];
      for (const pe of info.people) {
        if (pe.candidateIds.length === 1) {
          if (!picked.includes(pe.candidateIds[0])) picked.push(pe.candidateIds[0]);
        } else {
          choices.push({ text: pe.text, candidateIds: pe.candidateIds, chosen: "" });
        }
      }
      const base = pdf.name.replace(/\.pdf$/i, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
      const seriesName = base.charAt(0).toUpperCase() + base.slice(1);
      const multi = pages.length > 1;
      const fresh: Row[] = pages.map((pg, i) => ({
        key: `${job}-${i}`,
        file: pg.file,
        previewUrl: URL.createObjectURL(pg.file),
        title: multi ? "" : info.title,
        year: info.year ? String(info.year) : "",
        placeId: info.placeId ?? "",
        newPlace: "",
        placeOpen: false,
        placeSuggestions: info.newPlaceSuggestions,
        tags: info.tags.join(", "),
        kind: info.obituary ? "obituary" : "document",
        series: multi ? seriesName : "",
        page: multi ? String(i + 1) : "",
        description: pdfTextRef.current && pg.text.length > 20 ? pg.text.slice(0, 4000) : "",
        folder: undefined,
        picked: [...picked],
        choices: choices.map((c) => ({ ...c })),
        newNames: info.newPeople.map((n) => ({ name: n.name, on: n.likely })),
        addOpen: false,
        status: "ready" as const,
        similar: [],
        allowDup: false,
        nameDup: storedNames.has(pg.file.name.toLowerCase()),
      }));
      setRows((prev) => [...prev, ...fresh]);
      for (const r of fresh) {
        seqByKey.current.set(r.key, seqByKey.current.size);
        void checkDuplicate(r.key, r.file);
      }
      setPdfJobs((prev) => prev.filter((j) => j.key !== job));
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      setPdfJobs((prev) => prev.map((j) => (j.key === job ? { ...j, error } : j)));
    }
  }

  // Hash the picture and look for the same one among stored photos and the
  // other files of this batch.
  async function checkDuplicate(key: string, file: File) {
    const hash = await hashOfFile(file);
    if (!hash) return;
    hashByKey.current.set(key, hash);
    const [similar] = await findSimilar([hash]);
    // Only an earlier file counts as the original, so two identical files do
    // not both get skipped.
    const mySeq = seqByKey.current.get(key) ?? 0;
    const twin = rowsRef.current.find((o) => {
      const h = hashByKey.current.get(o.key);
      return (
        o.key !== key &&
        h &&
        o.status !== "done" &&
        (seqByKey.current.get(o.key) ?? 0) < mySeq &&
        hashDistance(h, hash) <= DUPLICATE_MAX_DISTANCE
      );
    });
    setRows((prev) =>
      prev.map((r) =>
        r.key === key && r.file === file
          ? { ...r, hash, similar: similar ?? [], inBatchWith: twin?.file.name, allowDup: false }
          : r,
      ),
    );
  }

  function patch(key: string, change: Partial<Row> | ((r: Row) => Partial<Row>)) {
    setRows((prev) =>
      prev.map((r) =>
        r.key === key ? { ...r, ...(typeof change === "function" ? change(r) : change) } : r,
      ),
    );
  }

  // A cropped copy replaces the original file of the row; the file name stays
  // the same so what was read from it is not lost.
  function replaceFile(key: string, file: File) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        URL.revokeObjectURL(r.previewUrl);
        return {
          ...r,
          file,
          previewUrl: URL.createObjectURL(file),
          hash: undefined,
          similar: [],
          inBatchWith: undefined,
          allowDup: false,
        };
      }),
    );
    hashByKey.current.delete(key);
    void checkDuplicate(key, file);
  }

  function removeRow(key: string) {
    setRows((prev) => {
      const gone = prev.find((r) => r.key === key);
      if (gone) URL.revokeObjectURL(gone.previewUrl);
      return prev.filter((r) => r.key !== key);
    });
  }

  function clearDone() {
    setRows((prev) => {
      prev.filter((r) => r.status === "done").forEach((r) => URL.revokeObjectURL(r.previewUrl));
      return prev.filter((r) => r.status !== "done");
    });
    setLastPhotoId(null);
  }

  function fieldsOf(r: Row): Record<string, string> {
    const personIds = [
      ...new Set([...r.picked, ...r.choices.map((c) => c.chosen).filter(Boolean)]),
    ];
    const tagList = [...r.tags.split(","), ...sharedTags.split(",")]
      .map((t) => t.trim())
      .filter(Boolean);
    return {
      hash: r.hash ?? "",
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
      kind: r.kind,
      description: r.description,
      folder: r.kind ? (r.collection || sharedFolder).trim() : "",
      series: r.kind ? r.series.trim() : "",
      page: r.kind && r.series.trim() ? r.page.trim() : "",
    };
  }

  // Folders with several files that can become one multi-page document each.
  const folderGroups = useMemo(() => {
    const byFolder = new Map<string, number>();
    for (const r of rows) {
      if (r.status !== "done" && r.folder) byFolder.set(r.folder, (byFolder.get(r.folder) ?? 0) + 1);
    }
    return [...byFolder].filter(([, n]) => n >= 2).map(([name]) => name);
  }, [rows]);

  // Files named alike with a running number ("Lehti 1925 01", "Lehti 1925 02")
  // are pages of one document.
  const numberedGroups = useMemo(
    () =>
      groupNumbered(
        rows.filter((r) => r.status !== "done" && !r.series.trim() && !isPdfPage(r)),
        (r) => r.file.name,
        (r) => r.folder ?? "",
      ),
    [rows],
  );

  function groupNumberedFiles() {
    const info = new Map<string, { prefix: string; n: number }>();
    for (const g of numberedGroups) {
      for (const m of g.members) info.set(m.item.key, { prefix: g.prefix, n: m.n });
    }
    setRows((prev) =>
      prev.map((r) => {
        const g = info.get(r.key);
        if (!g) return r;
        return { ...r, kind: r.kind || "document", series: g.prefix, page: String(g.n), title: "" };
      }),
    );
  }

  // Every folder of several files becomes one document: the folder name is its
  // name, the pages are numbered in file-name order.
  function groupByFolder() {
    const counter = new Map<string, number>();
    setRows((prev) =>
      prev.map((r) => {
        if (r.status === "done" || !r.folder || !folderGroups.includes(r.folder)) return r;
        const n = (counter.get(r.folder) ?? 0) + 1;
        counter.set(r.folder, n);
        return {
          ...r,
          kind: r.kind || "document",
          series: r.folder,
          page: String(n),
          title: "",
        };
      }),
    );
  }

  // All files that are documents (or all, if none is marked yet) become pages
  // of one document, in the order of the list.
  function allAsOneDocument() {
    const name = wholeName.trim();
    if (!name) return;
    let n = 0;
    setRows((prev) =>
      prev.map((r) => {
        if (r.status === "done") return r;
        n += 1;
        return { ...r, kind: r.kind || "document", series: name, page: String(n), title: "" };
      }),
    );
  }

  async function run() {
    stopRef.current = false;
    setRunning(true);
    const queue = rowsRef.current.filter((r) => r.status !== "done" && !isSkipped(r));
    let next = 0;
    let registerChain: Promise<unknown> = Promise.resolve();

    async function worker() {
      while (!stopRef.current && next < queue.length) {
        const r = queue[next++];
        patch(r.key, { status: "uploading", error: undefined });
        try {
          const staged = await stagePhotoFile(r.file, mode);
          const fields = fieldsOf(r);
          const id = await new Promise<string>((resolve, reject) => {
            registerChain = registerChain.then(() =>
              registerPhoto(r.file, fields, staged).then(resolve, reject),
            );
          });
          patch(r.key, { status: "done", photoId: id });
          setLastPhotoId(id);
        } catch (e) {
          patch(r.key, {
            status: "error",
            error: e instanceof Error ? e.message : String(e),
          });
        }
      }
    }

    await Promise.all(
      Array.from({ length: mode ? PARALLEL_STAGING : 1 }, () => worker()),
    );
    // Rows that never started (stopped early) go back to waiting.
    setRows((prev) =>
      prev.map((r) => (r.status === "uploading" ? { ...r, status: "ready" } : r)),
    );
    setRunning(false);
  }

  const total = rows.length;
  const done = rows.filter((r) => r.status === "done").length;
  const failed = rows.filter((r) => r.status === "error").length;
  const skipped = rows.filter((r) => r.status !== "done" && isSkipped(r)).length;
  const waiting = total - done - skipped;
  const unresolved = rows.reduce(
    (n, r) => n + (r.status === "done" ? 0 : r.choices.filter((c) => !c.chosen).length),
    0,
  );
  const allDone = done > 0 && waiting === 0;

  return (
    <div className="grid gap-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!running) addFiles(e.dataTransfer.files);
        }}
        className={`rounded-md border-2 border-dashed p-4 text-center text-sm transition-colors ${
          dragging
            ? "border-[color:var(--accent)] bg-[color:var(--accent)]/10"
            : "border-[color:var(--border)] bg-[color:var(--card)]"
        }`}
      >
        <p className="font-medium">
          {total ? "Lisää kuvia" : "Raahaa kuvat tai PDF-tiedostot tähän"}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <label className="cursor-pointer rounded-md bg-[color:var(--accent)] px-3 py-1.5 text-white">
            Valitse kuvat
            <input
              type="file"
              accept="image/*,application/pdf"
              multiple
              disabled={running}
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <label className="cursor-pointer rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)]">
            Valitse kansio
            <input
              type="file"
              multiple
              disabled={running}
              className="sr-only"
              {...{ webkitdirectory: "", directory: "" }}
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <label className="mt-3 flex items-center justify-center gap-2 text-xs text-[color:var(--muted)]">
          <input
            type="checkbox"
            checked={pdfText}
            onChange={(e) => setPdfText(e.target.checked)}
          />
          PDF-tiedostot: tallenna sivujen teksti (jos PDF:ssä on tekstikerros) kuvaukseksi
        </label>
        {pdfJobs.length > 0 && (
          <ul className="mt-3 grid gap-1 text-xs" aria-live="polite">
            {pdfJobs.map((j) => (
              <li key={j.key} className={j.error ? "text-red-600" : "text-[color:var(--muted)]"}>
                {j.error
                  ? `${j.name}: ${j.error}`
                  : `Luetaan PDF:ää ${j.name}${j.total ? ` (${j.done}/${j.total} sivua)` : "…"}`}
              </li>
            ))}
          </ul>
        )}
        {!total && (
          <p className="mt-3 text-xs text-[color:var(--muted)]">
            PDF-tiedoston jokainen sivu tulee omaksi kuvakseen, ja kaikki sivut
            muodostavat yhden monisivuisen asiakirjan. Henkilöt, paikka, vuosi ja aiheet
            luetaan tiedostonimestä, esim.{" "}
            <em>Anders ja Eva Hirvonen Virsto 1925.jpg</em>. Voit korjata ne ennen
            latausta. Mitään ei luoda ennen kuin painat &ldquo;Lataa&rdquo;.
          </p>
        )}
      </div>

      {total > 0 && (
        <>
          <details className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3 text-sm">
            <summary className="cursor-pointer font-medium">
              Yhteiset asetukset (oletuspaikka, aiheet kaikille)
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) =>
                      prev.map((r) => (r.status === "done" ? r : { ...r, kind: "document" })),
                    )
                  }
                  className="rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)]"
                >
                  Merkitse kaikki asiakirjoiksi
                </button>
                <span className="text-xs text-[color:var(--muted)]">
                  Asiakirjat (perhekuntalehti, kirje, lehtileike) näytetään
                  Historia-sivulla, ei kuvagalleriassa.
                </span>
              </div>
              <div className="sm:col-span-2 grid gap-2 rounded-md border border-[color:var(--border)] p-2">
                <span className="font-medium">Monisivuiset asiakirjat</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={groupByFolder}
                    disabled={!folderGroups.length}
                    className="rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)] disabled:opacity-50"
                  >
                    Ryhmittele kansioittain{folderGroups.length ? ` (${folderGroups.length})` : ""}
                  </button>
                  <span className="text-xs text-[color:var(--muted)]">
                    Jokainen kansio, jossa on useita kuvia, on yksi asiakirja: kansion nimi
                    on asiakirjan nimi ja sivut numeroidaan nimien järjestyksessä.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={groupNumberedFiles}
                    disabled={!numberedGroups.length}
                    className="rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)] disabled:opacity-50"
                  >
                    Ryhmittele numeroidut tiedostot
                    {numberedGroups.length ? ` (${numberedGroups.length})` : ""}
                  </button>
                  <span className="text-xs text-[color:var(--muted)]">
                    Samannimiset tiedostot, joiden lopussa on juokseva numero (esim.
                    &quot;Lehti 1925 01&quot;, &quot;Lehti 1925 02&quot;), tulevat yhden
                    asiakirjan sivuiksi.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={sharedFolder}
                    onChange={(e) => setSharedFolder(e.target.value)}
                    placeholder="Kansio kaikille asiakirjoille, esim. Perhekuntalehdet"
                    aria-label="Kansio"
                    list="bulk-folder-names"
                    maxLength={120}
                    className={`${inputCls} min-w-0 flex-1`}
                  />
                  <datalist id="bulk-folder-names">
                    {folderNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={wholeName}
                    onChange={(e) => setWholeName(e.target.value)}
                    placeholder="Asiakirjan nimi, esim. Perhekuntalehti Hirvonen 1925"
                    aria-label="Asiakirjan nimi"
                    list="bulk-series-names"
                    className={`${inputCls} min-w-0 flex-1`}
                  />
                  <button
                    type="button"
                    onClick={allAsOneDocument}
                    disabled={!wholeName.trim()}
                    className="rounded-md border border-[color:var(--border)] px-3 py-1.5 hover:border-[color:var(--accent)] disabled:opacity-50"
                  >
                    Kaikki yhdeksi asiakirjaksi
                  </button>
                </div>
                <datalist id="bulk-series-names">
                  {seriesNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
                <span className="text-xs text-[color:var(--muted)]">
                  Myös tiedostonimestä tunnistetaan sivut: &quot;Perhekuntalehti 1925 s1.jpg&quot;,
                  &quot;… s2.jpg&quot;. Voit korjata nimen ja sivunumeron jokaisella rivillä.
                </span>
              </div>
              <label className="grid gap-1">
                <span>Oletuspaikka, kun nimi ei kerro paikkaa</span>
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
                <span>Aiheet kaikille (pilkulla erotettuna)</span>
                <input
                  type="text"
                  value={sharedTags}
                  onChange={(e) => setSharedTags(e.target.value)}
                  placeholder="esim. sukukokous"
                  className={inputCls}
                />
              </label>
            </div>
          </details>

          <ul className="grid gap-2">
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
                onCrop={() => setCropKey(r.key)}
              />
            ))}
          </ul>

          {cropKey && rows.find((r) => r.key === cropKey) && (
            <ImageCropModal
              file={rows.find((r) => r.key === cropKey)!.file}
              onCancel={() => setCropKey(null)}
              onApply={(file) => {
                replaceFile(cropKey, file);
                setCropKey(null);
              }}
            />
          )}

          <div className="sticky bottom-0 -mx-4 grid gap-2 border-t border-[color:var(--border)] bg-[color:var(--background)] px-4 py-3">
            {(running || done > 0) && (
              <div
                className="h-2 overflow-hidden rounded-full bg-[color:var(--border)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
              >
                <div
                  className="h-full bg-[color:var(--accent)] transition-all"
                  style={{ width: `${(done / total) * 100}%` }}
                />
              </div>
            )}
            {allDone && !running ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium text-green-600">
                  ✓ {done} kuvaa ladattu
                </span>
                {skipped > 0 && (
                  <span className="text-xs text-amber-700 dark:text-amber-400">
                    {skipped} kuvaa jätettiin lataamatta, koska ne ovat jo sivustolla.
                  </span>
                )}
                {lastPhotoId && (
                  <Link
                    href={`/admin/photos/${lastPhotoId}`}
                    className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white font-medium"
                  >
                    Merkitse kasvot nyt →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={clearDone}
                  className="px-3 py-2 rounded-md border border-[color:var(--border)]"
                >
                  Lataa lisää
                </button>
                <Link
                  href="/admin/photos"
                  className="text-[color:var(--accent)] hover:underline"
                >
                  Kuvalistaan
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => void run()}
                  disabled={running || waiting === 0}
                  className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white font-medium disabled:opacity-60"
                >
                  {running
                    ? `Ladataan… ${done}/${total}`
                    : done > 0 || failed > 0
                      ? `Lataa loput (${waiting})`
                      : `Lataa ${waiting} kuvaa`}
                </button>
                {running && (
                  <button
                    type="button"
                    onClick={() => {
                      stopRef.current = true;
                    }}
                    className="px-3 py-2 rounded-md border border-[color:var(--border)]"
                  >
                    Keskeytä
                  </button>
                )}
                {!running && (
                  <span className="text-xs text-[color:var(--muted)]">
                    {total} kuvaa
                    {done > 0 && ` · ${done} ladattu`}
                    {failed > 0 && ` · ${failed} epäonnistui`}
                    {skipped > 0 && ` · ${skipped} ohitetaan (jo olemassa)`}
                  </span>
                )}
                {unresolved > 0 && !running && (
                  <span className="text-xs text-amber-700 dark:text-amber-400">
                    {unresolved} samannimistä odottaa valintaa (voit myös jättää
                    valitsematta ja merkitä kuvassa myöhemmin).
                  </span>
                )}
              </div>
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
  onCrop,
}: {
  row: Row;
  places: Option[];
  pickOptions: { id: string; name: string; detail: string }[];
  personById: Map<string, PersonOption>;
  disabled: boolean;
  onPatch: (change: Partial<Row> | ((r: Row) => Partial<Row>)) => void;
  onRemove: () => void;
  onCrop: () => void;
}) {
  const locked = disabled || r.status === "uploading" || r.status === "done";
  const notes = dupNotes(r);
  const needsChoice = r.choices.some((c) => !c.chosen) && r.status !== "done";
  const tone =
    r.status === "done"
      ? "border-green-500/60 opacity-70"
      : r.status === "error"
        ? "border-red-500/60"
        : needsChoice
          ? "border-amber-400/70"
          : "border-[color:var(--border)]";

  return (
    <li
      className={`rounded-md border ${tone} bg-[color:var(--card)] p-2 grid grid-cols-[64px_minmax(0,1fr)] gap-3`}
    >
      <div className="grid content-start gap-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={r.previewUrl}
          alt=""
          title={r.file.name}
          className="aspect-square w-16 rounded object-cover"
        />
        {!locked && (
          <button
            type="button"
            onClick={onCrop}
            className="text-xs text-[color:var(--accent)] hover:underline"
          >
            ✂ Rajaa
          </button>
        )}
      </div>

      <div className="grid gap-1.5 text-sm min-w-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={r.title}
            disabled={locked}
            onChange={(e) => onPatch({ title: e.target.value })}
            placeholder={`Otsikko (tyhjänä: ${r.file.name})`}
            aria-label="Otsikko"
            className={`${inputCls} min-w-0 flex-1`}
          />
          <input
            type="number"
            value={r.year}
            disabled={locked}
            onChange={(e) => onPatch({ year: e.target.value })}
            placeholder="Vuosi"
            aria-label="Vuosi"
            className={`${inputCls} w-20`}
          />
          {!locked && (
            <button
              type="button"
              onClick={onRemove}
              aria-label="Poista listalta"
              title="Poista listalta"
              className="px-2 text-red-600"
            >
              ×
            </button>
          )}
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
                  aria-label="Poista henkilö"
                  onClick={() => onPatch({ picked: r.picked.filter((x) => x !== id) })}
                  className="text-red-600"
                >
                  ×
                </button>
              )}
            </span>
          ))}
          {r.newNames.map((n, i) => (
            <label
              key={i}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[color:var(--border)] px-2 py-0.5 text-xs"
            >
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
              <span className="text-[color:var(--muted)]">uusi:</span>
              <input
                type="text"
                value={n.name}
                disabled={locked}
                size={Math.max(8, n.name.length)}
                onChange={(e) =>
                  onPatch({
                    newNames: r.newNames.map((x, k) =>
                      k === i ? { ...x, name: e.target.value } : x,
                    ),
                  })
                }
                aria-label="Uuden henkilön nimi"
                className="bg-transparent focus:outline-none"
              />
            </label>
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
          <label
            key={i}
            className="flex flex-wrap items-center gap-2 rounded bg-amber-500/10 p-1.5 text-xs"
          >
            <span>
              <strong>{c.text}</strong>: kuka?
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
              className={`${inputCls} min-w-0 flex-1`}
            >
              <option value="">— valitsen myöhemmin —</option>
              {c.candidateIds.map((id) => (
                <option key={id} value={id}>
                  {personById.get(id)?.fullName}
                  {personById.get(id)?.detail ? ` · ${personById.get(id)?.detail}` : ""}
                </option>
              ))}
            </select>
          </label>
        ))}

        {r.addOpen && !locked && (
          <PersonPicker
            persons={pickOptions.filter((p) => !r.picked.includes(p.id))}
            recentIds={[]}
            onPick={(id) => onPatch({ picked: [...r.picked, id], addOpen: false })}
            onCreate={async (text) =>
              onPatch({
                newNames: [...r.newNames, { name: text, on: true }],
                addOpen: false,
              })
            }
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={r.placeId}
            disabled={locked}
            onChange={(e) => onPatch({ placeId: e.target.value })}
            aria-label="Paikka"
            className={`${inputCls} w-40`}
          >
            <option value="">— paikka —</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {(r.placeOpen || r.newPlace) && (
            <input
              type="text"
              value={r.newPlace}
              disabled={locked}
              onChange={(e) => onPatch({ newPlace: e.target.value })}
              placeholder="uusi paikka"
              aria-label="Uusi paikka"
              className={`${inputCls} w-36`}
            />
          )}
          <input
            type="text"
            value={r.tags}
            disabled={locked}
            onChange={(e) => onPatch({ tags: e.target.value })}
            placeholder="aiheet"
            aria-label="Aiheet"
            className={`${inputCls} w-36`}
          />
          <select
            value={r.kind}
            disabled={locked}
            onChange={(e) => onPatch({ kind: e.target.value as KindValue })}
            aria-label="Kuvan laji"
            className={`${inputCls} w-32`}
          >
            <option value="">valokuva</option>
            <option value="document">asiakirja</option>
            <option value="obituary">kuolinilmoitus</option>
          </select>
          {r.kind && (
            <>
              <input
                type="text"
                value={r.series}
                disabled={locked}
                onChange={(e) => onPatch({ series: e.target.value })}
                placeholder="monisivuisen asiakirjan nimi"
                aria-label="Monisivuisen asiakirjan nimi"
                list="bulk-series-names"
                maxLength={120}
                className={`${inputCls} w-56`}
              />
              <input
                type="number"
                min={1}
                value={r.page}
                disabled={locked || !r.series.trim()}
                onChange={(e) => onPatch({ page: e.target.value })}
                placeholder="sivu"
                aria-label="Sivunumero"
                className={`${inputCls} w-16`}
              />
            </>
          )}
          {!locked && !r.placeOpen && !r.newPlace && (
            <button
              type="button"
              onClick={() => onPatch({ placeOpen: true })}
              className="text-xs text-[color:var(--accent)] hover:underline"
            >
              + uusi paikka
            </button>
          )}
          {!locked && !r.newPlace && r.placeSuggestions.length > 0 && (
            <span className="flex flex-wrap items-center gap-1 text-xs">
              <span className="text-[color:var(--muted)]">uusi paikka?</span>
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
            </span>
          )}
        </div>

        {notes.length > 0 && (
          <div className="grid gap-1.5 rounded bg-amber-500/10 p-1.5 text-xs">
            {notes.map((n) =>
              n === "similar" ? (
                <div key={n} className="grid gap-1.5">
                  <span className="font-medium">Näyttää olevan jo sivustolla:</span>
                  <SimilarList matches={r.similar} />
                </div>
              ) : (
                <span key={n} className="font-medium">
                  {n}
                </span>
              ),
            )}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={r.allowDup}
                disabled={locked}
                onChange={(e) => onPatch({ allowDup: e.target.checked })}
              />
              Lataa silti (muuten tämä kuva ohitetaan)
            </label>
          </div>
        )}

        {(r.status === "uploading" || r.status === "done" || r.status === "error") && (
          <p className="text-xs">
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
          </p>
        )}
      </div>
    </li>
  );
}

// A page that came out of a PDF (its series was set when it was read).
function isPdfPage(r: Row): boolean {
  return /^\d+-.*\.pdf-\d+$/i.test(r.key);
}

// With a nested folder pick ("Perhekuntalehdet/1925/scan01.jpg") the top folder
// is the collection the document is filed under.
function collectionOf(file: File): string | undefined {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  const parts = rel ? rel.split("/") : [];
  return parts.length >= 3 ? parts[parts.length - 3] : undefined;
}

// The folder a file was picked from (folder upload only), e.g.
// "Perhekuntalehti 1925/scan01.jpg" -> "Perhekuntalehti 1925".
function folderOf(file: File): string | undefined {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  const parts = rel ? rel.split("/") : [];
  return parts.length >= 2 ? parts[parts.length - 2] : undefined;
}

// A row that looks like something already stored (or earlier in the batch) is
// not uploaded unless the admin ticks "Lataa silti".
function isSkipped(r: Row): boolean {
  return dupNotes(r).length > 0 && !r.allowDup;
}

// What makes a row look like something already stored. Pages of scanned forms
// look alike, so documents are compared by file name only; photos by looks.
function dupNotes(r: Row): string[] {
  if (r.status === "done") return [];
  if (r.kind) return r.nameDup ? ["Tämän niminen asiakirja on jo ladattu."] : [];
  const notes: string[] = [];
  if (r.similar.length) notes.push("similar");
  if (r.inBatchWith) notes.push(`Sama kuva kuin tämän erän tiedosto ${r.inBatchWith}.`);
  return notes;
}

const inputCls =
  "px-2 py-1.5 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)] disabled:opacity-60";
