// Turns a PDF into one JPEG per page, in the browser (pdf.js is loaded only
// when a PDF is chosen). Nothing is sent anywhere; the caller uploads the
// pages like any other photo.

// Long edge of a rendered page in pixels: sharp enough to read small print
// and zoom, without producing huge files.
const LONG_EDGE = 2400;

export type PdfPage = {
  file: File;
  // The page's text layer (scanner OCR or a born-digital PDF), may be empty.
  text: string;
};

export const isPdf = (f: File): boolean =>
  f.type === "application/pdf" || /\.pdf$/i.test(f.name);

export async function renderPdf(
  pdf: File,
  onProgress?: (done: number, total: number) => void,
): Promise<PdfPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const task = pdfjs.getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) });
  const doc = await task.promise;
  const base = pdf.name.replace(/\.pdf$/i, "");
  const out: PdfPage[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: LONG_EDGE / Math.max(natural.width, natural.height),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Sivun piirtäminen epäonnistui.");
      // Pages have a transparent background; paper is white.
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.9),
      );
      if (!blob) throw new Error("Sivun tallennus epäonnistui.");

      let text = "";
      try {
        const content = await page.getTextContent();
        text = content.items
          .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : ""))
          .join("")
          .replace(/[ \t]+\n/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .replace(/[ \t]{2,}/g, " ")
          .trim();
      } catch {
        // No text layer: fine.
      }

      out.push({
        file: new File([blob], `${base} s${n}.jpg`, { type: "image/jpeg", lastModified: Date.now() }),
        text,
      });
      page.cleanup();
      canvas.width = canvas.height = 0;
      onProgress?.(n, doc.numPages);
    }
  } finally {
    await task.destroy();
  }
  return out;
}
