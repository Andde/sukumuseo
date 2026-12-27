import { NextRequest, NextResponse } from "next/server";
import {
  readPersons,
  readPhotos,
  readSuggestions,
  writePhotos,
  writeSuggestions,
} from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const TOLERANCE = 0.02;

// Admin only (proxy.ts): accepts a visitor's proposal for a face. The person
// is written to the matching face box of the photo, the photo's person list is
// updated, and the suggestion is marked handled.
export async function POST(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const suggestions = await readSuggestions();
  const s = suggestions.find((x) => x.id === id);
  if (!s) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (s.targetType !== "photo" || !s.targetId || !s.face?.personId) {
    return NextResponse.json(
      { error: "Ehdotuksessa ei ole hyväksyttävää henkilöä." },
      { status: 400 },
    );
  }
  const { face, targetId } = s;
  const personId = face!.personId!;

  if (!(await readPersons()).some((p) => p.id === personId)) {
    return NextResponse.json({ error: "Henkilöä ei löydy enää." }, { status: 409 });
  }
  const photos = await readPhotos();
  const idx = photos.findIndex((p) => p.id === targetId);
  if (idx === -1) {
    return NextResponse.json({ error: "Kuvaa ei löydy enää." }, { status: 409 });
  }
  const photo = photos[idx];
  // The face box may have been re-drawn since the proposal: match by position.
  const fi = (photo.faces ?? []).findIndex(
    (f) =>
      Math.abs(f.x - face!.x) < TOLERANCE &&
      Math.abs(f.y - face!.y) < TOLERANCE &&
      Math.abs(f.w - face!.w) < TOLERANCE &&
      Math.abs(f.h - face!.h) < TOLERANCE,
  );
  if (fi !== -1 && photo.faces![fi].personId) {
    return NextResponse.json(
      { error: "Näille kasvoille on jo annettu nimi." },
      { status: 409 },
    );
  }

  // No matching box: the visitor marked the face themselves, so the box is
  // added to the photo together with the name.
  const faces =
    fi === -1
      ? [...(photo.faces ?? []), { x: face.x, y: face.y, w: face.w, h: face.h, personId }]
      : photo.faces!.map((f, i) => (i === fi ? { ...f, personId } : f));
  const personIds = [...new Set([...(photo.personIds ?? []), personId])];
  photos[idx] = { ...photo, faces, personIds };
  await writePhotos(photos);
  await writeSuggestions(
    suggestions.map((x) => (x.id === id ? { ...x, status: "done" as const } : x)),
  );
  return NextResponse.json({ ok: true });
}
