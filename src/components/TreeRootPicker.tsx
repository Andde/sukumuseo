"use client";

import { useState } from "react";
import PersonCombobox, { type SearchPerson } from "./PersonCombobox";

// A person field for forms: type to search instead of scrolling a long
// drop-down. Submits the chosen person's id under `name` (the tree's start
// person, the two people of the relation calculator).
export default function TreeRootPicker({
  persons,
  initialId = "",
  name = "root",
  inputId = "tree-root",
  placeholder = "Kirjoita nimi…",
}: {
  persons: SearchPerson[];
  initialId?: string;
  name?: string;
  inputId?: string;
  placeholder?: string;
}) {
  const nameOf = (id: string) => persons.find((p) => p.id === id)?.name ?? "";
  const [id, setId] = useState(initialId);
  const [query, setQuery] = useState(nameOf(initialId));

  return (
    <div>
      <input type="hidden" name={name} value={id} />
      <PersonCombobox
        id={inputId}
        persons={persons}
        query={query}
        onQueryChange={setQuery}
        onPick={(p) => {
          setId(p.id);
          setQuery(p.name);
        }}
        // Leaving the box without choosing keeps the current person.
        onBlur={() => setQuery(nameOf(id))}
        placeholder={placeholder}
        label="" /* the form shows its own label */
        className="px-3 py-2 text-sm"
      />
    </div>
  );
}
