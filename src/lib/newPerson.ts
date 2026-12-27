import type { Person } from "@/lib/types";

// A minimal person from a typed full name: the last word is taken as the
// surname, the rest as first names. The admin can complete the details later.
export function makePerson(id: string, fullName: string, maidenName?: string): Person {
  const parts = fullName.trim().split(/\s+/);
  const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
  const firstName = parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0];
  return { id, firstName, lastName, fullName: parts.join(" "), maidenName };
}
