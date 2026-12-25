import type { Person } from "@/lib/types";
import { yearOf } from "@/lib/format";

// Family-tree lookups over the persons' fatherId/motherId/spouseIds/childrenIds.
// Each link is read from both sides, so a one-sided or missing mirror link
// still shows up in the tree.

export type TreeIndex = {
  byId: Map<string, Person>;
  children: Map<string, string[]>;
};

const birthKey = (p: Person | undefined) => {
  const y = yearOf(p?.birthDate);
  return y ? Number(y) : Number.POSITIVE_INFINITY;
};

export function buildIndex(persons: Person[]): TreeIndex {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const sets = new Map<string, Set<string>>();
  const add = (parent: string | undefined, child: string) => {
    if (!parent || !byId.has(parent) || parent === child) return;
    if (!sets.has(parent)) sets.set(parent, new Set());
    sets.get(parent)!.add(child);
  };
  for (const p of persons) {
    add(p.fatherId, p.id);
    add(p.motherId, p.id);
    for (const c of p.childrenIds ?? []) if (byId.has(c)) add(p.id, c);
  }
  const children = new Map<string, string[]>();
  for (const [parent, set] of sets) {
    children.set(
      parent,
      [...set].sort((a, b) => birthKey(byId.get(a)) - birthKey(byId.get(b))),
    );
  }
  return { byId, children };
}

export function childrenOf(idx: TreeIndex, id: string): Person[] {
  return (idx.children.get(id) ?? []).map((c) => idx.byId.get(c)!);
}

// Parents from either side: the person's own father/mother fields, plus
// anyone who lists them as a child. Father and mother come first.
export function parentsOf(idx: TreeIndex, id: string): Person[] {
  const p = idx.byId.get(id);
  const ids = new Set<string>();
  for (const x of [p?.fatherId, p?.motherId]) {
    if (x && x !== id && idx.byId.has(x)) ids.add(x);
  }
  for (const [parent, kids] of idx.children) {
    if (parent !== id && kids.includes(id)) ids.add(parent);
  }
  return [...ids].map((x) => idx.byId.get(x)!);
}

// Spouses recorded on either side of the link (no co-parents inferred).
export function spousesOf(idx: TreeIndex, id: string): Person[] {
  const ids = new Set<string>(idx.byId.get(id)?.spouseIds ?? []);
  for (const p of idx.byId.values()) {
    if (p.spouseIds?.includes(id)) ids.add(p.id);
  }
  return [...ids]
    .filter((x) => x !== id && idx.byId.has(x))
    .map((x) => idx.byId.get(x)!);
}

// Spouses (either side of the link) plus the other parent of any child.
export function partnersOf(idx: TreeIndex, id: string): Person[] {
  const me = idx.byId.get(id);
  const ids = new Set<string>(me?.spouseIds ?? []);
  for (const p of idx.byId.values()) {
    if (p.spouseIds?.includes(id)) ids.add(p.id);
  }
  for (const c of childrenOf(idx, id)) {
    for (const other of [c.fatherId, c.motherId]) {
      if (other && other !== id) ids.add(other);
    }
  }
  return [...ids]
    .filter((x) => x !== id && idx.byId.has(x))
    .map((x) => idx.byId.get(x)!);
}

// Oldest person who has children but no recorded parents: the natural top of
// the tree. Falls back to the first person.
export function defaultRoot(persons: Person[], idx: TreeIndex): string | undefined {
  const tops = persons.filter(
    (p) => !p.fatherId && !p.motherId && (idx.children.get(p.id)?.length ?? 0) > 0,
  );
  const pool = tops.length ? tops : persons;
  return [...pool].sort((a, b) => birthKey(a) - birthKey(b))[0]?.id;
}
