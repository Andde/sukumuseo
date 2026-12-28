import { NextRequest, NextResponse } from "next/server";
import { cleanName, seriesKey } from "@/lib/documentSeries";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { from, to }: renames a multi-page document.
// If `to` is the name of another series, the two become one.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    from?: unknown;
    to?: unknown;
    folder?: unknown;
  } | null;
  const from = seriesKey(typeof body?.from === "string" ? body.from : "");
  const to =
    typeof body?.to === "string" ? body.to.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  if (!from || !to) {
    return NextResponse.json({ error: "Anna asiakirjalle uusi nimi." }, { status: 400 });
  }
  const photos = await readPhotos();
  if (!photos.some((p) => seriesKey(p.series) === from)) {
    return NextResponse.json({ error: "Asiakirjaa ei löydy." }, { status: 404 });
  }
  // Pages of the series being joined keep their numbers; if they would clash
  // with the target's pages, the clashing ones are moved after the last page.
  const target = seriesKey(to);
  // Joining an existing series keeps its spelling.
  const name =
    (from !== target ? photos.find((p) => seriesKey(p.series) === target)?.series : undefined) ?? to;
  let next = Math.max(
    0,
    ...photos.filter((p) => seriesKey(p.series) === target).map((p) => p.page ?? 0),
  );
  const taken = new Set(
    photos.filter((p) => seriesKey(p.series) === target && p.page).map((p) => p.page!),
  );
  // A folder is only changed when the request carries one ("" removes it).
  const folderPatch = body && "folder" in body ? { folder: cleanName(body.folder) } : {};
  const renamed = photos.map((p) => {
    if (seriesKey(p.series) !== from) return p;
    if (from === target) return { ...p, series: name, ...folderPatch };
    let page = p.page;
    if (page && taken.has(page)) page = ++next;
    if (page) taken.add(page);
    return { ...p, series: name, page, ...folderPatch };
  });
  await writePhotos(renamed);
  return NextResponse.json({ ok: true });
}
