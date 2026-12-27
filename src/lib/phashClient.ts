import { HASH_COLS, HASH_ROWS, hashFromGrey } from "@/lib/phash";

// Hash of an image the browser can decode; undefined for anything it cannot
// (e.g. HEIC). Never throws: a missing hash only means no duplicate warning.
export async function hashOfFile(file: Blob): Promise<string | undefined> {
  const url = URL.createObjectURL(file);
  try {
    return await hashOfUrl(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function hashOfUrl(url: string): Promise<string | undefined> {
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = HASH_COLS;
    canvas.height = HASH_ROWS;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, HASH_COLS, HASH_ROWS);
    const px = ctx.getImageData(0, 0, HASH_COLS, HASH_ROWS).data;
    const grey = new Array<number>(HASH_COLS * HASH_ROWS);
    for (let i = 0; i < grey.length; i++) {
      grey[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    }
    return hashFromGrey(grey);
  } catch {
    return undefined;
  }
}
