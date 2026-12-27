// Perceptual "difference hash" of a picture: the picture is shrunk to 9x8
// grey pixels and each bit says whether a pixel is brighter than its right
// neighbour. The same picture at another size, or re-compressed, gives (almost)
// the same 64 bits, so two hashes that differ in only a few bits are the same
// picture. Shared by the browser (phashClient.ts) and the server
// (phashServer.ts); both must use this layout.

export const HASH_COLS = 9;
export const HASH_ROWS = 8;

// Hashes at most this many bits apart are offered as possible duplicates.
export const DUPLICATE_MAX_DISTANCE = 8;

export function isHash(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{16}$/.test(v);
}

// `grey`: HASH_COLS * HASH_ROWS brightness values, row by row.
export function hashFromGrey(grey: ArrayLike<number>): string {
  let hex = "";
  // One row gives 8 bits = 2 hex digits.
  for (let y = 0; y < HASH_ROWS; y++) {
    let byte = 0;
    for (let x = 0; x < HASH_COLS - 1; x++) {
      const i = y * HASH_COLS + x;
      byte = (byte << 1) | (grey[i] > grey[i + 1] ? 1 : 0);
    }
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

const BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

export function hashDistance(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < 16; i++) {
    n += BITS[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  }
  return n;
}
