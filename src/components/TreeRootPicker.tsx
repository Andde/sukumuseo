"use client";

import { useState } from "react";
import PersonCombobox, { type SearchPerson } from "./PersonCombobox";

// Start-person field of the tree form: type to search instead of scrolling a
// long drop-down. Submits the chosen person's id as `root`.
export default function TreeRootPicker({
  persons,
  initialId,
}: {
  persons: SearchPerson[];
  initialId: string;
}) {
  const nameOf = (id: string) => persons.find((p) => p.id === id)?.name ?? "";
  const [id, setId] = useState(initialId);
  const [query, setQuery] = useState(nameOf(initialId));

  return (
    <div>
      <input type="hidden" name="root" value={id} />
      <PersonCombobox
        id="tree-root"
        persons={persons}
        query={query}
        onQueryChange={setQuery}
        onPick={(p) => {
          setId(p.id);
          setQuery(p.name);
        }}
        // Leaving the box without choosing keeps the current person.
        onBlur={() => setQuery(nameOf(id))}
        placeholder="Kirjoita nimi…"
        label="" /* the form shows its own label */
        className="px-3 py-2 text-sm"
      />
    </div>
  );
}
