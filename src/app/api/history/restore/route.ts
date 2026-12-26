import { NextRequest, NextResponse } from "next/server";
import { assertWritable, readHistory, readSnapshot, restoreCollection } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Puts a collection back to the state before a logged change. The restore is
// itself logged (with the current state as its snapshot), so it can be undone.
export async function POST(req: NextRequest) {
  try {
    assertWritable();
    const { id } = (await req.json()) as { id?: string };
    const entry = (await readHistory()).find((e) => e.id === id);
    if (!entry) {
      return NextResponse.json({ error: "Muutosta ei löytynyt" }, { status: 404 });
    }
    const data = await readSnapshot(entry);
    await restoreCollection(entry.collection, data, "Palautus");
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
