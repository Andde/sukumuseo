import { NextResponse } from "next/server";
import { hashOfStoredImage } from "@/lib/phashServer";
import { assertWritable, readPhotos, writePhotosQuiet } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH = 12;
const PARALLEL = 4;

// Admin only (proxy.ts). Computes the picture hash for a batch of photos that
// have none yet; the duplicates page calls it again until nothing is left.
export async function POST() {
  try {
    assertWritable();
    const all = await readPhotos();
    const todo = all.filter((p) => !p.hash && p.imageUrl).slice(0, BATCH);
    const found = new Map<string, string>();
    let next = 0;
    async function worker() {
      while (next < todo.length) {
        const p = todo[next++];
        const h = await hashOfStoredImage(p.imageUrl!);
        if (h) found.set(p.id, h);
      }
    }
    await Promise.all(Array.from({ length: PARALLEL }, () => worker()));

    if (found.size) {
      // Re-read: the list may have changed while the images were read.
      const fresh = await readPhotos();
      await writePhotosQuiet(
        fresh.map((p) => (found.has(p.id) && !p.hash ? { ...p, hash: found.get(p.id) } : p)),
      );
    }
    const left = (await readPhotos()).filter((p) => !p.hash && p.imageUrl).length;
    return NextResponse.json({ processed: found.size, unreadable: todo.length - found.size, remaining: left });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
