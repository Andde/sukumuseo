import { NextRequest, NextResponse } from "next/server";
import { DUPLICATE_MAX_DISTANCE, hashDistance, isHash } from "@/lib/phash";
import { readPhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { hashes: string[] } (picture hashes computed
// in the browser). For each hash, the stored photos that look the same,
// nearest first.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { hashes?: unknown } | null;
  const hashes = Array.isArray(body?.hashes) ? body.hashes.slice(0, 500) : [];
  const photos = (await readPhotos()).filter((p) => p.hash && p.imageUrl);
  const matches = hashes.map((h) => {
    if (!isHash(h)) return [];
    return photos
      .map((p) => ({ p, distance: hashDistance(h, p.hash!) }))
      .filter((m) => m.distance <= DUPLICATE_MAX_DISTANCE)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3)
      .map(({ p, distance }) => ({
        id: p.id,
        title: p.title,
        year: p.year,
        imageUrl: p.imageUrl,
        distance,
      }));
  });
  return NextResponse.json({ matches });
}
