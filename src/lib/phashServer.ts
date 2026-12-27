import { promises as fs } from "node:fs";
import path from "node:path";
import { get } from "@vercel/blob";
import sharp from "sharp";
import { HASH_COLS, HASH_ROWS, hashFromGrey } from "@/lib/phash";
import { blobEnabled } from "@/lib/storage";

const PHOTOS_DIR = path.join(process.cwd(), "public", "photos");

// The bytes of a stored photo: a private blob (/api/files/photos/…) or, in
// local development, a file under public/photos.
export async function readImageBytes(imageUrl: string): Promise<Buffer | undefined> {
  const rest = imageUrl.startsWith("/api/files/")
    ? imageUrl.slice("/api/files/".length)
    : imageUrl.startsWith("/photos/")
      ? imageUrl.slice(1)
      : undefined;
  if (!rest) return undefined;
  const parts = rest.split("/").map((p) => decodeURIComponent(p.split("?")[0]));
  if (parts.length < 2 || parts[0] !== "photos" || parts.some((p) => !p || p === "." || p === "..")) {
    return undefined;
  }
  try {
    if (blobEnabled()) {
      const res = await get(parts.join("/"), { access: "private" });
      if (!res || res.statusCode !== 200) return undefined;
      return Buffer.from(await new Response(res.stream).arrayBuffer());
    }
    return await fs.readFile(path.join(PHOTOS_DIR, ...parts.slice(1)));
  } catch {
    return undefined;
  }
}

export async function hashOfBuffer(buf: Buffer): Promise<string | undefined> {
  try {
    const grey = await sharp(buf, { failOn: "none" })
      .rotate()
      .resize(HASH_COLS, HASH_ROWS, { fit: "fill" })
      .grayscale()
      .raw()
      .toBuffer();
    if (grey.length < HASH_COLS * HASH_ROWS) return undefined;
    return hashFromGrey(grey);
  } catch {
    return undefined;
  }
}

export async function hashOfStoredImage(imageUrl: string): Promise<string | undefined> {
  const buf = await readImageBytes(imageUrl);
  return buf ? hashOfBuffer(buf) : undefined;
}
