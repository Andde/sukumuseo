"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PhotoCrop from "@/components/PhotoCrop";
import type { Crop } from "@/lib/portrait";

// A person as the picker needs them. `detail` is what tells namesakes apart
// ("o.s. Virtanen · 1812–1880 · vanhemmat: Anders & Eva").
export type PickPerson = {
  id: string;
  name: string;
  detail: string;
  portrait?: { src: string; box?: Crop };
};

const MAX_ROWS = 40;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// Searchable list of people. Typing narrows by name, birth name, years and
// parents' names; every word must match. Suggested and recently used people
// are listed first so repeated people in a group photo are one click away.
export default function PersonPicker({
  persons,
  suggestedId,
  suggestedNote,
  recentIds,
  hintIds = [],
  onPick,
  onCreate,
}: {
  persons: PickPerson[];
  suggestedId?: string;
  suggestedNote?: string;
  recentIds: string[];
  // People already listed on the photo (e.g. chosen at upload) but not yet
  // matched to a face: offered right after the model's suggestion.
  hintIds?: string[];
  onPick: (personId: string) => void;
  onCreate: (name: string) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const rows = useMemo(() => {
    const tokens = norm(query).split(/\s+/).filter(Boolean);
    const matches = (p: PickPerson) => {
      const hay = norm(`${p.name} ${p.detail}`);
      return tokens.every((t) => hay.includes(t));
    };
    const byId = new Map(persons.map((p) => [p.id, p]));
    const out: { person: PickPerson; tag?: string }[] = [];
    const seen = new Set<string>();
    const push = (p: PickPerson | undefined, tag?: string) => {
      if (!p || seen.has(p.id) || !matches(p)) return;
      seen.add(p.id);
      out.push({ person: p, tag });
    };
    push(suggestedId ? byId.get(suggestedId) : undefined, suggestedNote ?? "ehdotus");
    for (const id of hintIds) push(byId.get(id), "kuvan henkilö");
    // Only surface recents when not searching, so typing isn't crowded.
    if (!tokens.length) for (const id of recentIds) push(byId.get(id), "äsken käytetty");
    [...persons]
      .sort((a, b) => a.name.localeCompare(b.name, "fi"))
      .forEach((p) => push(p));
    return out;
  }, [persons, query, suggestedId, suggestedNote, recentIds, hintIds]);

  const shown = rows.slice(0, MAX_ROWS);
  const trimmed = query.trim();
  const canCreate = trimmed.length > 1;
  const total = shown.length + (canCreate ? 1 : 0);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-row="${cursor}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  async function create() {
    setCreating(true);
    setCreateError(null);
    try {
      await onCreate(trimmed);
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }

  function choose(index: number) {
    if (index < shown.length) onPick(shown[index].person.id);
    else if (canCreate) void create();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(total - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (total > 0) choose(cursor);
    }
  }

  return (
    <div className="grid gap-1">
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
        }}
        onKeyDown={onKeyDown}
        placeholder="Hae nimellä, vuodella tai vanhemmalla…"
        aria-label="Hae henkilö"
        className="px-2 py-1.5 rounded border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)]"
      />
      <ul
        ref={listRef}
        className="max-h-64 overflow-y-auto rounded border border-[color:var(--border)] bg-[color:var(--background)] divide-y divide-[color:var(--border)]"
      >
        {shown.map((r, i) => (
          <li key={r.person.id}>
            <button
              type="button"
              data-row={i}
              onClick={() => onPick(r.person.id)}
              onMouseEnter={() => setCursor(i)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 text-left ${
                i === cursor ? "bg-[color:var(--accent)]/10" : ""
              }`}
            >
              <span className="w-8 shrink-0">
                {r.person.portrait ? (
                  <PhotoCrop
                    src={r.person.portrait.src}
                    box={r.person.portrait.box}
                    aspect={1}
                    className="rounded"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="block aspect-square rounded bg-[color:var(--border)]/60"
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium truncate">
                  {r.person.name}
                </span>
                {r.person.detail && (
                  <span className="block text-xs text-[color:var(--muted)] truncate">
                    {r.person.detail}
                  </span>
                )}
              </span>
              {r.tag && (
                <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                  {r.tag}
                </span>
              )}
            </button>
          </li>
        ))}
        {rows.length > shown.length && (
          <li className="px-2 py-1.5 text-xs text-[color:var(--muted)]">
            …ja {rows.length - shown.length} muuta. Tarkenna hakua.
          </li>
        )}
        {shown.length === 0 && (
          <li className="px-2 py-1.5 text-xs text-[color:var(--muted)]">
            Ei hakua vastaavia henkilöitä.
          </li>
        )}
        {canCreate && (
          <li>
            <button
              type="button"
              data-row={shown.length}
              disabled={creating}
              onClick={() => void create()}
              onMouseEnter={() => setCursor(shown.length)}
              className={`w-full px-2 py-1.5 text-left text-sm text-[color:var(--accent)] disabled:opacity-60 ${
                cursor === shown.length ? "bg-[color:var(--accent)]/10" : ""
              }`}
            >
              {creating ? "Luodaan…" : `+ Luo uusi henkilö “${trimmed}”`}
            </button>
          </li>
        )}
      </ul>
      {createError && (
        <p className="text-xs text-red-600" role="alert">
          {createError}
        </p>
      )}
    </div>
  );
}
