import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_HELP } from "@/lib/helpDefault";
import { readSettings, writeSettings } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_HELP_LENGTH = 40000;

// Admin only (proxy.ts). Body: { help }: the help page as markdown. An empty
// text (or the built-in one) restores the built-in help.
export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { help?: unknown } | null;
  if (typeof body?.help !== "string") {
    return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
  }
  const help = body.help.replace(/\r\n/g, "\n").trim();
  if (help.length > MAX_HELP_LENGTH) {
    return NextResponse.json({ error: "Ohje on liian pitkä." }, { status: 400 });
  }
  const settings = await readSettings();
  const keep = help && help !== DEFAULT_HELP.trim() ? help : undefined;
  await writeSettings({ ...settings, help: keep });
  return NextResponse.json({ ok: true });
}
