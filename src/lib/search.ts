// Text matching shared by the person search boxes and the gallery filter:
// case and diacritics are ignored and every word must be found, in any order.
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function tokensOf(query: string): string[] {
  return normalize(query).split(/\s+/).filter(Boolean);
}

export function matchesAll(haystack: string, tokens: string[]): boolean {
  const hay = normalize(haystack);
  return tokens.every((t) => hay.includes(t));
}
