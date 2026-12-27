import { NextRequest, NextResponse } from "next/server";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { a, b }: the two photos are not duplicates,
// so the duplicates page stops offering them as a pair.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { a?: unknown; b?: unknown } | null;
  const { a, b } = body ?? {};
  if (typeof a !== "string" || typeof b !== "string" || a === b) {
    return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
  }
  const photos = await readPhotos();
  if (!photos.some((p) => p.id === a) || !photos.some((p) => p.id === b)) {
    return NextResponse.json({ error: "Kuvia ei löydy." }, { status: 404 });
  }
  const add = (p: (typeof photos)[number], other: string) =>
    p.notDuplicateOf?.includes(other)
      ? p
      : { ...p, notDuplicateOf: [...(p.notDuplicateOf ?? []), other] };
  await writePhotos(
    photos.map((p) => (p.id === a ? add(p, b) : p.id === b ? add(p, a) : p)),
  );
  return NextResponse.json({ ok: true });
}
