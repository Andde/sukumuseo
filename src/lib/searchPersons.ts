import type { Person } from "@/lib/types";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import type { SearchPerson } from "@/components/PersonCombobox";

// People as the search boxes show them: name plus "o.s. Virtanen · 1812–1880",
// which is what tells namesakes apart. Sorted by name.
export function toSearchPersons(persons: Person[]): SearchPerson[] {
  return [...persons]
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "fi"))
    .map((p) => ({
      id: p.id,
      name: p.fullName,
      detail: [p.maidenName ? formatMaidenName(p) : "", formatLifeSpan(p)]
        .filter(Boolean)
        .join(" · "),
    }));
}
