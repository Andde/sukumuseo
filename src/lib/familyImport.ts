import type { Person } from "@/lib/types";
import { yearOf } from "@/lib/format";

// Import of a "perhekuntalehti" (family group sheet): parents on top, numbered
// children below, each with birth date, optional spouse and notes. Claude reads
// the photo into RawSheet; finalizeSheet turns that into editable rows for the
// review screen, and /api/import/family commits the reviewed rows.

export type SheetRole = "father" | "mother" | "child" | "spouse";

// One row of the review table. All fields are plain strings so they can be
// bound straight to inputs; empty string means "not set".
export type SheetPerson = {
  key: string; // father | mother | c1.. | s1..
  role: SheetRole;
  spouseOfKey?: string; // for role "spouse": key of the child
  firstName: string;
  lastName: string;
  maidenName: string;
  sex: "m" | "f" | "";
  birthDate: string;
  deathDate: string;
  bio: string;
  uncertain: string; // what to double-check, shown next to the row
  matchId: string; // existing person to link to instead of creating
};

type RawPerson = {
  firstName?: unknown;
  lastName?: unknown;
  sex?: unknown;
  birthDate?: unknown;
  deathDate?: unknown;
  note?: unknown;
  uncertain?: unknown;
};

type RawSheet = {
  father?: RawPerson;
  mother?: RawPerson;
  children?: (RawPerson & { spouse?: RawPerson })[];
  residence?: unknown;
  sources?: unknown;
  warnings?: unknown;
};

export type ParsedSheet = { persons: SheetPerson[]; warnings: string[] };

const s = (v: unknown, max = 600): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

// "HIRVONEN" -> "Hirvonen", "anders" -> "Anders"; keeps "Helena Maria".
function titleCase(v: string): string {
  return v
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

function sexOf(v: unknown): "m" | "f" | "" {
  const x = s(v).toLowerCase();
  return x === "m" || x === "f" ? x : "";
}

function build(
  key: string,
  role: SheetRole,
  raw: RawPerson | undefined,
  extraBio: string[] = [],
  spouseOfKey?: string,
): SheetPerson | undefined {
  if (!raw) return undefined;
  const firstName = titleCase(s(raw.firstName, 80));
  const lastName = titleCase(s(raw.lastName, 80));
  if (!firstName && !lastName) return undefined;
  const note = s(raw.note);
  const bio = [note && `Merkintä lehdessä: ${note}`, ...extraBio]
    .filter(Boolean)
    .join("\n");
  return {
    key,
    role,
    spouseOfKey,
    firstName,
    lastName,
    maidenName: "",
    sex: sexOf(raw.sex),
    birthDate: s(raw.birthDate, 40),
    deathDate: s(raw.deathDate, 40),
    bio,
    uncertain: s(raw.uncertain),
    matchId: "",
  };
}

// Finds an existing person that is probably the same one: same first name,
// the sheet surname equals their surname or maiden name (or the other way
// round), and no conflicting birth year.
export function matchExisting(p: SheetPerson, persons: Person[]): string {
  const eq = (a?: string, b?: string) =>
    !!a && !!b && a.toLowerCase() === b.toLowerCase();
  const names = [p.lastName, p.maidenName].filter(Boolean);
  const year = yearOf(p.birthDate);
  const hit = persons.find((x) => {
    if (!eq(x.firstName, p.firstName)) return false;
    const surnameOk = names.some(
      (n) => eq(x.lastName, n) || eq(x.maidenName, n),
    );
    if (!surnameOk) return false;
    const xy = yearOf(x.birthDate);
    return !(year && xy && year !== xy);
  });
  return hit?.id ?? "";
}

export function finalizeSheet(raw: unknown, existing: Person[]): ParsedSheet {
  const r = (raw && typeof raw === "object" ? raw : {}) as RawSheet;
  const warnings = Array.isArray(r.warnings)
    ? r.warnings.map((w) => s(w)).filter(Boolean)
    : [];

  const header = [
    s(r.residence) && `Asuinpaikka: ${s(r.residence)}`,
    s(r.sources) && `Lähteet: ${s(r.sources)}`,
  ].filter(Boolean);

  const father = build("father", "father", r.father, header);
  const mother = build("mother", "mother", r.mother, header);
  const people: SheetPerson[] = [];
  if (father) people.push(father);
  if (mother) people.push(mother);

  (r.children ?? []).slice(0, 40).forEach((c, i) => {
    const key = `c${i + 1}`;
    const child = build(key, "child", c);
    if (!child) return;
    // Children carry the father's surname.
    if (!child.lastName && father) child.lastName = father.lastName;
    people.push(child);
    const spouse = build(`s${i + 1}`, "spouse", c.spouse, [], key);
    if (spouse) {
      // A full day-month-year date after a spouse's name is ambiguous
      // (birth or wedding?); read as birth and ask for a check.
      if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(spouse.birthDate)) {
        spouse.uncertain = [
          spouse.uncertain,
          "Päivä luettu puolison syntymäpäiväksi — voi olla myös vihkimispäivä.",
        ]
          .filter(Boolean)
          .join(" ");
      }
      people.push(spouse);
    }
  });

  // Women married into the family: surname of the husband, the surname written
  // on the sheet goes to "omaa sukua".
  const byKey = new Map(people.map((p) => [p.key, p]));
  for (const p of people) {
    if (p.sex !== "f") continue;
    const husband =
      p.role === "mother"
        ? byKey.get("father")
        : p.role === "spouse" && p.spouseOfKey
          ? byKey.get(p.spouseOfKey)
          : undefined;
    if (!husband?.lastName) continue;
    if (p.lastName && p.lastName.toLowerCase() !== husband.lastName.toLowerCase()) {
      p.maidenName = p.lastName;
    }
    p.lastName = husband.lastName;
  }

  for (const p of people) p.matchId = matchExisting(p, existing);
  return { persons: people, warnings };
}
