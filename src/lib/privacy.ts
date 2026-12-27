import type { Person } from "@/lib/types";
import { yearOf } from "@/lib/format";

// Privacy of people who are probably still alive: no death date and born 80
// years ago or later. Only the birth year may be shown publicly, never the day
// and month. Applied to everything the public pages read (see data.ts); the
// admin area reads the full dates.
export const LIVING_AGE_LIMIT = 80;

export function presumedLiving(
  person: Person,
  thisYear = new Date().getFullYear(),
): boolean {
  if (person.deathDate?.trim()) return false;
  const born = yearOf(person.birthDate);
  if (!born) return false;
  return thisYear - Number(born) <= LIVING_AGE_LIMIT;
}

export function maskPerson(person: Person, thisYear?: number): Person {
  if (!presumedLiving(person, thisYear)) return person;
  const year = yearOf(person.birthDate)!;
  return person.birthDate === year ? person : { ...person, birthDate: year };
}
