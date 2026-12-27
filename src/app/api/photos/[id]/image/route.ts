import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import { assertWritable, blobEnabled, readPhotos } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Admin only (proxy.ts). Stores a re-cut copy of the photo (multipart `file`)
// as a new file and returns its address; the photo record itself changes only
// when the browser then PATCHes it. Used when the image cannot go to Blob
// storage directly from the browser (local development).
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertWritable();
    const { id } = await params;
    const form = await req.formData();
    const file = form.get("file");
    const type = file instanceof File ? file.type : "";
    if (!(file instanceof File) || !EXT_BY_TYPE[type]) {
      return NextResponse.json({ error: "Kuvatiedosto puuttuu." }, { status: 400 });
    }
    if (!(await readPhotos()).some((p) => p.id === id)) {
      return NextResponse.json({ error: "Kuvaa ei löydy." }, { status: 404 });
    }
    const ext = EXT_BY_TYPE[type];
    const stamp = Date.now().toString(36);
    const buf = Buffer.from(await file.arrayBuffer());
    let imageUrl: string;
    if (blobEnabled()) {
      const blob = await put(`photos/cropped/${id}-${stamp}${ext}`, buf, {
        access: "private",
        addRandomSuffix: true,
        contentType: type,
      });
      imageUrl = `/api/files/${blob.pathname}`;
    } else {
      const dir = path.join(process.cwd(), "public", "photos");
      await fs.mkdir(dir, { recursive: true });
      const filename = `${id}-cropped-${stamp}${ext}`;
      await fs.writeFile(path.join(dir, filename), buf);
      imageUrl = `/photos/${filename}`;
    }
    return NextResponse.json({ imageUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
