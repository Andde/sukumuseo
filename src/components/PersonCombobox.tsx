"use client";

import { useMemo, useState } from "react";
import { matchesAll, tokensOf } from "@/lib/search";

export type SearchPerson = {
  id: string;
  name: string;
  detail: string; // "o.s. Virtanen · 1812–1880"
};

const MAX_ROWS = 8;

// Text box that suggests people while typing. The text is owned by the
// parent (`query`), so it can be cleared, kept or restored after a pick.
// Every word must match name, birth name or years, in any order.
export default function PersonCombobox({
  id,
  persons,
  query,
  onQueryChange,
  onPick,
  onBlur,
  placeholder = "Hae henkilöä nimellä…",
  label = "Hae henkilöä",
  emptyText = "Ei hakutuloksia.",
  className = "",
}: {
  id: string;
  persons: SearchPerson[];
  query: string;
  onQueryChange: (q: string) => void;
  onPick: (person: SearchPerson) => void;
  onBlur?: () => void;
  placeholder?: string;
  label?: string;
  emptyText?: string;
  className?: string;
}) {
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  // The list opens only once the visitor types, not for a pre-filled name.
  const [typed, setTyped] = useState(false);

  const rows = useMemo(() => {
    const tokens = tokensOf(query);
    if (!tokens.length) return [];
    return persons
      .filter((p) => matchesAll(`${p.name} ${p.detail}`, tokens))
      .slice(0, MAX_ROWS);
  }, [persons, query]);

  const open = focused && typed && query.trim().length > 0;
  const listId = `${id}-list`;

  const pick = (p: SearchPerson) => {
    setTyped(false);
    onPick(p);
  };

  return (
    <div className="relative">
      {label && (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      )}
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          onQueryChange(e.target.value);
          setTyped(true);
          setCursor(0);
        }}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() =>
          setTimeout(() => {
            setFocused(false);
            setTyped(false);
            onBlur?.();
          }, 120)
        }
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, rows.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === "Enter" && open && rows[cursor]) {
            e.preventDefault();
            pick(rows[cursor]);
          } else if (e.key === "Escape") {
            setTyped(false);
          }
        }}
        className={`w-full rounded-md border border-[color:var(--border)] bg-[color:var(--background)] focus:border-[color:var(--accent)] focus:outline-none ${className}`}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-20 mt-1 max-h-80 overflow-auto rounded-md border border-[color:var(--border)] bg-[color:var(--card)] text-left shadow-lg"
        >
          {rows.length === 0 ? (
            <li className="px-4 py-3 text-sm text-[color:var(--muted)]">
              {emptyText}
            </li>
          ) : (
            rows.map((p, i) => (
              <li
                key={p.id}
                role="option"
                aria-selected={i === cursor}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                onMouseEnter={() => setCursor(i)}
                className={`cursor-pointer px-4 py-2 ${
                  i === cursor ? "bg-[color:var(--border)]/50" : ""
                }`}
              >
                <span className="font-medium">{p.name}</span>
                {p.detail && (
                  <span className="ml-2 text-sm text-[color:var(--muted)]">
                    {p.detail}
                  </span>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
