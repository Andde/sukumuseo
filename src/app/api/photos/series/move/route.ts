import { NextRequest, NextResponse } from "next/server";
import { cleanName, renumber, seriesKey } from "@/lib/documentSeries";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { ids, to, folder? }. The pages `ids` (in the
// order they should come) are moved to the end of the document `to`: an
// existing one (its spelling and folder are kept) or a new one. An empty `to`
// takes the pages out of their documents, each becoming a document of its own.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    ids?: unknown;
    to?: unknown;
    folder?: unknown;
  } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  if (ids.length === 0) {
    return NextResponse.json({ error: "Valitse siirrettävät sivut." }, { status: 400 });
  }
  const photos = await readPhotos();
  const chosen = ids.map((id) => photos.find((p) => p.id === id));
  if (chosen.some((p) => !p)) {
    return NextResponse.json({ error: "Kuvia ei löydy." }, { status: 404 });
  }
  const moving = new Set(ids);
  const order = new Map(ids.map((id, i) => [id, i]));
  const to = cleanName(body?.to);
  const touched = new Set(chosen.map((p) => seriesKey(p!.series)).filter(Boolean));

  let next: typeof photos;
  if (!to) {
    // Out of the document: a page keeps working as a single document, so it
    // needs a name of its own if its title was dropped when it was grouped.
    next = photos.map((p) => {
      if (!moving.has(p.id) || !seriesKey(p.series)) return p;
      const title = p.title?.trim() || `${p.series!.trim()}, sivu ${p.page ?? 1}`;
      return { ...p, title, series: undefined, page: undefined };
    });
  } else {
    const key = seriesKey(to);
    touched.add(key);
    const existing = photos.filter((p) => seriesKey(p.series) === key && !moving.has(p.id));
    const name = existing[0]?.series?.trim() ?? to;
    const folder = existing.length
      ? existing.find((p) => p.folder?.trim())?.folder
      : (cleanName(body?.folder) ?? chosen.find((p) => p!.folder?.trim())?.folder);
    const kind = existing.length ? existing[0].kind : undefined;
    // After the pages the document already has.
    let last = Math.max(0, ...existing.map((p) => p.page ?? 0));
    const placed = new Map<string, number>();
    for (const id of [...moving].sort((a, b) => order.get(a)! - order.get(b)!)) placed.set(id, ++last);
    next = photos.map((p) =>
      placed.has(p.id)
        ? {
            ...p,
            series: name,
            page: placed.get(p.id),
            folder: folder ?? p.folder,
            kind: existing.length ? kind : p.kind,
          }
        : p,
    );
  }
  await writePhotos(renumber(next, touched));
  return NextResponse.json({ ok: true });
}
