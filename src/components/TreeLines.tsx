"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Connector lines for the family tree, drawn from the measured positions of
// the rendered cards instead of CSS guesses. A line always leaves from the
// parent's marriage mark (when they have exactly one partner) or from the
// parent's own card, and always ends at the top of the child's *own* card,
// never at the spouse standing next to them.
//
// Markup contract (see app/tree/page.tsx):
//   li[data-node] > [data-row] > [data-card]   first card = the person
//   li[data-node] > [data-row] [data-junction] marriage mark (optional)
//   li[data-node] > ul > li[data-node]         the children (or parents)

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Geometry = { width: number; height: number; paths: string[] };

function measure(container: HTMLElement): Geometry {
  const base = container.getBoundingClientRect();
  // When an ancestor is scaled (print fit), rects are scaled but the SVG is
  // drawn in unscaled layout pixels inside the same container.
  const k = container.offsetWidth ? base.width / container.offsetWidth : 1;
  const paths: string[] = [];
  const r = (n: number) => Math.round((n / k) * 10) / 10;

  for (const li of container.querySelectorAll<HTMLElement>("li[data-node]")) {
    const list = li.querySelector<HTMLElement>(":scope > ul");
    const row = li.querySelector<HTMLElement>(":scope > [data-row]");
    const card = row?.querySelector<HTMLElement>(":scope > [data-card]");
    if (!list || !row || !card) continue;

    const junction = row.querySelector<HTMLElement>("[data-junction]");
    const origin = junction ?? card;
    const o = origin.getBoundingClientRect();
    const ox = o.left + o.width / 2 - base.left;
    const oy = o.bottom - base.top;
    const rowBottom = row.getBoundingClientRect().bottom - base.top;

    const targets: { x: number; y: number }[] = [];
    for (const child of list.querySelectorAll<HTMLElement>(":scope > li[data-node]")) {
      const c = child
        .querySelector<HTMLElement>(":scope > [data-row] > [data-card]")
        ?.getBoundingClientRect();
      if (c) targets.push({ x: c.left + c.width / 2 - base.left, y: c.top - base.top });
    }
    if (!targets.length) continue;

    const midY = rowBottom + (Math.min(...targets.map((t) => t.y)) - rowBottom) / 2;
    for (const t of targets) {
      paths.push(`M${r(ox)} ${r(oy)}V${r(midY)}H${r(t.x)}V${r(t.y)}`);
    }
  }
  return { width: base.width / k, height: base.height / k, paths };
}

export default function TreeLines() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [geo, setGeo] = useState<Geometry>({ width: 0, height: 0, paths: [] });

  useIsoLayoutEffect(() => {
    const container = svgRef.current?.parentElement;
    if (!container) return;
    const update = () => setGeo(measure(container));
    update();

    const ro = new ResizeObserver(update);
    ro.observe(container);
    container.querySelectorAll("[data-card]").forEach((el) => ro.observe(el));
    window.addEventListener("resize", update);
    document.fonts?.ready.then(update).catch(() => {});
    // Portrait crops are applied after hydration and can change card heights.
    const later = window.setTimeout(update, 400);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      window.clearTimeout(later);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className="tree-lines"
      width={geo.width}
      height={geo.height}
    >
      {geo.paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
