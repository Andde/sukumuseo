import type { Photo } from "@/lib/types";

// Pure helpers (safe in server and client components).
//
// Photos are stored once, at full size. /api/files/... can serve a resized
// copy when asked with ?w=: cards use a small one, pages a medium one and only
// the zoom view and the admin tools load the original.
export const THUMB_WIDTH = 640;
export const MEDIUM_WIDTH = 1800;

export function sized(url: string, width: number): string;
export function sized(url: string | undefined, width: number): string | undefined;
export function sized(url: string | undefined, width: number) {
  if (!url || !url.startsWith("/api/files/") || url.includes("?")) return url;
  return `${url}?w=${width}`;
}

export const thumbOf = (p: Pick<Photo, "imageUrl">) =>
  sized(p.imageUrl, THUMB_WIDTH);
export const mediumOf = (p: Pick<Photo, "imageUrl">) =>
  sized(p.imageUrl, MEDIUM_WIDTH);
