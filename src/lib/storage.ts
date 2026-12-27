import { promises as fs } from "node:fs";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { revalidateTag, unstable_cache } from "next/cache";
import type {
  Person,
  Photo,
  Place,
  Story,
  FamilyBranch,
  SiteSettings,
  Suggestion,
} from "@/lib/types";

// Runtime-facing read/write layer. data.ts wraps these for the render path;
// admin API routes call the writers directly.
//
// Two backends, picked by whether a Blob store is configured (see blobEnabled):
//  - configured (Vercel): each collection is a private blob `data/<name>.json`.
//    Until a collection is first written, reads fall back to the bundled
//    src/data/<name>.json (the seed), so a fresh store works without a
//    migration step. After the first write the blob is the source of truth and
//    later edits to the seed files no longer show up.
//  - not configured (local dev): the src/data/*.json files are read and written
//    directly.
//
// This assumes a single writer (the maintainer using /admin). If the site ever
// runs multi-user, add locking or move to a real DB before adding concurrent
// writes.

// Newer Vercel Blob stores authenticate with OIDC (BLOB_STORE_ID plus the
// VERCEL_OIDC_TOKEN Vercel injects at runtime) and have no read-write token;
// older stores expose BLOB_READ_WRITE_TOKEN. The SDK accepts either.
export const blobEnabled = () =>
  !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

// How the browser uploads straight to Blob: "token" (client token, needs the
// read-write token), "presigned" (OIDC stores) or null (no Blob store).
export type DirectUploadMode = "token" | "presigned" | null;
export function directUploadMode(): DirectUploadMode {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "token";
  if (process.env.BLOB_STORE_ID) return "presigned";
  return null;
}

// On Vercel the filesystem is read-only, so a missing Blob store must fail
// loudly instead of falling through to the local-file backend.
export function assertWritable(): void {
  if (process.env.VERCEL && !blobEnabled()) {
    throw new Error(
      "Blob-store puuttuu: yhdistä store projektiin (BLOB_STORE_ID tai BLOB_READ_WRITE_TOKEN) ja deployaa uudelleen.",
    );
  }
}

const DATA_DIR = path.join(process.cwd(), "src", "data");

type FileMap = {
  persons: Person[];
  photos: Photo[];
  places: Place[];
  stories: Story[];
  branches: FamilyBranch[];
  settings: SiteSettings;
  suggestions: Suggestion[];
};

// Straight from storage, never cached: used by every writer so a
// read-modify-write cycle always starts from the latest data.
async function readJson<K extends keyof FileMap>(name: K): Promise<FileMap[K]> {
  if (blobEnabled()) {
    // useCache:false reads straight from origin so edits show up immediately.
    const res = await get(`data/${name}.json`, {
      access: "private",
      useCache: false,
    });
    if (res && res.statusCode === 200) {
      return JSON.parse(await new Response(res.stream).text()) as FileMap[K];
    }
  }
  const file = path.join(DATA_DIR, `${name}.json`);
  const raw = await fs.readFile(file, "utf8");
  return JSON.parse(raw) as FileMap[K];
}

// The copy the public pages read. On Vercel it comes from Next's data cache
// (shared by all instances) and is dropped the moment a collection is
// written, so a page view no longer costs a Blob round trip. Face embeddings
// are left out: they are large, only the face tagger needs them, and the
// cache entry size is limited.
const TAG = (name: string) => `data-${name}`;

function forReading<K extends keyof FileMap>(name: K, data: FileMap[K]): FileMap[K] {
  if (name !== "persons") return data;
  return (data as Person[]).map((p) => {
    if (!p.faceDescriptors) return p;
    const rest = { ...p };
    delete rest.faceDescriptors;
    return rest;
  }) as FileMap[K];
}

export async function readForPages<K extends keyof FileMap>(
  name: K,
): Promise<FileMap[K]> {
  // DATA_CACHE=1 turns the cache on without a Blob store (for testing it).
  if (!blobEnabled() && process.env.DATA_CACHE !== "1") {
    return forReading(name, await readJson(name));
  }
  return unstable_cache(
    async () => forReading(name, await readJson(name)),
    ["data", name],
    { tags: [TAG(name)], revalidate: 3600 },
  )();
}

async function writeJson<K extends keyof FileMap>(
  name: K,
  data: FileMap[K],
  opts: { history?: boolean; note?: string } = {},
): Promise<void> {
  assertWritable();
  const keepHistory = opts.history !== false && name !== "suggestions";
  let before: FileMap[K] | undefined;
  if (keepHistory) {
    try {
      before = await readJson(name);
    } catch {
      before = undefined;
    }
  }
  const text = JSON.stringify(data, null, 2) + "\n";
  if (blobEnabled()) {
    await put(`data/${name}.json`, text, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
  } else {
    const file = path.join(DATA_DIR, `${name}.json`);
    const tmp = `${file}.tmp`;
    await fs.writeFile(tmp, text, "utf8");
    // Atomic replace so a crash mid-write never leaves a truncated JSON file.
    await fs.rename(tmp, file);
  }
  try {
    revalidateTag(TAG(name), { expire: 0 });
  } catch {
    // Not inside a request (a script): nothing cached to drop.
  }
  if (keepHistory && before !== undefined) {
    try {
      await recordHistory(name, before, data, opts.note);
    } catch (err) {
      // The change itself is saved; only its undo entry is missing.
      console.error("history failed", err);
    }
  }
}

// --- Change history -------------------------------------------------------
// Every write keeps the data as it was before (a snapshot) and one line in a
// log. Writes to the same collection within a few minutes (e.g. tagging many
// faces) share one entry, so the log stays readable and its undo points sit
// before a whole working session rather than before every click.

export type HistoryEntry = {
  id: string;
  at: string;
  collection: keyof FileMap;
  added: string[];
  removed: string[];
  changed: string[];
  note?: string;
  snapshot: string;
};

const HISTORY_KEEP = 40;
const MERGE_WINDOW_MS = 10 * 60 * 1000;
const HISTORY_DIR = path.join(process.cwd(), ".history");
const MAX_LABELS = 8;

type Labeled = { id: string } & Record<string, unknown>;
const labelOf = (x: Labeled) =>
  String(x.fullName ?? x.title ?? x.name ?? x.id);

function diffCollection(before: unknown, after: unknown) {
  if (!Array.isArray(before) || !Array.isArray(after)) {
    return {
      added: [] as string[],
      removed: [] as string[],
      changed: JSON.stringify(before) === JSON.stringify(after) ? [] : ["asetukset"],
    };
  }
  const old = new Map((before as Labeled[]).map((x) => [x.id, x]));
  const added: string[] = [];
  const changed: string[] = [];
  const seen = new Set<string>();
  for (const x of after as Labeled[]) {
    seen.add(x.id);
    const prev = old.get(x.id);
    if (!prev) added.push(labelOf(x));
    else if (JSON.stringify(prev) !== JSON.stringify(x)) changed.push(labelOf(x));
  }
  const removed = [...old].filter(([id]) => !seen.has(id)).map(([, x]) => labelOf(x));
  return { added, removed, changed };
}

async function readRaw(rel: string): Promise<string | undefined> {
  if (blobEnabled()) {
    const res = await get(rel, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return undefined;
    return new Response(res.stream).text();
  }
  try {
    return await fs.readFile(path.join(HISTORY_DIR, rel.replace(/^history\//, "")), "utf8");
  } catch {
    return undefined;
  }
}

async function writeRaw(rel: string, text: string): Promise<void> {
  if (blobEnabled()) {
    await put(rel, text, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }
  const file = path.join(HISTORY_DIR, rel.replace(/^history\//, ""));
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text, "utf8");
}

async function deleteRaw(rel: string): Promise<void> {
  try {
    if (blobEnabled()) await del(rel);
    else await fs.rm(path.join(HISTORY_DIR, rel.replace(/^history\//, "")), { force: true });
  } catch {
    // An orphan snapshot is harmless.
  }
}

export async function readHistory(): Promise<HistoryEntry[]> {
  const raw = await readRaw("history/log.json");
  return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
}

export async function readSnapshot(entry: HistoryEntry): Promise<unknown> {
  const raw = await readRaw(entry.snapshot);
  if (raw === undefined) throw new Error("Tallenne puuttuu");
  return JSON.parse(raw);
}

async function recordHistory(
  name: keyof FileMap,
  before: unknown,
  after: unknown,
  note?: string,
) {
  const d = diffCollection(before, after);
  if (!d.added.length && !d.removed.length && !d.changed.length) return;
  const log = await readHistory();
  const now = new Date();
  const last = log.find((e) => e.collection === name);
  if (
    last &&
    !note &&
    !last.note &&
    now.getTime() - new Date(last.at).getTime() < MERGE_WINDOW_MS
  ) {
    // Same working session: keep the older snapshot, widen the summary.
    const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
    last.at = now.toISOString();
    last.added = union(last.added, d.added);
    last.removed = union(last.removed, d.removed);
    last.changed = union(last.changed, d.changed).filter(
      (l) => !last.added.includes(l),
    );
  } else {
    const id = now.toISOString().replace(/[-:.TZ]/g, "");
    const snapshot = `history/${name}/${id}.json`;
    await writeRaw(snapshot, JSON.stringify(before));
    log.unshift({
      id,
      at: now.toISOString(),
      collection: name,
      ...d,
      note,
      snapshot,
    });
  }
  const kept: HistoryEntry[] = [];
  const perCollection = new Map<string, number>();
  for (const e of log) {
    const n = (perCollection.get(e.collection) ?? 0) + 1;
    perCollection.set(e.collection, n);
    if (n <= HISTORY_KEEP) kept.push(e);
    else await deleteRaw(e.snapshot);
  }
  await writeRaw("history/log.json", JSON.stringify(kept));
}

export function summarizeLabels(labels: string[]): string {
  const shown = labels.slice(0, MAX_LABELS).join(", ");
  return labels.length > MAX_LABELS
    ? `${shown} ja ${labels.length - MAX_LABELS} muuta`
    : shown;
}

// Puts a whole collection back to an earlier state (used by the undo page).
export async function restoreCollection(
  name: keyof FileMap,
  data: unknown,
  note: string,
): Promise<void> {
  await writeJson(name, data as FileMap[typeof name], { note });
}

export const readPersons = () => readJson("persons");
export const readPersonsWithFaces = readPersons;
export const readPhotos = () => readJson("photos");
export const readPlaces = () => readJson("places");
export const readStories = () => readJson("stories");
export const readBranches = () => readJson("branches");
// Settings are optional: a missing seed/blob just means "nothing set yet".
export const readSettings = async (): Promise<SiteSettings> => {
  try {
    return await readJson("settings");
  } catch {
    return {};
  }
};

export const writePersons = (d: Person[]) => writeJson("persons", d);
export const writePhotos = (d: Photo[]) => writeJson("photos", d);
// For derived data (picture hashes): no undo entry per batch.
export const writePhotosQuiet = (d: Photo[]) => writeJson("photos", d, { history: false });
export const writePlaces = (d: Place[]) => writeJson("places", d);
export const writeStories = (d: Story[]) => writeJson("stories", d);
export const writeBranches = (d: FamilyBranch[]) => writeJson("branches", d);
export const writeSettings = (d: SiteSettings) => writeJson("settings", d);
export const readSuggestions = () => readJson("suggestions");
export const writeSuggestions = (d: Suggestion[]) => writeJson("suggestions", d);

function nextId(prefix: string, items: { id: string }[]): string {
  const re = new RegExp(`^${prefix}_(\\d+)$`);
  const nums = items
    .map((i) => re.exec(i.id)?.[1])
    .filter((n): n is string => !!n)
    .map((n) => parseInt(n, 10));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${prefix}_${String(next).padStart(3, "0")}`;
}

export const nextPhotoId = (photos: Photo[]) => nextId("photo", photos);
export const nextPersonId = (persons: Person[]) => nextId("person", persons);
export const nextPlaceId = (places: Place[]) => nextId("place", places);
export const nextSuggestionId = (items: Suggestion[]) => nextId("suggestion", items);
