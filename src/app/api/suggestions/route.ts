import { NextRequest, NextResponse } from "next/server";
import {
  assertWritable,
  nextSuggestionId,
  readSuggestions,
  writeSuggestions,
} from "@/lib/storage";
import type { Suggestion } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TARGETS = ["person", "photo", "place", "story", "general"] as const;
const MAX_STORED = 500;

// Anyone with the site access code may send a suggestion (proxy.ts leaves this
// one POST open); everything else about suggestions is admin-only.
export async function POST(req: NextRequest) {
  try {
    assertWritable();
    const body = (await req.json()) as Record<string, unknown>;
    // Hidden field that only bots fill in.
    if (typeof body.website === "string" && body.website) {
      return NextResponse.json({ ok: true });
    }
    const message = String(body.message ?? "").trim().slice(0, 2000);
    if (message.length < 3) {
      return NextResponse.json({ error: "Kirjoita viesti" }, { status: 400 });
    }
    const targetType = TARGETS.includes(body.targetType as never)
      ? (body.targetType as Suggestion["targetType"])
      : "general";
    const items = await readSuggestions();
    if (items.length >= MAX_STORED) {
      return NextResponse.json(
        { error: "Ehdotuksia on liikaa, yritä myöhemmin uudelleen" },
        { status: 429 },
      );
    }
    const item: Suggestion = {
      id: nextSuggestionId(items),
      createdAt: new Date().toISOString(),
      targetType,
      targetId: String(body.targetId ?? "").slice(0, 80) || undefined,
      targetLabel: String(body.targetLabel ?? "").slice(0, 200) || undefined,
      message,
      name: String(body.name ?? "").trim().slice(0, 100) || undefined,
      status: "new",
    };
    await writeSuggestions([...items, item]);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
