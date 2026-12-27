// A stored photo that looks like one being uploaded.
export type SimilarMatch = {
  id: string;
  title: string;
  year?: number;
  imageUrl?: string;
  distance: number;
};

// For each hash, the stored photos that look the same (nearest first). Never
// throws: if the check fails, the upload simply goes ahead without a warning.
export async function findSimilar(hashes: string[]): Promise<SimilarMatch[][]> {
  try {
    const res = await fetch("/api/photos/similar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hashes }),
    });
    if (!res.ok) return hashes.map(() => []);
    const data = (await res.json()) as { matches: SimilarMatch[][] };
    return data.matches;
  } catch {
    return hashes.map(() => []);
  }
}
