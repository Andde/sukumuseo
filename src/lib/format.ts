import type { Person } from "@/lib/types";

// Pure formatters — safe to import from both server and client components.
// Keep fs-touching helpers in data.ts / storage.ts.

// The year of a free-form date: "1902", "1902-05-14", "14.5.1902", "5/1902".
export function yearOf(date?: string): string | undefined {
  return date?.match(/(?<!\d)(\d{4})(?!\d)/)?.[1];
}

export function formatLifeSpan(person: Person): string {
  const birth = yearOf(person.birthDate) ?? "?";
  const death = person.deathDate ? (yearOf(person.deathDate) ?? "?") : "";
  return death ? `${birth}–${death}` : birth;
}

// "o.s. Hirvonen" — shown next to a name when the birth surname differs.
export function formatMaidenName(person: Person): string {
  return person.maidenName ? `o.s. ${person.maidenName}` : "";
}
