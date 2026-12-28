import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import {
  assertWritable,
  blobEnabled,
  nextPersonId,
  nextPhotoId,
  nextPlaceId,
  readPersons,
  readPhotos,
  readPlaces,
  writePersons,
  writePhotos,
  writePlaces,
} from "@/lib/storage";
import { makePerson } from "@/lib/newPerson";
import { isHash } from "@/lib/phash";
import { hashOfBuffer } from "@/lib/phashServer";
import type { Photo, Place } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PHOTOS_DIR = path.join(process.cwd(), "public", "photos");

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
};

// Multipart body: either `file` (File) or, when the browser has already
// uploaded the image to Vercel Blob, `blobPathname` + `originalFilename`.
// Plus optional `title`, `description`, `year`,
// `placeId`, `personIds` (comma-separated), `tags` (comma-separated), plus
// `kind=document` (family sheet, letter, clipping: shown on the History page) or
// `kind=obituary` (death notice: own section on the History page),
// free-text `newPersonNames` (comma-separated full names) and `newPlaceName`.
// Free-text names reuse an existing record when the name matches
// (case-insensitive), otherwise a new person/place is created.
// Auth: only the site-wide access gate in proxy.ts.
export async function POST(req: NextRequest) {
  try {
    return await handleUpload(req);
  } catch (err) {
    // Surface the cause (e.g. a Blob store/token problem) instead of a bare 500.
    console.error("upload failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleUpload(req: NextRequest) {
  assertWritable();
  const form = await req.formData();
  const file = form.get("file");
  const blobPathname = (form.get("blobPathname") as string | null)?.trim();
  if (!(file instanceof File) && !blobPathname) {
    return NextResponse.json({ error: "missing file" }, { status: 400 });
  }
  if (
    blobPathname &&
    (!blobEnabled() ||
      !blobPathname.startsWith("photos/") ||
      blobPathname.split("/").some((p) => !p || p === "." || p === ".."))
  ) {
    return NextResponse.json({ error: "invalid blobPathname" }, { status: 400 });
  }

  const photos = await readPhotos();
  const id = nextPhotoId(photos);
  let imageUrl: string;
  let originalFilename: string;
  // Picture hash for the duplicate check: computed here when the bytes pass
  // through the server, otherwise the browser's.
  const clientHash = form.get("hash");
  let hash: string | undefined = isHash(clientHash) ? clientHash : undefined;

  if (blobPathname) {
    // Image is already in the private blob store; serve it via /api/files.
    imageUrl = `/api/files/${blobPathname}`;
    originalFilename =
      (form.get("originalFilename") as string | null)?.trim() ||
      path.basename(blobPathname);
  } else {
    const upload = file as File;
    originalFilename = upload.name;
    const ext =
      EXT_BY_MIME[upload.type] || path.extname(upload.name).toLowerCase() || ".jpg";
    const filename = `${id}${ext}`;
    const buf = Buffer.from(await upload.arrayBuffer());
    hash = (await hashOfBuffer(buf)) ?? hash;
    if (blobEnabled()) {
      const blob = await put(`photos/${filename}`, buf, {
        access: "private",
        addRandomSuffix: true,
        contentType: upload.type || undefined,
      });
      imageUrl = `/api/files/${blob.pathname}`;
    } else {
      await fs.mkdir(PHOTOS_DIR, { recursive: true });
      await fs.writeFile(path.join(PHOTOS_DIR, filename), buf);
      imageUrl = `/photos/${filename}`;
    }
  }

  // An empty name stays empty: the file name is not shown in its place.
  const title = (form.get("title") as string | null)?.trim() ?? "";
  const description =
    (form.get("description") as string | null)?.trim() || undefined;
  const yearRaw = (form.get("year") as string | null)?.trim();
  const year = yearRaw ? Number(yearRaw) : undefined;
  let placeId = (form.get("placeId") as string | null)?.trim() || undefined;
  const personIds = splitCsv(form.get("personIds"));
  const tags = splitCsv(form.get("tags"));

  const newPersonNames = splitCsv(form.get("newPersonNames"));
  if (newPersonNames.length) {
    const persons = await readPersons();
    let changed = false;
    for (const raw of newPersonNames) {
      const { name, maidenName } = parsePersonName(raw);
      if (!name) continue;
      const idx = persons.findIndex(
        (p) => p.fullName.toLowerCase() === name.toLowerCase(),
      );
      if (idx !== -1) {
        const existing = persons[idx];
        if (!personIds.includes(existing.id)) personIds.push(existing.id);
        // Fill in a missing maiden name, never overwrite one.
        if (maidenName && !existing.maidenName) {
          persons[idx] = { ...existing, maidenName };
          changed = true;
        }
        continue;
      }
      const person = makePerson(nextPersonId(persons), name, maidenName);
      persons.push(person);
      personIds.push(person.id);
      changed = true;
    }
    if (changed) await writePersons(persons);
  }

  const newPlaceName = (form.get("newPlaceName") as string | null)?.trim();
  if (newPlaceName) {
    const places = await readPlaces();
    const existing = places.find(
      (p) => p.name.toLowerCase() === newPlaceName.toLowerCase(),
    );
    if (existing) {
      placeId = existing.id;
    } else {
      const place: Place = { id: nextPlaceId(places), name: newPlaceName };
      await writePlaces([...places, place]);
      placeId = place.id;
    }
  }

  const photo: Photo = {
    id,
    title,
    description,
    year: Number.isFinite(year) ? year : undefined,
    imageUrl,
    originalFilename,
    uploadedAt: new Date().toISOString(),
    placeId,
    personIds: personIds.length ? personIds : undefined,
    tags: tags.length ? tags : undefined,
    faces: [],
    hash,
    ...seriesOf(form),
    kind: (["document", "obituary"] as const).find((k) => k === form.get("kind")),
  };

  await writePhotos([...photos, photo]);
  return NextResponse.json({ photo }, { status: 201 });
}

// "Maija Liisa Hirvonen" -> first "Maija Liisa", last "Hirvonen". A single
// word is stored as a first name only.
// "Maija Virtanen (o.s. Hirvonen)" -> name "Maija Virtanen", maiden name
// "Hirvonen". Also accepts "os" / "omaa sukua".
function parsePersonName(raw: string): { name: string; maidenName?: string } {
  const m = /^(.*?)\s*\(\s*(?:o\.?\s?s\.?|omaa sukua)\s+([^)]+?)\s*\)\s*$/i.exec(raw);
  if (!m) return { name: raw.trim() };
  return { name: m[1].trim(), maidenName: m[2].trim() || undefined };
}

// Series name and page number of a multi-page document (both optional; a page
// number needs a name).
function seriesOf(form: FormData): Pick<Photo, "series" | "page" | "folder"> {
  const folder =
    String(form.get("folder") ?? "").trim().replace(/\s+/g, " ").slice(0, 120) || undefined;
  const series =
    String(form.get("series") ?? "").trim().replace(/\s+/g, " ").slice(0, 120) || undefined;
  const page = Number(form.get("page"));
  return {
    ...(folder ? { folder } : {}),
    ...(series
      ? { series, page: Number.isInteger(page) && page > 0 && page < 10000 ? page : undefined }
      : {}),
  };
}

function splitCsv(v: FormDataEntryValue | null): string[] {
  if (typeof v !== "string") return [];
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
