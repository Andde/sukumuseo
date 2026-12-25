import { NextRequest, NextResponse } from "next/server";
import { nextPersonId, readPersons, writePersons } from "@/lib/storage";
import { syncRelations } from "@/lib/persons";
import type { SheetPerson, SheetRole } from "@/lib/familyImport";
import type { Person } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROLES: SheetRole[] = ["father", "mother", "child", "spouse"];

const str = (v: unknown, max = 2000): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

// Creates (or links to existing) persons from the reviewed rows of a family
// sheet and wires up father, mother, children and spouses. One write at the
// end. Auth: only the site-wide access gate in proxy.ts.
export async function POST(req: NextRequest) {
  try {
    return await handle(req);
  } catch (err) {
    console.error("family import failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handle(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    persons?: Partial<SheetPerson>[];
  } | null;
  const rows = body?.persons;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 100) {
    return NextResponse.json({ error: "Ei tuotavia henkilöitä." }, { status: 400 });
  }

  let persons = await readPersons();
  const known = new Set(persons.map((p) => p.id));
  const keys = new Set<string>();
  const input: SheetPerson[] = [];
  for (const r of rows) {
    const key = str(r.key, 20);
    const role = r.role as SheetRole;
    const firstName = str(r.firstName, 80);
    const lastName = str(r.lastName, 80);
    if (!key || keys.has(key) || !ROLES.includes(role)) {
      return NextResponse.json({ error: "Virheellinen rivi." }, { status: 400 });
    }
    if (!firstName && !lastName) {
      return NextResponse.json({ error: "Jokaisella henkilöllä pitää olla nimi." }, { status: 400 });
    }
    const matchId = str(r.matchId, 40);
    if (matchId && !known.has(matchId)) {
      return NextResponse.json({ error: "Valittua henkilöä ei löydy." }, { status: 400 });
    }
    keys.add(key);
    input.push({
      key,
      role,
      spouseOfKey: str(r.spouseOfKey, 20) || undefined,
      firstName,
      lastName,
      maidenName: str(r.maidenName, 80),
      sex: "",
      birthDate: str(r.birthDate, 40),
      deathDate: str(r.deathDate, 40),
      bio: str(r.bio),
      uncertain: "",
      matchId,
    });
  }

  // Children without a surname take the father's.
  const fatherRow = input.find((r) => r.role === "father");
  if (fatherRow?.lastName) {
    for (const r of input) {
      if (r.role === "child" && !r.lastName) r.lastName = fatherRow.lastName;
    }
  }

  // Pass 1: create new persons / fill gaps in linked ones.
  const idByKey = new Map<string, string>();
  const used = new Set<string>();
  let created = 0;
  let linked = 0;
  for (const r of input) {
    if (r.matchId && !used.has(r.matchId)) {
      used.add(r.matchId);
      const idx = persons.findIndex((p) => p.id === r.matchId);
      const cur = persons[idx];
      persons[idx] = {
        ...cur,
        maidenName: cur.maidenName || r.maidenName || undefined,
        birthDate: cur.birthDate || r.birthDate || undefined,
        deathDate: cur.deathDate || r.deathDate || undefined,
        bio: mergeBio(cur.bio, r.bio),
      };
      idByKey.set(r.key, r.matchId);
      linked++;
      continue;
    }
    const person: Person = {
      id: nextPersonId(persons),
      firstName: r.firstName,
      lastName: r.lastName,
      fullName: [r.firstName, r.lastName].filter(Boolean).join(" "),
      maidenName: r.maidenName || undefined,
      birthDate: r.birthDate || undefined,
      deathDate: r.deathDate || undefined,
      bio: r.bio || undefined,
    };
    persons.push(person);
    idByKey.set(r.key, person.id);
    created++;
  }

  // Pass 2: relations. Existing links are never overwritten.
  const update = (id: string, change: (p: Person) => Person) => {
    const idx = persons.findIndex((p) => p.id === id);
    const before = persons[idx];
    const next = change(before);
    persons = syncRelations(persons, next, before);
    persons[idx] = next;
  };
  const link = (list: string[] | undefined, id: string) =>
    list?.includes(id) ? list : [...(list ?? []), id];

  const fatherId = idByKey.get("father");
  const motherId = idByKey.get("mother");
  if (fatherId && motherId) {
    update(fatherId, (p) => ({ ...p, spouseIds: link(p.spouseIds, motherId) }));
  }
  for (const r of input) {
    const id = idByKey.get(r.key);
    if (!id) continue;
    if (r.role === "child") {
      update(id, (p) => ({
        ...p,
        fatherId: p.fatherId ?? fatherId,
        motherId: p.motherId ?? motherId,
      }));
    } else if (r.role === "spouse" && r.spouseOfKey) {
      const childId = idByKey.get(r.spouseOfKey);
      if (childId && childId !== id) {
        update(childId, (p) => ({ ...p, spouseIds: link(p.spouseIds, id) }));
      }
    }
  }

  await writePersons(persons);
  const nameById = new Map(persons.map((p) => [p.id, p.fullName]));
  const items = [...new Set(idByKey.values())].map((id) => ({
    id,
    name: nameById.get(id) ?? id,
  }));
  return NextResponse.json({ created, linked, items }, { status: 201 });
}

function mergeBio(current: string | undefined, add: string): string | undefined {
  if (!add) return current;
  if (!current) return add;
  return current.includes(add) ? current : `${current}\n\n${add}`;
}
