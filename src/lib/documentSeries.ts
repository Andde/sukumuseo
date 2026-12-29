import type { Photo } from "@/lib/types";

// A multi-page document (a family sheet scanned page by page, a letter of
// several sheets) is a "series": its pages share the same `series` name and
// have a page number. A page without a series is a document of its own.

export const seriesKey = (s?: string): string =>
  (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export const hasSeries = (p: Pick<Photo, "series">): boolean => !!seriesKey(p.series);

export const byPage = (a: Photo, b: Photo): number =>
  (a.page ?? 9999) - (b.page ?? 9999) ||
  (a.uploadedAt ?? "").localeCompare(b.uploadedAt ?? "") ||
  a.id.localeCompare(b.id, "fi", { numeric: true });

// The pages of `p`'s series among `docs`, in page order (just `p` if none).
export function pagesOf(p: Photo, docs: Photo[]): Photo[] {
  const key = seriesKey(p.series);
  if (!key) return [p];
  const pages = docs.filter((d) => seriesKey(d.series) === key).sort(byPage);
  return pages.length ? pages : [p];
}

export const cleanName = (v: unknown, max = 120): string | undefined =>
  String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max) || undefined;

export type DocumentItem = {
  // Folder the document is filed under, if any.
  folder?: string;
  // The photo that stands for the whole item (first page of a series).
  cover: Photo;
  // Display name: the series name, else the photo's title.
  series?: string;
  // Pages in the whole series (1 for a single document).
  pageCount: number;
  year?: number;
};

// One item per series and one per single document. `docs` are the documents
// to list; `all` (default the same) is where the page counts come from.
export function groupDocuments(docs: Photo[], all: Photo[] = docs): DocumentItem[] {
  const items: DocumentItem[] = [];
  const seen = new Set<string>();
  for (const d of [...docs].sort(byPage)) {
    const key = seriesKey(d.series);
    if (!key) {
      items.push({ cover: d, folder: d.folder?.trim() || undefined, pageCount: 1, year: d.year });
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    const pages = pagesOf(d, all);
    const cover = docs.filter((x) => seriesKey(x.series) === key).sort(byPage)[0];
    items.push({
      cover,
      folder: pages.find((p) => p.folder?.trim())?.folder?.trim(),
      series: d.series!.trim(),
      pageCount: pages.length,
      year: pages.find((p) => p.year)?.year,
    });
  }
  return items;
}

export const sortItems = (items: DocumentItem[]): DocumentItem[] =>
  [...items].sort(
    (a, b) =>
      (a.year ?? 9999) - (b.year ?? 9999) ||
      (a.series ?? a.cover.title).localeCompare(b.series ?? b.cover.title, "fi"),
  );

// Existing series names (one spelling per series), for autocomplete.
export function seriesNames(photos: Photo[]): string[] {
  const byKey = new Map<string, string>();
  for (const p of photos) {
    const key = seriesKey(p.series);
    if (key && !byKey.has(key)) byKey.set(key, p.series!.trim());
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "fi"));
}

// Existing folder names (one spelling each), for autocomplete.
export function folderNames(photos: Photo[]): string[] {
  const byKey = new Map<string, string>();
  for (const p of photos) {
    const key = seriesKey(p.folder);
    if (key && !byKey.has(key)) byKey.set(key, p.folder!.trim());
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "fi"));
}

export type FolderGroup = { name?: string; items: DocumentItem[] };

// Documents grouped by folder: named folders A-Z, documents without a folder
// last.
export function groupByFolder(items: DocumentItem[]): FolderGroup[] {
  const byKey = new Map<string, FolderGroup>();
  for (const it of items) {
    const key = seriesKey(it.folder);
    const g = byKey.get(key) ?? { name: it.folder, items: [] };
    g.items.push(it);
    byKey.set(key, g);
  }
  return [...byKey.entries()]
    .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "fi")))
    .map(([, g]) => g);
}

export const folderAnchor = (name: string): string =>
  `kansio-${seriesKey(name).replace(/[^a-z0-9äöå]+/g, "-").replace(/^-|-$/g, "")}`;

// Pages of the given series (keys) numbered 1..n in their current order, so
// that moving, removing and joining pages leaves no gaps or clashes.
export function renumber(photos: Photo[], keys: Set<string>): Photo[] {
  const number = new Map<string, number>();
  for (const key of keys) {
    photos
      .filter((p) => seriesKey(p.series) === key)
      .sort(byPage)
      .forEach((p, i) => number.set(p.id, i + 1));
  }
  return photos.map((p) => (number.has(p.id) ? { ...p, page: number.get(p.id) } : p));
}
