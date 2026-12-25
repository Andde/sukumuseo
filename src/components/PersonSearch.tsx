"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import PersonCombobox, { type SearchPerson } from "./PersonCombobox";

export type { SearchPerson };

// "Find a person" box; choosing a suggestion opens that person's page.
export default function PersonSearch({ persons }: { persons: SearchPerson[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  return (
    <PersonCombobox
      id="person-search"
      persons={persons}
      query={query}
      onQueryChange={setQuery}
      onPick={(p) => router.push(`/persons/${p.id}`)}
      className="px-4 py-3 text-base"
    />
  );
}
