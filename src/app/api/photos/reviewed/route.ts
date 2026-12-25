import { NextResponse } from "next/server";
import { readPhotos, writePhotos } from "@/lib/storage";
import { isFaceTagged } from "@/lib/photoStatus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One-off clean-up: photos that already list people but have no face boxes
// (saved before "reviewed" existed, or tagged only as "other people in the
// photo") are marked as handled.
// Auth: only the site-wide access gate in proxy.ts.
export async function POST() {
  const photos = await readPhotos();
  let changed = 0;
  const next = photos.map((p) => {
    if (!p.imageUrl || isFaceTagged(p) || !p.personIds?.length) return p;
    changed++;
    return { ...p, facesReviewed: true };
  });
  if (changed) await writePhotos(next);
  return NextResponse.json({ changed });
}
