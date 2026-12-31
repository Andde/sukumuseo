import { NextRequest, NextResponse } from "next/server";
import { MAX_TEXT_LENGTH, SITE_TEXTS, isTextKey } from "@/lib/siteTexts";
import { readSettings, writeSettings } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { texts: { key: text } }: the edited page texts.
// A text that is empty or equal to the built-in one is not stored, so the
// built-in text keeps applying (and later changes to it show up).
export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { texts?: unknown } | null;
  const texts = body?.texts;
  if (!texts || typeof texts !== "object" || Array.isArray(texts)) {
    return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
  }
  const defaults = new Map(SITE_TEXTS.map((t) => [t.key, t.def]));
  const kept: Record<string, string> = {};
  for (const [key, value] of Object.entries(texts)) {
    if (!isTextKey(key) || typeof value !== "string") continue;
    const text = value.trim().slice(0, MAX_TEXT_LENGTH);
    if (text && text !== defaults.get(key)) kept[key] = text;
  }
  const settings = await readSettings();
  const next = { ...settings, texts: Object.keys(kept).length ? kept : undefined };
  await writeSettings(next);
  return NextResponse.json({ ok: true });
}
