import { NextRequest, NextResponse } from "next/server";
import { cleanName, seriesKey } from "@/lib/documentSeries";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { from, to }: renames a folder of the History
// page. An existing name joins the two folders; an empty `to` removes the
// folder (its documents go to "Muut asiakirjat").
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { from?: unknown; to?: unknown } | null;
  const from = seriesKey(typeof body?.from === "string" ? body.from : "");
  const to = cleanName(body?.to);
  if (!from) return NextResponse.json({ error: "Kansiota ei löydy." }, { status: 400 });
  const photos = await readPhotos();
  if (!photos.some((p) => seriesKey(p.folder) === from)) {
    return NextResponse.json({ error: "Kansiota ei löydy." }, { status: 404 });
  }
  // Joining an existing folder keeps its spelling.
  const name =
    (to && seriesKey(to) !== from
      ? photos.find((p) => seriesKey(p.folder) === seriesKey(to))?.folder?.trim()
      : undefined) ?? to;
  await writePhotos(
    photos.map((p) => (seriesKey(p.folder) === from ? { ...p, folder: name } : p)),
  );
  return NextResponse.json({ ok: true });
}
