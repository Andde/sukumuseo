import type { Person } from "@/lib/types";
import { parentsOf, spousesOf, type TreeIndex } from "@/lib/tree";

// "How are A and B related?" over the family tree. Persons have no recorded
// sex, so it is inferred where the tree proves it: someone listed as a father
// is a man, someone listed as a mother is a woman. Where it is unknown the
// terms stay neutral ("sisarus", "vanhemman sisarus").

export type Relation = {
  // Full sentence, e.g. "Kalle Hirvonen on henkilön Matti Hirvonen setä."
  sentence: string;
  // Extra line, e.g. the shared ancestors.
  detail?: string;
};

type Sex = "m" | "f" | undefined;

const sexCache = new WeakMap<TreeIndex, Map<string, Sex>>();

function sexOf(idx: TreeIndex, id: string): Sex {
  let map = sexCache.get(idx);
  if (!map) {
    map = new Map();
    for (const p of idx.byId.values()) {
      if (p.fatherId && idx.byId.has(p.fatherId)) map.set(p.fatherId, "m");
      if (p.motherId && idx.byId.has(p.motherId) && !map.has(p.motherId)) {
        map.set(p.motherId, "f");
      }
    }
    sexCache.set(idx, map);
  }
  return map.get(id);
}

// Ancestors of `id` (the person themself at distance 0), nearest distance wins.
function ancestorsOf(idx: TreeIndex, id: string): Map<string, number> {
  const out = new Map<string, number>([[id, 0]]);
  let level = [id];
  for (let d = 1; level.length && d < 40; d++) {
    const next: string[] = [];
    for (const x of level) {
      for (const p of parentsOf(idx, x)) {
        if (!out.has(p.id)) {
          out.set(p.id, d);
          next.push(p.id);
        }
      }
    }
    level = next;
  }
  return out;
}

type Blood = {
  dA: number;
  dB: number;
  common: string[];
  // Siblings who provably share only one parent (both have two known parents).
  half: boolean;
};

function blood(idx: TreeIndex, a: string, b: string): Blood | null {
  const ancA = ancestorsOf(idx, a);
  const ancB = ancestorsOf(idx, b);
  let best: { dA: number; dB: number } | null = null;
  for (const [id, dA] of ancA) {
    const dB = ancB.get(id);
    if (dB === undefined) continue;
    if (!best || dA + dB < best.dA + best.dB) best = { dA, dB };
  }
  if (!best) return null;
  const common = [...ancA]
    .filter(([id, dA]) => dA === best.dA && ancB.get(id) === best.dB)
    .map(([id]) => id);
  let half = false;
  if (best.dA === 1 && best.dB === 1) {
    // With only one known parent on either side we cannot tell full from half
    // siblings, so say "sisarus" rather than guess.
    half =
      parentsOf(idx, a).length >= 2 &&
      parentsOf(idx, b).length >= 2 &&
      common.length === 1;
  }
  return { ...best, common, half };
}

const iso = (n: number) => "iso".repeat(Math.max(0, n));

// Is A's parent on the path to the shared ancestors the father or the mother?
function parentSide(idx: TreeIndex, a: string, common: string[]): Sex {
  const me = idx.byId.get(a);
  const via = parentsOf(idx, a).find((p) =>
    parentsOf(idx, p.id).some((g) => common.includes(g.id)),
  );
  if (!via) return undefined;
  if (me?.fatherId === via.id) return "m";
  if (me?.motherId === via.id) return "f";
  return sexOf(idx, via.id);
}

function cousinName(k: number): string {
  if (k === 1) return "serkku";
  if (k === 2) return "pikkuserkku";
  return `${k}. serkku`;
}

// Genitive, for "serkun lapsi".
function cousinGen(k: number): string {
  if (k === 1) return "serkun";
  if (k === 2) return "pikkuserkun";
  return `${k}. serkun`;
}

// What B is to A. `sb` is B's sex, `side` A's parent-on-the-path's sex.
function label(r: Blood, sb: Sex, side: Sex): string {
  const { dA, dB, half } = r;
  if (dA === 0 && dB === 0) return "sama henkilö";

  // B is a descendant of A.
  if (dA === 0) {
    if (dB === 1) return sb === "m" ? "poika" : sb === "f" ? "tytär" : "lapsi";
    if (dB === 2) return "lapsenlapsi";
    if (dB === 3) return "lapsenlapsenlapsi";
    return `${dB}. polven jälkeläinen`;
  }

  // B is an ancestor of A.
  if (dB === 0) {
    if (dA > 5) return `${dA}. polven esivanhempi`;
    if (dA === 1) return sb === "m" ? "isä" : sb === "f" ? "äiti" : "vanhempi";
    const base = sb === "m" ? "isä" : sb === "f" ? "äiti" : "vanhempi";
    return `${iso(dA - 1)}${base}`;
  }

  // Siblings.
  if (dA === 1 && dB === 1) {
    if (half) {
      return sb === "m"
        ? "velipuoli"
        : sb === "f"
          ? "sisarpuoli"
          : "velipuoli tai sisarpuoli";
    }
    return sb === "m" ? "veli" : sb === "f" ? "sisko" : "sisarus";
  }

  // B is a niece/nephew line of A.
  if (dA === 1) {
    if (dB === 2) return "sisaruksen lapsi";
    if (dB === 3) return "sisaruksen lapsenlapsi";
    return `sisaruksen ${dB - 1}. polven jälkeläinen`;
  }

  // B is a sibling of one of A's ancestors.
  if (dB === 1) {
    if (dA === 2) {
      if (sb === "f") return "täti";
      if (sb === "m") {
        if (side === "m") return "setä";
        if (side === "f") return "eno";
        return "vanhemman veli";
      }
      if (side === "m") return "isän sisarus";
      if (side === "f") return "äidin sisarus";
      return "vanhemman sisarus";
    }
    if (dA <= 5) {
      const sib = sb === "m" ? "veli" : sb === "f" ? "sisko" : "sisarus";
      return `${iso(dA - 2)}vanhemman ${sib}`;
    }
    return `${dA - 1}. polven esivanhemman sisarus`;
  }

  // Cousins and their lines.
  const k = Math.min(dA, dB) - 1;
  const diff = Math.abs(dA - dB);
  if (diff === 0) return cousinName(k);
  if (dB > dA) {
    if (diff === 1) return `${cousinGen(k)} lapsi`;
    if (diff === 2) return `${cousinGen(k)} lapsenlapsi`;
    return `${cousinName(k)}, jonka jälkeläinen on ${diff} polven päässä`;
  }
  if (diff === 1) return `vanhemman ${cousinName(k)}`;
  if (diff === 2) return `isovanhemman ${cousinName(k)}`;
  return `${cousinName(k)}, ${diff} polven eroa ylöspäin`;
}

function labelFor(idx: TreeIndex, a: string, b: string, r: Blood): string {
  const side = r.dA === 2 && r.dB === 1 ? parentSide(idx, a, r.common) : undefined;
  return label(r, sexOf(idx, b), side);
}

function names(idx: TreeIndex, ids: string[]): string {
  return ids.map((i) => idx.byId.get(i)?.fullName ?? i).join(" ja ");
}

function sharedLine(idx: TreeIndex, r: Blood): string | undefined {
  if (!r.common.length || r.dA === 0 || r.dB === 0) return undefined;
  return `Yhteinen esivanhempi: ${names(idx, r.common)}.`;
}

export function describeRelation(
  idx: TreeIndex,
  a: Person,
  b: Person,
): Relation {
  if (a.id === b.id) {
    return { sentence: "Valitsit saman henkilön kahdesti." };
  }
  const who = `${b.fullName} on henkilön ${a.fullName}`;

  if (spousesOf(idx, a.id).some((s) => s.id === b.id)) {
    return { sentence: `${who} puoliso.` };
  }

  const direct = blood(idx, a.id, b.id);
  if (direct) {
    return {
      sentence: `${who} ${labelFor(idx, a.id, b.id, direct)}.`,
      detail: sharedLine(idx, direct),
    };
  }

  // Through marriage: the partner's relatives...
  for (const sA of spousesOf(idx, a.id)) {
    const r = blood(idx, sA.id, b.id);
    if (r) {
      return {
        sentence: `${who} puolison ${labelFor(idx, sA.id, b.id, r)}.`,
        detail: `Puoliso: ${sA.fullName}.`,
      };
    }
  }
  // ...or the relative's partner.
  for (const sB of spousesOf(idx, b.id)) {
    const r = blood(idx, a.id, sB.id);
    if (r) {
      return {
        sentence: `${b.fullName} on henkilön ${sB.fullName} puoliso, ja ${sB.fullName} on henkilön ${a.fullName} ${labelFor(idx, a.id, sB.id, r)}.`,
        detail: sharedLine(idx, r),
      };
    }
  }

  return {
    sentence: `Henkilöiden ${a.fullName} ja ${b.fullName} välillä ei löydy sukulaisuutta tallennetuista tiedoista.`,
    detail: "Sukulinkkejä voi olla vielä lisäämättä.",
  };
}
