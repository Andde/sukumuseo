import { norm } from "@/lib/filenameInfo";

// File names that are only a camera/scanner counter say nothing about what the
// picture is, so their "prefix" does not name a document.
const COUNTER_WORDS = new Set([
  "img", "dsc", "dscn", "scan", "scanned", "image", "photo", "foto", "kuva",
  "pxl", "page", "sivu", "whatsapp image", "screenshot", "p", "s",
]);

// "Perhekuntalehti Hirvonen 1925 03.jpg" -> { prefix: "Perhekuntalehti Hirvonen
// 1925", n: 3 }: a name that ends in a running number. A bare year at the end
// (1925) is not a page number, and neither is a camera counter.
export function splitNumbered(filename: string): { prefix: string; n: number } | null {
  const base = filename.replace(/\.[^./\\]+$/, "");
  const m = /^(.*?)(?:[\s_.-]+|(?<=\D))0*(\d{1,3})$/.exec(base);
  if (!m) return null;
  const prefix = m[1].replace(/_/g, " ").replace(/\s+/g, " ").replace(/[\s\-–—,;.]+$/g, "").replace(/[\s_.-]+(?:s|p|sivu|page|nro)$/i, "").replace(/[\s\-–—,;.]+$/g, "").trim();
  const key = norm(prefix);
  if (prefix.length < 3 || COUNTER_WORDS.has(key) || /^\d+$/.test(key)) return null;
  const n = Number(m[2]);
  return n > 0 ? { prefix: prefix.charAt(0).toUpperCase() + prefix.slice(1), n } : null;
}

export type NumberedGroup<T> = {
  prefix: string;
  members: { item: T; n: number }[];
};

// Items whose file names share a prefix and differ by a running number, in
// groups of at least two, pages in number order. `group` keeps files of
// different folders apart.
export function groupNumbered<T>(
  items: T[],
  filename: (t: T) => string | undefined,
  group: (t: T) => string = () => "",
): NumberedGroup<T>[] {
  const groups = new Map<string, NumberedGroup<T>>();
  for (const item of items) {
    const name = filename(item);
    const parts = name ? splitNumbered(name) : null;
    if (!parts) continue;
    const key = `${group(item)}\u0000${norm(parts.prefix)}`;
    const g = groups.get(key) ?? { prefix: parts.prefix, members: [] };
    g.members.push({ item, n: parts.n });
    groups.set(key, g);
  }
  return [...groups.values()]
    .filter((g) => g.members.length >= 2)
    .map((g) => ({ ...g, members: g.members.sort((a, b) => a.n - b.n) }));
}

// The name a stored photo is numbered by: its display name (title) if that ends
// in a running number, else its original file name.
export function numberedName(p: { title?: string; originalFilename?: string }): string | undefined {
  for (const name of [p.title, p.originalFilename]) {
    if (name && splitNumbered(name)) return name;
  }
  return undefined;
}
