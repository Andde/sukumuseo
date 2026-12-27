import type { FaceBox } from "@/lib/types";

type Box = { x: number; y: number; w: number; h: number };

// Where a face box ends up after the picture is turned (`turns` quarter turns
// clockwise) and then cropped. Boxes that end up mostly outside the crop are
// dropped (undefined).
export function transformBox(b: Box, turns: number, crop: Box): Box | undefined {
  let { x, y, w, h } = b;
  for (let i = 0; i < (((turns % 4) + 4) % 4); i++) {
    // A point (u, v) moves to (1 - v, u) in a clockwise quarter turn.
    [x, y, w, h] = [1 - (y + h), x, h, w];
  }
  const x0 = Math.max(x, crop.x);
  const y0 = Math.max(y, crop.y);
  const x1 = Math.min(x + w, crop.x + crop.w);
  const y1 = Math.min(y + h, crop.y + crop.h);
  if (x1 <= x0 || y1 <= y0) return undefined;
  if ((x1 - x0) * (y1 - y0) < 0.5 * w * h) return undefined;
  return {
    x: (x0 - crop.x) / crop.w,
    y: (y0 - crop.y) / crop.h,
    w: (x1 - x0) / crop.w,
    h: (y1 - y0) / crop.h,
  };
}

export function transformFaces(
  faces: FaceBox[],
  turns: number,
  crop: Box,
): { faces: FaceBox[]; dropped: number } {
  const kept: FaceBox[] = [];
  for (const f of faces) {
    const t = transformBox(f, turns, crop);
    if (t) kept.push({ ...f, ...t });
  }
  return { faces: kept, dropped: faces.length - kept.length };
}
