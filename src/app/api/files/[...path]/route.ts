import { promises as fs } from "node:fs";
import path from "node:path";
import { get } from "@vercel/blob";
import sharp from "sharp";
import { blobEnabled } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PHOTOS_DIR = path.join(process.cwd(), "public", "photos");

// Only a few widths are served, so every picture has at most two resized
// copies in the browser cache.
const WIDTHS = [640, 1800];

const LOCAL_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

// Streams a private photo blob. Photos are not public blob URLs; they are only
// reachable through this route, which proxy.ts puts behind the access code.
// `?w=640` / `?w=1800` returns a resized WebP copy instead of the original.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await params;
  const safe =
    parts.length >= 2 &&
    parts[0] === "photos" &&
    parts.every((p) => p && p !== "." && p !== ".." && !/[\\/:]/.test(p));
  if (!safe) return new Response("Not found", { status: 404 });

  // Pathnames carry a random suffix and are never overwritten.
  const cache = "private, max-age=31536000, immutable";
  const wParam = Number(new URL(req.url).searchParams.get("w"));
  const width = wParam > 0 ? WIDTHS.find((w) => wParam <= w) ?? WIDTHS.at(-1)! : 0;

  let body: Buffer | ReadableStream<Uint8Array>;
  let contentType: string;
  if (blobEnabled()) {
    const res = await get(parts.join("/"), { access: "private" });
    if (!res || res.statusCode !== 200) {
      return new Response("Not found", { status: 404 });
    }
    contentType = res.blob.contentType;
    body = width
      ? Buffer.from(await new Response(res.stream).arrayBuffer())
      : res.stream;
  } else {
    // Local development: the same URLs, served from public/photos.
    try {
      body = await fs.readFile(path.join(PHOTOS_DIR, ...parts.slice(1)));
    } catch {
      return new Response("Not found", { status: 404 });
    }
    contentType =
      LOCAL_TYPES[path.extname(parts.at(-1)!).toLowerCase()] ??
      "application/octet-stream";
  }

  if (width && Buffer.isBuffer(body)) {
    try {
      const out = await sharp(body, { failOn: "none" })
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      return new Response(new Uint8Array(out), {
        headers: { "Content-Type": "image/webp", "Cache-Control": cache },
      });
    } catch (err) {
      // Not something sharp can read (e.g. HEIC): send the original.
      console.warn("resize failed, serving original", err);
    }
  }

  const headers = { "Content-Type": contentType, "Cache-Control": cache };
  return new Response(
    Buffer.isBuffer(body) ? new Uint8Array(body) : body,
    { headers },
  );
}
