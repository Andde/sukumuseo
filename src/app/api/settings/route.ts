import { NextRequest, NextResponse } from "next/server";
import { readPhotos, readSettings, writeSettings } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Site-wide settings edited from /admin. Currently only the home page hero
// photo. Auth: only the site-wide access gate in proxy.ts.
export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      heroPhotoId?: unknown;
    } | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
    }
    const heroPhotoId =
      typeof body.heroPhotoId === "string" ? body.heroPhotoId.trim() : "";
    if (heroPhotoId) {
      const photos = await readPhotos();
      if (!photos.some((p) => p.id === heroPhotoId && p.imageUrl)) {
        return NextResponse.json({ error: "Kuvaa ei löydy." }, { status: 400 });
      }
    }
    const next = { ...(await readSettings()), heroPhotoId: heroPhotoId || undefined };
    await writeSettings(next);
    return NextResponse.json({ settings: next });
  } catch (err) {
    console.error("settings save failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
