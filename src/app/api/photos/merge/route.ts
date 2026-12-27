import { NextRequest, NextResponse } from "next/server";
import { mergePhotos } from "@/lib/photoMerge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { keepId, removeId }.
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as
      | { keepId?: unknown; removeId?: unknown }
      | null;
    if (typeof body?.keepId !== "string" || typeof body?.removeId !== "string") {
      return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
    }
    const merged = await mergePhotos(body.keepId, body.removeId);
    if (!merged) return NextResponse.json({ error: "Kuvia ei löydy." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
