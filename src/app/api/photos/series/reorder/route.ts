import { NextRequest, NextResponse } from "next/server";
import { seriesKey } from "@/lib/documentSeries";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { ids }: all pages of one document in the order
// they should be read; they are numbered 1..n.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  const photos = await readPhotos();
  const chosen = ids.map((id) => photos.find((p) => p.id === id));
  const keys = new Set(chosen.map((p) => seriesKey(p?.series)));
  if (ids.length < 2 || chosen.some((p) => !p) || keys.size !== 1 || keys.has("")) {
    return NextResponse.json({ error: "Sivujen pitää kuulua samaan asiakirjaan." }, { status: 400 });
  }
  const number = new Map(ids.map((id, i) => [id, i + 1]));
  await writePhotos(photos.map((p) => (number.has(p.id) ? { ...p, page: number.get(p.id) } : p)));
  return NextResponse.json({ ok: true });
}
