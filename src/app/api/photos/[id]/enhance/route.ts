import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import { enhanceImage } from "@/lib/enhance";
import { assertWritable, blobEnabled, readPhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The Space can queue or cold-start; give it time (Vercel caps this per plan).
export const maxDuration = 300;

const MAX_BYTES = 4 * 1024 * 1024; // Vercel request bodies are capped at 4.5 MB
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Multipart body: `file` (the browser-downscaled photo, JPEG) plus optional
// `fidelity` (0..1), `background` ("1"/"0") and `upscale` ("1"/"2"). Runs the
// photo through the Hugging Face Space and stores the result as a *separate*
// file — the photo record is only changed when the user accepts it in the UI
// (PATCH /api/photos/[id]). Auth: site-wide access gate in proxy.ts.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return await handle(req, id);
  } catch (err) {
    console.error("enhance failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

async function handle(req: NextRequest, id: string) {
  assertWritable();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Kuvatiedosto puuttuu." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Kuva on liian suuri käsiteltäväksi." },
      { status: 400 },
    );
  }

  const photo = (await readPhotos()).find((p) => p.id === id);
  if (!photo) {
    return NextResponse.json({ error: "Kuvaa ei löydy." }, { status: 404 });
  }

  const fidelityRaw = Number(form.get("fidelity"));
  const fidelity = Number.isFinite(fidelityRaw)
    ? Math.min(1, Math.max(0, fidelityRaw))
    : 0.7;
  const background = form.get("background") !== "0";
  const upscale = form.get("upscale") === "1" ? 1 : 2;

  const result = await enhanceImage(file, { fidelity, background, upscale });
  const contentType = result.contentType.split(";")[0].trim();
  const ext = EXT_BY_TYPE[contentType] ?? ".png";
  const stamp = Date.now().toString(36);
  const buf = Buffer.from(result.bytes);

  let imageUrl: string;
  if (blobEnabled()) {
    const blob = await put(`photos/enhanced/${id}-${stamp}${ext}`, buf, {
      access: "private",
      addRandomSuffix: true,
      contentType: EXT_BY_TYPE[contentType] ? contentType : "image/png",
    });
    imageUrl = `/api/files/${blob.pathname}`;
  } else {
    const dir = path.join(process.cwd(), "public", "photos");
    await fs.mkdir(dir, { recursive: true });
    const filename = `${id}-enhanced-${stamp}${ext}`;
    await fs.writeFile(path.join(dir, filename), buf);
    imageUrl = `/photos/${filename}`;
  }
  return NextResponse.json({ imageUrl });
}
