import { NextRequest, NextResponse } from "next/server";
import { cleanName } from "@/lib/documentSeries";
import { norm } from "@/lib/filenameInfo";
import { numberedName, splitNumbered } from "@/lib/numbered";
import { readPhotos, writePhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin only (proxy.ts). Body: { ids, name, folder?, makeDocument? }: the
// photos become the pages of one multi-page document. Page numbers come from
// the numbers at the end of the file names, else from the order of `ids`.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    ids?: unknown;
    name?: unknown;
    folder?: unknown;
    makeDocument?: unknown;
  } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  const name = cleanName(body?.name);
  if (ids.length < 2 || !name) {
    return NextResponse.json({ error: "Valitse vähintään kaksi kuvaa ja anna nimi." }, { status: 400 });
  }
  const folder = cleanName(body?.folder);
  const photos = await readPhotos();
  const chosen = ids.map((id) => photos.find((p) => p.id === id));
  if (chosen.some((p) => !p)) {
    return NextResponse.json({ error: "Kuvia ei löydy." }, { status: 404 });
  }

  // Numbers from file names, if they are all there and different.
  const nums = chosen.map((p) => {
    const nm = numberedName(p!);
    return nm ? splitNumbered(nm)?.n : undefined;
  });
  const usable = nums.every((n) => n) && new Set(nums).size === nums.length;
  const order = chosen
    .map((p, i) => ({ id: p!.id, page: usable ? nums[i]! : i + 1 }))
    .sort((a, b) => a.page - b.page);
  const pageOf = new Map(order.map((o, i) => [o.id, usable ? o.page : i + 1]));

  // Titles that only repeat the file name are dropped: the pages show no name.
  const nameKey = norm(name);
  const next = photos.map((p) => {
    if (!pageOf.has(p.id)) return p;
    const titleKey = norm(p.title ?? "");
    return {
      ...p,
      series: name,
      page: pageOf.get(p.id),
      folder: folder ?? p.folder,
      kind: body?.makeDocument && !p.kind ? ("document" as const) : p.kind,
      title: titleKey && (titleKey.startsWith(nameKey) || nameKey.startsWith(titleKey)) ? "" : p.title,
    };
  });
  await writePhotos(next);
  return NextResponse.json({ ok: true });
}
