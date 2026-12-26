import { NextRequest, NextResponse } from "next/server";
import { readSuggestions, writeSuggestions } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// Admin only (proxy.ts): mark handled / not handled.
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const { status } = (await req.json()) as { status?: string };
  if (status !== "new" && status !== "done") {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }
  const items = await readSuggestions();
  if (!items.some((s) => s.id === id)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  await writeSuggestions(items.map((s) => (s.id === id ? { ...s, status } : s)));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const items = await readSuggestions();
  await writeSuggestions(items.filter((s) => s.id !== id));
  return NextResponse.json({ ok: true });
}
