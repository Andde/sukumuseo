"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PhotoCrop from "@/components/PhotoCrop";
import PersonPicker, { type PickPerson } from "@/components/admin/PersonPicker";
import type { FaceBox } from "@/lib/types";

// face-api.js is loaded lazily so the admin bundle isn't paid on other routes,
// and so a missing model directory shows a helpful UI error instead of crashing
// the page.
type FaceApi = typeof import("face-api.js");

// Where the model weights live. Maintainer must download them once and place
// them under public/models/ — see README next to this file.
const MODEL_URL = "/models";
// Distance threshold for FaceMatcher. 0.6 is face-api's default sweet spot
// for reasonably confident matches on modern photos; old B&W scans need
// user confirmation regardless.
const MATCH_THRESHOLD = 0.6;

type Person = PickPerson & { faceDescriptors: number[][] };

const RECENT_KEY = "sukumuseo.faceTagger.recent";
const RECENT_MAX = 8;

type WorkingBox = FaceBox & { _key: string; _fresh?: boolean };

export default function FaceTagger({
  photoId,
  imageUrl,
  initialFaces,
  persons: initialPersons,
  initialPersonIds,
  nextPhotoId,
}: {
  photoId: string;
  imageUrl: string;
  initialFaces: FaceBox[];
  persons: Person[];
  // Everyone listed on the photo (chosen at upload or earlier), with or
  // without a face box.
  initialPersonIds: string[];
  // Next photo that still has no tagged faces, for "save and next".
  nextPhotoId?: string;
}) {
  const router = useRouter();
  const imgRef = useRef<HTMLImageElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<WorkingBox[]>(
    initialFaces.map((f, i) => ({ ...f, _key: `existing-${i}` })),
  );
  const [modelStatus, setModelStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const faceApiRef = useRef<FaceApi | null>(null);
  const [imgState, setImgState] = useState<"loading" | "ok" | "error">("loading");
  const [info, setInfo] = useState<string | null>(null);
  const boxesRef = useRef<WorkingBox[]>([]);
  const [draft, setDraft] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);

  const [persons, setPersons] = useState(initialPersons);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  // People who are in the photo but have no face box (back turned, cropped,
  // or simply listed at upload). They are kept on save, not overwritten.
  const [extraIds, setExtraIds] = useState<string[]>(() => {
    const tagged = new Set(initialFaces.map((f) => f.personId).filter(Boolean));
    return initialPersonIds.filter((id) => !tagged.has(id));
  });
  const [addingExtra, setAddingExtra] = useState(false);
  // Only rendered inside the picker, which exists client-side only, so
  // reading sessionStorage here cannot cause a hydration mismatch.
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(sessionStorage.getItem(RECENT_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const autoRan = useRef(false);

  boxesRef.current = boxes;
  const personById = new Map(persons.map((p) => [p.id, p]));

  // The photo may finish loading before React hydrates, so onLoad never
  // fires; handle both. A photo with no faces yet is scanned automatically.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth) onImageReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onImageReady() {
    setImgState("ok");
    if (autoRan.current) return;
    autoRan.current = true;
    if (initialFaces.length === 0) void detect();
  }

  function firstOpen(list: WorkingBox[], exceptKey?: string): string | null {
    return list.find((b) => !b.personId && b._key !== exceptKey)?._key ?? null;
  }

  async function ensureModels(): Promise<FaceApi | null> {
    if (faceApiRef.current && modelStatus === "ready") return faceApiRef.current;
    setModelStatus("loading");
    setError(null);
    try {
      const faceapi = await import("face-api.js");
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      faceApiRef.current = faceapi;
      setModelStatus("ready");
      return faceapi;
    } catch (e) {
      setModelStatus("error");
      setError(
        `Kasvomallia ei voitu ladata (${
          e instanceof Error ? e.message : String(e)
        }). Katso ohjeet public/models/README.txt.`,
      );
      return null;
    }
  }

  async function detect() {
    const img = imgRef.current;
    if (!img) return;
    setError(null);
    setInfo(null);
    if (imgState === "error" || (img.complete && img.naturalWidth === 0)) {
      setError("Kuvaa ei voitu ladata, joten kasvoja ei voi tunnistaa.");
      return;
    }
    if (!img.complete) {
      setError("Kuva latautuu vielä — yritä hetken kuluttua uudelleen.");
      return;
    }
    const faceapi = await ensureModels();
    if (!faceapi) return;
    setDetecting(true);
    try {
      const results = await faceapi
        .detectAllFaces(
          img,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.4 }),
        )
        .withFaceLandmarks()
        .withFaceDescriptors();

      const nW = img.naturalWidth || 1;
      const nH = img.naturalHeight || 1;

      const labeled = persons
        .filter((p) => p.faceDescriptors.length > 0)
        .map(
          (p) =>
            new faceapi.LabeledFaceDescriptors(
              p.id,
              p.faceDescriptors.map((d) => new Float32Array(d)),
            ),
        );
      const matcher = labeled.length
        ? new faceapi.FaceMatcher(labeled, MATCH_THRESHOLD)
        : null;

      const fresh: WorkingBox[] = results.map((r, i) => {
        const b = r.detection.box;
        const descriptor = Array.from(r.descriptor);
        let suggestedPersonId: string | undefined;
        let confidence: number | undefined;
        if (matcher) {
          const m = matcher.findBestMatch(r.descriptor);
          if (m.label !== "unknown") {
            suggestedPersonId = m.label;
            // face-api distance ∈ [0, ~1.4]; invert to a rough 0..1 confidence
            confidence = Math.max(0, 1 - m.distance);
          }
        }
        return {
          x: b.x / nW,
          y: b.y / nH,
          w: b.width / nW,
          h: b.height / nH,
          descriptor,
          suggestedPersonId,
          confidence,
          _key: `fresh-${Date.now()}-${i}`,
          _fresh: true,
        };
      });

      const merged = dedupe([...boxesRef.current, ...fresh]);
      setBoxes(merged);
      setActiveKey(firstOpen(merged));
      setSaved(false);
      setInfo(
        fresh.length
          ? `Löytyi ${fresh.length} kasvoa. Valitse jokaiselle henkilö oikealta.`
          : "Malli ei löytänyt kasvoja. Piirrä laatikko kuvaan hiirellä vetämällä, niin voit merkitä kasvon käsin.",
      );
    } catch (e) {
      console.error("face detection failed", e);
      setError(
        `Tunnistus epäonnistui: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setDetecting(false);
    }
  }

  function assignPerson(key: string, personId: string) {
    const next = boxes.map((b) =>
      b._key === key ? { ...b, personId: personId || undefined } : b,
    );
    setBoxes(next);
    setSaved(false);
    if (personId) {
      // Jump to the next face that still needs a person.
      setActiveKey(firstOpen(next, key));
      const recent = [personId, ...recentIds.filter((id) => id !== personId)].slice(
        0,
        RECENT_MAX,
      );
      setRecentIds(recent);
      try {
        sessionStorage.setItem(RECENT_KEY, JSON.stringify(recent));
      } catch {}
    }
  }

  function removeBox(key: string) {
    const next = boxes.filter((b) => b._key !== key);
    setBoxes(next);
    if (activeKey === key) setActiveKey(firstOpen(next));
    setSaved(false);
  }

  function acceptAllSuggestions() {
    const next = boxes.map((b) =>
      !b.personId && b.suggestedPersonId ? { ...b, personId: b.suggestedPersonId } : b,
    );
    setBoxes(next);
    setActiveKey(firstOpen(next));
    setSaved(false);
  }

  // Quick-create a person from the picker's search text ("Maija Virtanen"),
  // then tag the active face with them.
  async function createPersonRecord(text: string): Promise<string> {
    const parts = text.split(/\s+/).filter(Boolean);
    const lastName = parts.length > 1 ? parts.pop()! : "";
    const firstName = parts.join(" ");
    const res = await fetch("/api/persons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, lastName }),
    });
    if (!res.ok) throw new Error(await errorText(res, "Henkilön luonti"));
    const { person } = (await res.json()) as {
      person: { id: string; fullName: string };
    };
    setPersons((prev) => [
      ...prev,
      { id: person.id, name: person.fullName, detail: "uusi", faceDescriptors: [] },
    ]);
    return person.id;
  }

  async function createPerson(key: string, text: string) {
    assignPerson(key, await createPersonRecord(text));
  }

  function addExtra(id: string) {
    setExtraIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setAddingExtra(false);
    setSaved(false);
  }

  function removeExtra(id: string) {
    setExtraIds((prev) => prev.filter((x) => x !== id));
    setSaved(false);
  }

  function relPoint(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }

  function onDrawStart(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = relPoint(e);
    setDraft({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  }

  function onDrawMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draft) return;
    const p = relPoint(e);
    setDraft({ ...draft, x1: p.x, y1: p.y });
  }

  function onDrawEnd() {
    if (!draft) return;
    const x = Math.min(draft.x0, draft.x1);
    const y = Math.min(draft.y0, draft.y1);
    const w = Math.abs(draft.x1 - draft.x0);
    const h = Math.abs(draft.y1 - draft.y0);
    setDraft(null);
    if (w < 0.02 || h < 0.02) {
      // A click, not a drag: select the (smallest) face box under the pointer.
      const hit = boxes
        .filter(
          (b) =>
            draft.x1 >= b.x && draft.x1 <= b.x + b.w && draft.y1 >= b.y && draft.y1 <= b.y + b.h,
        )
        .sort((a, b) => a.w * a.h - b.w * b.h)[0];
      if (hit) setActiveKey(hit._key);
      return;
    }
    const key = `manual-${Date.now()}`;
    setBoxes((prev) => [...prev, { x, y, w, h, _key: key }]);
    setActiveKey(key);
    setSaved(false);
    setInfo("Laatikko lisätty. Valitse sille henkilö oikealta.");
  }

  async function save(goNext = false) {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      // First train: append each confirmed face's descriptor to that person.
      // Fresh detections carry a descriptor; pre-existing boxes don't, so
      // re-tagging an old box doesn't retrain the model with noise.
      for (const b of boxes) {
        if (b.personId && b._fresh && b.descriptor) {
          const res = await fetch(`/api/persons/${b.personId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ addFaceDescriptor: b.descriptor }),
          });
          if (!res.ok) throw new Error(await errorText(res, "Henkilön tallennus"));
        }
      }

      const faces: FaceBox[] = boxes.map((b) => ({
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        personId: b.personId,
        // Keep provenance but drop the 128 floats from photos.json — those
        // live on the person now.
        suggestedPersonId: b.suggestedPersonId,
        confidence: b.confidence,
      }));
      const personIds = Array.from(
        new Set([
          ...boxes.map((b) => b.personId).filter((v): v is string => !!v),
          ...extraIds,
        ]),
      );

      const res = await fetch(`/api/photos/${photoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faces, personIds, facesReviewed: true }),
      });
      if (!res.ok) throw new Error(await errorText(res, "Kuvan tallennus"));
      setSaved(true);
      setInfo(null);
      if (goNext && nextPhotoId) {
        router.push(`/admin/photos/${nextPhotoId}`);
        return;
      }
      // Refresh server data so the person/photo pages reflect the new tags.
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const taggedIds = new Set(boxes.map((b) => b.personId).filter(Boolean));
  const shownExtras = extraIds.filter((id) => !taggedIds.has(id) && personById.has(id));
  const openCount = boxes.filter((b) => !b.personId).length;
  const suggestionCount = boxes.filter((b) => !b.personId && b.suggestedPersonId).length;

  return (
    <div className="grid gap-6 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <div
          ref={wrapRef}
          className="relative inline-block max-w-full rounded-md border border-[color:var(--border)] overflow-hidden bg-black"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageUrl}
            alt=""
            crossOrigin="anonymous"
            onLoad={onImageReady}
            onError={() => setImgState("error")}
            className="block max-w-full h-auto"
          />
          {/* Drag on the photo to draw a face box by hand. */}
          <div
            className="absolute inset-0 cursor-crosshair touch-none"
            onPointerDown={onDrawStart}
            onPointerMove={onDrawMove}
            onPointerUp={onDrawEnd}
            onPointerCancel={() => setDraft(null)}
          />
          {draft && (
            <div
              className="absolute border-2 border-dashed border-sky-400 pointer-events-none"
              style={{
                left: `${Math.min(draft.x0, draft.x1) * 100}%`,
                top: `${Math.min(draft.y0, draft.y1) * 100}%`,
                width: `${Math.abs(draft.x1 - draft.x0) * 100}%`,
                height: `${Math.abs(draft.y1 - draft.y0) * 100}%`,
              }}
            />
          )}
          {boxes.map((b) => {
            const person = b.personId ? personById.get(b.personId) : undefined;
            const suggested = b.suggestedPersonId
              ? personById.get(b.suggestedPersonId)
              : undefined;
            const color = person
              ? "border-green-500"
              : suggested
                ? "border-amber-400"
                : "border-red-500";
            const active = b._key === activeKey;
            return (
              <div
                key={b._key}
                className={`absolute border-2 ${color} pointer-events-none ${
                  active ? "ring-2 ring-sky-400 ring-offset-1 ring-offset-black/40" : ""
                }`}
                style={{
                  left: `${b.x * 100}%`,
                  top: `${b.y * 100}%`,
                  width: `${b.w * 100}%`,
                  height: `${b.h * 100}%`,
                }}
              >
                <span className="absolute -top-5 left-0 text-[10px] px-1 bg-black/70 text-white whitespace-nowrap">
                  {boxes.indexOf(b) + 1}.{" "}
                  {person
                    ? person.name
                    : suggested
                      ? `? ${suggested.name}${
                          b.confidence
                            ? ` (${Math.round(b.confidence * 100)}%)`
                            : ""
                        }`
                      : "tuntematon"}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 sticky bottom-0 z-20 -mx-4 px-4 py-3 border-t border-[color:var(--border)] bg-[color:var(--background)] md:static md:mx-0 md:px-0 md:py-0 md:border-0 md:bg-transparent">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? "Tallennetaan…" : "Tallenna"}
          </button>
          {nextPhotoId && (
            <button
              type="button"
              onClick={() => void save(true)}
              disabled={saving}
              className="px-3 py-2 rounded-md border border-[color:var(--border)] text-sm disabled:opacity-60"
            >
              Tallenna ja seuraava kuva →
            </button>
          )}
          <button
            type="button"
            onClick={detect}
            disabled={detecting || modelStatus === "loading"}
            className="px-3 py-2 rounded-md border border-[color:var(--border)] text-sm disabled:opacity-60"
          >
            {detecting
              ? "Tunnistetaan…"
              : modelStatus === "loading"
                ? "Ladataan mallia…"
                : boxes.length
                  ? "Tunnista uudelleen"
                  : "Tunnista kasvot"}
          </button>
          {saved && (
            <span className="text-sm text-green-600">Tallennettu ✓</span>
          )}
          {saved && (
            <>
              <Link
                href={`/photos/${photoId}`}
                className="text-sm text-[color:var(--accent)] hover:underline"
              >
                Katso kuvasivu →
              </Link>
              <Link
                href="/admin/photos?filter=untagged"
                className="text-sm text-[color:var(--accent)] hover:underline"
              >
                Muut merkitsemättömät kuvat
              </Link>
            </>
          )}
          {error && (
            <span className="text-sm text-red-600" role="alert">
              {error}
            </span>
          )}
        </div>
        {imgState === "error" && (
          <p className="mt-2 text-sm text-red-600" role="alert">
            Kuvaa ei voitu ladata. Tarkista, että olet kirjautunut sisään ja
            lataa sivu uudelleen.
          </p>
        )}
        {(detecting || modelStatus === "loading") && !error && (
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            Etsitään kasvoja kuvasta…
          </p>
        )}
        {info && !error && (
          <p className="mt-2 text-sm text-[color:var(--muted)]">{info}</p>
        )}
        <p className="mt-2 text-xs text-[color:var(--muted)]">
          Napsauta kasvoa kuvassa valitaksesi sen, tai vedä kuvaan uusi laatikko.
          Vihreä = vahvistettu, keltainen = mallin ehdotus, punainen = tuntematon.
        </p>
      </div>

      <aside className="grid grid-cols-[minmax(0,1fr)] gap-3 content-start">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[color:var(--muted)]">
            Kasvot ({boxes.length})
          </h2>
          {openCount > 0 && (
            <span className="text-xs text-[color:var(--muted)]">
              {openCount} ilman henkilöä
            </span>
          )}
        </div>
        {suggestionCount > 0 && (
          <button
            type="button"
            onClick={acceptAllSuggestions}
            className="px-3 py-1.5 rounded-md bg-amber-500 text-white text-sm"
          >
            Hyväksy kaikki ehdotukset ({suggestionCount})
          </button>
        )}
        {boxes.length === 0 && !detecting && modelStatus !== "loading" && (
          <p className="text-sm text-[color:var(--muted)]">
            Kasvoja ei ole vielä merkitty. Vedä kuvaan laatikko kasvon ympärille
            tai paina &ldquo;Tunnista kasvot&rdquo;. Jos kuvassa ei ole
            merkittäviä kasvoja, paina vain &ldquo;Tallenna&rdquo;: kuva katsotaan
            silloin käsitellyksi.
          </p>
        )}
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {boxes.map((b, i) => {
            const person = b.personId ? personById.get(b.personId) : undefined;
            const suggested = b.suggestedPersonId
              ? personById.get(b.suggestedPersonId)
              : undefined;
            const active = b._key === activeKey;
            return (
              <li
                key={b._key}
                className={`rounded-md border p-2 text-sm grid grid-cols-[minmax(0,1fr)] gap-2 ${
                  active
                    ? "border-sky-400 ring-1 ring-sky-400"
                    : "border-[color:var(--border)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="w-12 shrink-0">
                    <PhotoCrop
                      src={imageUrl}
                      box={{ x: b.x, y: b.y, w: b.w, h: b.h }}
                      aspect={1}
                      className="rounded"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveKey(active ? null : b._key)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block text-xs text-[color:var(--muted)]">
                      #{i + 1}
                    </span>
                    {person ? (
                      <>
                        <span className="block font-medium truncate">{person.name}</span>
                        {person.detail && (
                          <span className="block text-xs text-[color:var(--muted)] truncate">
                            {person.detail}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="block text-[color:var(--muted)]">
                        {suggested
                          ? `Ehdotus: ${suggested.name}`
                          : "Valitse henkilö"}
                      </span>
                    )}
                  </button>
                  <div className="shrink-0 grid gap-1 text-right text-xs">
                    {person && !active && (
                      <button
                        type="button"
                        onClick={() => setActiveKey(b._key)}
                        className="text-[color:var(--accent)] hover:underline"
                      >
                        vaihda
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeBox(b._key)}
                      className="text-red-600 hover:underline"
                    >
                      poista
                    </button>
                  </div>
                </div>
                {active && (
                  <PersonPicker
                    key={b._key}
                    persons={persons}
                    suggestedId={b.suggestedPersonId}
                    suggestedNote={
                      b.confidence
                        ? `ehdotus ${Math.round(b.confidence * 100)}%`
                        : "ehdotus"
                    }
                    recentIds={recentIds}
                    hintIds={shownExtras}
                    onPick={(id) => assignPerson(b._key, id)}
                    onCreate={(text) => createPerson(b._key, text)}
                  />
                )}
                {active && person && (
                  <button
                    type="button"
                    onClick={() => assignPerson(b._key, "")}
                    className="justify-self-start text-xs text-[color:var(--muted)] hover:underline"
                  >
                    tyhjennä valinta
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <section className="grid gap-2 rounded-md border border-dashed border-[color:var(--border)] p-3 text-sm">
          <h3 className="font-medium">Muut kuvassa olevat</h3>
          <p className="text-xs text-[color:var(--muted)]">
            Henkilöt, joiden kasvoja ei näy tai ei voi merkitä. He kuuluvat
            kuvaan ja näkyvät heidän sivullaan. Kasvoon merkityt lisätään
            automaattisesti.
          </p>
          {shownExtras.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {shownExtras.map((id) => (
                <li
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full border border-[color:var(--border)] px-2 py-0.5 text-xs"
                >
                  {personById.get(id)?.name}
                  <button
                    type="button"
                    onClick={() => removeExtra(id)}
                    aria-label={`Poista ${personById.get(id)?.name}`}
                    className="text-red-600 hover:underline"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          {addingExtra ? (
            <div className="grid gap-1">
              <PersonPicker
                persons={persons.filter((p) => !taggedIds.has(p.id) && !extraIds.includes(p.id))}
                recentIds={recentIds}
                onPick={addExtra}
                onCreate={async (text) => addExtra(await createPersonRecord(text))}
              />
              <button
                type="button"
                onClick={() => setAddingExtra(false)}
                className="justify-self-start text-xs text-[color:var(--muted)] hover:underline"
              >
                peruuta
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveKey(null);
                setAddingExtra(true);
              }}
              className="justify-self-start text-xs text-[color:var(--accent)] hover:underline"
            >
              + Lisää henkilö kuvaan
            </button>
          )}
        </section>
      </aside>
    </div>
  );
}

// Two detections whose centers land in the same box are almost certainly
// duplicates from re-running detection. Keep the newest so the descriptor
// stays fresh.
function dedupe(list: WorkingBox[]): WorkingBox[] {
  const out: WorkingBox[] = [];
  for (const b of list) {
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const dup = out.findIndex((o) => {
      const ox = o.x + o.w / 2;
      const oy = o.y + o.h / 2;
      const dist = Math.hypot(bx - ox, by - oy);
      const size = Math.max(b.w, b.h, o.w, o.h);
      return dist < size * 0.5;
    });
    if (dup === -1) out.push(b);
    else out[dup] = b;
  }
  return out;
}

// Prefer the server's { error } message over a bare status code.
async function errorText(res: Response, what: string): Promise<string> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      detail = (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {
      detail = text;
    }
  } catch {}
  return `${what} epäonnistui (HTTP ${res.status})${
    detail ? `: ${detail.slice(0, 200)}` : ""
  }`;
}
