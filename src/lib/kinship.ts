import type { Person } from "@/lib/types";
import { parentsOf, spousesOf, type TreeIndex } from "@/lib/tree";

// "How are A and B related?" over the family tree. Terms are gender-neutral
// because persons have no recorded sex ("vanhemman sisarus" rather than
// "setä" or "täti").

export type Relation = {
  // Full sentence, e.g. "Kalle Hirvonen on henkilön Matti Hirvonen serkku."
  sentence: string;
  // Extra line, e.g. the shared ancestors.
  detail?: string;
};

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

type Blood = { dA: number; dB: number; common: string[]; half: boolean };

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
  return { ...best, common, half: best.dA === 1 && best.dB === 1 && common.length < 2 };
}

const iso = (n: number) => "iso".repeat(Math.max(0, n));

// What B is to A, given generations dA (A up to the shared ancestor) and dB.
function label(dA: number, dB: number, half: boolean): string {
  if (dA === 0 && dB === 0) return "sama henkilö";
  if (dA === 0) {
    if (dB === 1) return "lapsi";
    if (dB === 2) return "lapsenlapsi";
    if (dB === 3) return "lapsenlapsenlapsi";
    return `${dB}. polven jälkeläinen`;
  }
  if (dB === 0) {
    if (dA <= 5) return `${iso(dA - 1)}vanhempi`;
    return `${dA}. polven esivanhempi`;
  }
  if (dA === 1 && dB === 1) return half ? "velipuoli tai sisarpuoli" : "sisarus";
  if (dA === 1) {
    if (dB === 2) return "sisaruksen lapsi";
    if (dB === 3) return "sisaruksen lapsenlapsi";
    return `sisaruksen ${dB - 1}. polven jälkeläinen`;
  }
  if (dB === 1) {
    if (dA <= 5) return `${iso(dA - 2)}vanhemman sisarus`;
    return `${dA - 1}. polven esivanhemman sisarus`;
  }
  const k = Math.min(dA, dB) - 1;
  const cousin = k === 1 ? "serkku" : `${k}. serkku`;
  const diff = Math.abs(dA - dB);
  if (diff === 0) return cousin;
  if (dB > dA) {
    if (diff === 1) return `${k === 1 ? "serkun" : `${k}. serkun`} lapsi`;
    if (diff === 2) return `${k === 1 ? "serkun" : `${k}. serkun`} lapsenlapsi`;
    return `${cousin}, jonka jälkeläinen on ${diff} polven päässä`;
  }
  if (diff === 1) return `vanhemman ${cousin}`;
  if (diff === 2) return `isovanhemman ${cousin}`;
  return `${cousin}, ${diff} polven eroa ylöspäin`;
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
      sentence: `${who} ${label(direct.dA, direct.dB, direct.half)}.`,
      detail: sharedLine(idx, direct),
    };
  }

  // Through marriage: the partner's relatives...
  for (const sA of spousesOf(idx, a.id)) {
    const r = blood(idx, sA.id, b.id);
    if (r) {
      return {
        sentence: `${who} puolison ${label(r.dA, r.dB, r.half)}.`,
        detail: `Puoliso: ${sA.fullName}.`,
      };
    }
  }
  // ...or the relative's partner.
  for (const sB of spousesOf(idx, b.id)) {
    const r = blood(idx, a.id, sB.id);
    if (r) {
      return {
        sentence: `${b.fullName} on henkilön ${sB.fullName} puoliso, ja ${sB.fullName} on henkilön ${a.fullName} ${label(r.dA, r.dB, r.half)}.`,
        detail: sharedLine(idx, r),
      };
    }
  }

  return {
    sentence: `Henkilöiden ${a.fullName} ja ${b.fullName} välillä ei löydy sukulaisuutta tallennetuista tiedoista.`,
    detail: "Sukulinkkejä voi olla vielä lisäämättä.",
  };
}
