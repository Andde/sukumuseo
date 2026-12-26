import Link from "next/link";
import { getPersons, getPhotos } from "@/lib/data";
import { formatLifeSpan, formatMaidenName } from "@/lib/format";
import { portraitMap, type Portrait } from "@/lib/portrait";
import {
  buildIndex,
  childrenOf,
  defaultRoot,
  parentsOf,
  partnersOf,
  type TreeIndex,
} from "@/lib/tree";
import type { Person } from "@/lib/types";
import PhotoCrop from "@/components/PhotoCrop";
import TreeLines from "@/components/TreeLines";
import PrintButton from "@/components/PrintButton";
import TreeRootPicker from "@/components/TreeRootPicker";
import TreeViewport from "@/components/TreeViewport";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sukupuu – Timovaaran Hirvosten sukumuseo" };

type Mode = "desc" | "anc";
type Ctx = {
  idx: TreeIndex;
  portraits: Record<string, Portrait>;
  mode: Mode;
  depth: number;
  rootId: string;
};

type PageProps = {
  searchParams: Promise<{ root?: string; mode?: string; depth?: string }>;
};

export default async function TreePage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const [persons, photos] = await Promise.all([getPersons(), getPhotos()]);
  const idx = buildIndex(persons);
  const mode: Mode = sp.mode === "anc" ? "anc" : "desc";
  const rootId =
    sp.root && idx.byId.has(sp.root) ? sp.root : defaultRoot(persons, idx);
  const depthParam = Number(sp.depth);
  const depth =
    Number.isInteger(depthParam) && depthParam >= 1 && depthParam <= 8
      ? depthParam
      : mode === "anc"
        ? 4
        : 3;

  return (
    <div className="tree-print mx-auto max-w-6xl px-4 py-10">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Sukupuu
          <span className="hidden print:inline">
            {" "}
            – {idx.byId.get(rootId ?? "")?.fullName}
            {mode === "anc" ? ", esivanhemmat" : ", jälkeläiset"}
          </span>
        </h1>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm print:hidden">
          <Link href="/relation" className="text-[color:var(--accent)] hover:underline">
            Sukulaisuuslaskuri →
          </Link>
          {rootId && <PrintButton />}
        </span>
      </div>
      <p className="text-[color:var(--muted)] mb-6 print:hidden">
        Valitse lähtöhenkilö ja suunta. Nimeä napsauttamalla pääset henkilön
        sivulle.
      </p>

      {/* Mobile: the form folds away behind a button (pure CSS), so the tree
          itself is visible without scrolling past the controls. */}
      <input
        type="checkbox"
        id="tree-controls"
        className="peer sr-only print:hidden"
      />
      <label
        htmlFor="tree-controls"
        className="sm:hidden print:hidden mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] px-4 py-3 text-sm peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[color:var(--accent)]"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">
            {idx.byId.get(rootId ?? "")?.fullName ?? "Sukupuu"}
          </span>
          <span className="block text-xs text-[color:var(--muted)]">
            {mode === "anc" ? "Esivanhemmat" : "Jälkeläiset"}, {depth} sukupolvea
          </span>
        </span>
        <span className="shrink-0 text-[color:var(--accent)]">Muuta ▾</span>
      </label>
      <form
        method="get"
        className="hidden print:hidden! peer-checked:grid sm:grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] items-end mb-8 p-4 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] text-sm"
      >
        <div className="grid gap-1">
          <label htmlFor="tree-root" className="font-medium">
            Lähtöhenkilö
          </label>
          {rootId && (
            <TreeRootPicker
              initialId={rootId}
              persons={[...persons]
                .sort((x, y) => x.fullName.localeCompare(y.fullName, "fi"))
                .map((p) => ({
                  id: p.id,
                  name: p.fullName,
                  detail: [p.maidenName ? formatMaidenName(p) : "", formatLifeSpan(p)]
                    .filter(Boolean)
                    .join(" · "),
                }))}
            />
          )}
        </div>
        <label className="grid gap-1">
          <span className="font-medium">Näkymä</span>
          <select name="mode" defaultValue={mode} className={inputCls}>
            <option value="desc">Jälkeläiset</option>
            <option value="anc">Esivanhemmat</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="font-medium">Sukupolvia</span>
          <select name="depth" defaultValue={String(depth)} className={inputCls}>
            {[2, 3, 4, 5, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="px-4 py-2 rounded-md bg-[color:var(--accent)] text-white"
        >
          Näytä
        </button>
      </form>

      {!rootId ? (
        <p className="text-[color:var(--muted)] italic">Ei vielä henkilöitä.</p>
      ) : (
        <TreeViewport>
          <div className="tree relative w-max min-w-full flex justify-center">
            <TreeLines />
            <ul>
              <Node
                id={rootId}
                left={depth}
                path={new Set()}
                ctx={{
                  idx,
                  portraits: portraitMap(persons, photos),
                  mode,
                  depth,
                  rootId,
                }}
              />
            </ul>
          </div>
        </TreeViewport>
      )}
      {rootId && (
        <p className="sm:hidden print:hidden -mt-2 text-xs text-[color:var(--muted)]">
          ↔ Puuta voi vierittää sivusuunnassa.
        </p>
      )}
    </div>
  );
}

// One tree node: the person (with partners beside them when going down) and,
// below, their children (descendants) or parents (ancestors).
function Node({
  id,
  left,
  path,
  ctx,
}: {
  id: string;
  left: number;
  path: Set<string>;
  ctx: Ctx;
}) {
  const { idx, mode } = ctx;
  const person = idx.byId.get(id);
  if (!person) return null;
  const nextPath = new Set(path).add(id);
  const next = (
    mode === "desc" ? childrenOf(idx, id) : parentsOf(idx, id)
  ).filter((p) => !nextPath.has(p.id));
  const partners = mode === "desc" ? partnersOf(idx, id) : [];

  return (
    <li data-node="">
      <div data-row="" className="flex items-center justify-center gap-2">
        <Card person={person} ctx={ctx} root={id === ctx.rootId} />
        {partners.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <span
              className="w-4 text-center text-[color:var(--muted)]"
              title="Puoliso"
              // With exactly one partner the children hang from the marriage
              // mark; with several, from the person's own card.
              data-junction={i === 0 && partners.length === 1 ? "" : undefined}
            >
              ⚭
            </span>
            <Card person={s} ctx={ctx} />
          </div>
        ))}
      </div>
      {next.length > 0 &&
        (left > 1 ? (
          <ul>
            {next.map((n) => (
              <Node key={n.id} id={n.id} left={left - 1} path={nextPath} ctx={ctx} />
            ))}
          </ul>
        ) : (
          <div className="mt-2 text-xs">
            <Link
              href={`/tree?root=${id}&mode=${mode}&depth=${ctx.depth}`}
              className="inline-block px-2 py-1.5 text-[color:var(--accent)] hover:underline"
            >
              {mode === "desc"
                ? `+ ${next.length} ${next.length === 1 ? "lapsi" : "lasta"} →`
                : "+ vanhemmat →"}
            </Link>
          </div>
        ))}
    </li>
  );
}

function Card({
  person,
  ctx,
  root = false,
}: {
  person: Person;
  ctx: Ctx;
  root?: boolean;
}) {
  const portrait = ctx.portraits[person.id];
  return (
    <div
      data-card=""
      className={`relative w-36 rounded-md border bg-[color:var(--card)] p-2 text-center text-xs ${
        root ? "border-[color:var(--accent)]" : "border-[color:var(--border)]"
      }`}
    >
      {portrait && (
        <div className="mx-auto mb-1 w-14">
          <PhotoCrop
            src={portrait.src}
            box={portrait.box}
            alt={person.fullName}
            className="rounded"
          />
        </div>
      )}
      <Link
        href={`/persons/${person.id}`}
        className="text-sm font-semibold hover:text-[color:var(--accent)] after:absolute after:inset-0 after:content-['']"
      >
        {person.fullName}
      </Link>
      {person.maidenName && (
        <div className="text-[color:var(--muted)]">{formatMaidenName(person)}</div>
      )}
      <div className="text-[color:var(--muted)]">{formatLifeSpan(person)}</div>
      {!root && (
        <Link
          href={`/tree?root=${person.id}&mode=${ctx.mode}&depth=${ctx.depth}`}
          className="relative z-10 mt-1 inline-block px-2 py-1.5 text-[color:var(--accent)] hover:underline"
        >
          puu tästä
        </Link>
      )}
    </div>
  );
}

const inputCls =
  "px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)]";
