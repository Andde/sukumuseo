// Browser-only: redraws an image file as a JPEG small enough for Vercel's
// 4.5 MB request body cap. Tries a large size first and steps down if the
// result is still over `maxBytes`.
export async function downscaleFile(
  file: File,
  maxBytes = 3.5 * 1024 * 1024,
): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Kuvaa ei voitu avata. Käytä JPEG-, PNG- tai WebP-kuvaa.");
  }
  try {
    const steps: [number, number][] = [
      [2400, 0.88],
      [2000, 0.82],
      [1600, 0.78],
      [1200, 0.72],
    ];
    for (const [edge, quality] of steps) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Kuvan pienennys epäonnistui.");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= maxBytes) {
        return new File([blob], "sheet.jpg", { type: "image/jpeg" });
      }
    }
    throw new Error("Kuva on liian suuri, vaikka se pienennettiin.");
  } finally {
    bitmap.close();
  }
}
