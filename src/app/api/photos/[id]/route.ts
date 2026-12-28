import { NextRequest, NextResponse } from "next/server";
import { cleanName, seriesKey } from "@/lib/documentSeries";
import { isHash } from "@/lib/phash";
import { readPhotos, writePhotos } from "@/lib/storage";
import { deletePhotoEverywhere } from "@/lib/photoDelete";
import type { FaceBox, Photo } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PatchBody = Partial<
  Pick<
    Photo,
    | "title"
    | "description"
    | "year"
    | "placeId"
    | "personIds"
    | "tags"
    | "faces"
    | "facesReviewed"
    | "noPeople"
    | "imageUrl"
    | "originalImageUrl"
    | "hash"
    | "series"
    | "page"
    | "folder"
  >
> & { kind?: "document" | "obituary" | "" };

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    return await patchPhoto(req, id);
  } catch (err) {
    console.error("photo patch failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    if (!(await deletePhotoEverywhere(id))) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("photo delete failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function patchPhoto(req: NextRequest, id: string) {
  const patch = (await req.json().catch(() => null)) as PatchBody | null;
  if (!patch || typeof patch !== "object") {
    return NextResponse.json({ error: "Virheellinen pyyntö." }, { status: 400 });
  }

  for (const key of ["imageUrl", "originalImageUrl"] as const) {
    const v = patch[key];
    if (v !== undefined && v !== "" && !isOwnImageUrl(v)) {
      return NextResponse.json({ error: "Virheellinen kuvan osoite." }, { status: 400 });
    }
  }

  if (patch.hash !== undefined && !isHash(patch.hash)) {
    return NextResponse.json({ error: "Virheellinen kuvan tunniste." }, { status: 400 });
  }

  const rawPage = (patch as { page?: unknown }).page;
  const page =
    rawPage === null || rawPage === undefined || rawPage === "" ? undefined : Number(rawPage);
  if (page !== undefined && !(Number.isInteger(page) && page > 0 && page < 10000)) {
    return NextResponse.json({ error: "Sivunumero on virheellinen." }, { status: 400 });
  }

  const rawYear = (patch as { year?: unknown }).year;
  const yearGiven = "year" in patch;
  const year =
    rawYear === null || rawYear === undefined || rawYear === ""
      ? undefined
      : Number(rawYear);
  if (yearGiven && year !== undefined && !(Number.isInteger(year) && year > 0 && year < 10000)) {
    return NextResponse.json({ error: "Vuosi on virheellinen." }, { status: 400 });
  }

  const photos = await readPhotos();
  const idx = photos.findIndex((p) => p.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const current = photos[idx];
  const { kind: _kind, ...rest } = patch;
  void _kind;
  const next: Photo = { ...current, ...rest };

  if (patch.title !== undefined) next.title = String(patch.title).trim();
  if (patch.description !== undefined) {
    next.description = String(patch.description).trim() || undefined;
  }
  if (yearGiven) next.year = year;
  if ("series" in patch) {
    next.series = String(patch.series ?? "").trim().replace(/\s+/g, " ").slice(0, 120) || undefined;
  }
  if ("page" in patch) next.page = page;
  if ("folder" in patch) next.folder = cleanName(patch.folder);
  // A page number means nothing without a series.
  if (!next.series) next.page = undefined;
  if (patch.placeId !== undefined) next.placeId = patch.placeId || undefined;
  // "" clears the link to the original (used when reverting an enhancement).
  if (patch.originalImageUrl === "") next.originalImageUrl = undefined;
  // "" turns a document back into an ordinary photo.
  if (patch.kind !== undefined) {
    next.kind =
      patch.kind === "document" || patch.kind === "obituary" ? patch.kind : undefined;
  }
  if (patch.faces) next.faces = patch.faces.map(normalizeFace);
  if (patch.personIds !== undefined) {
    next.personIds = patch.personIds.length ? patch.personIds : undefined;
  }
  if (patch.noPeople !== undefined) next.noPeople = patch.noPeople ? true : undefined;
  if (patch.tags !== undefined) {
    next.tags = patch.tags.length ? patch.tags : undefined;
  }

  photos[idx] = next;
  // All pages of a series are filed in the same folder.
  if ("folder" in patch && seriesKey(next.series)) {
    for (let i = 0; i < photos.length; i++) {
      if (seriesKey(photos[i].series) === seriesKey(next.series)) {
        photos[i] = { ...photos[i], folder: next.folder };
      }
    }
  }
  await writePhotos(photos);
  return NextResponse.json({ photo: next });
}

// Only images this site stores itself: private blobs served via /api/files or
// local public/photos files.
function isOwnImageUrl(v: unknown): boolean {
  return (
    typeof v === "string" &&
    (v.startsWith("/api/files/photos/") || v.startsWith("/photos/")) &&
    !v.split("/").some((p) => p === "..")
  );
}

function normalizeFace(f: FaceBox): FaceBox {
  return {
    x: clamp01(f.x),
    y: clamp01(f.y),
    w: clamp01(f.w),
    h: clamp01(f.h),
    personId: f.personId,
    suggestedPersonId: f.suggestedPersonId,
    confidence: f.confidence,
    descriptor: f.descriptor,
  };
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}
