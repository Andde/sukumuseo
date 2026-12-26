"use client";

import dynamic from "next/dynamic";
import type { MapMarker } from "./LeafletMap";

export const LeafletMapClient = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="skeleton h-64 w-full" aria-label="Ladataan karttaa" />
  ),
});

// The places overview map. Places without coordinates are only counted.
export default function PlacesMap({
  markers,
  missing,
}: {
  markers: MapMarker[];
  missing: number;
}) {
  if (markers.length === 0) return null;
  return (
    <section className="mb-8 print:hidden" aria-label="Paikat kartalla">
      <LeafletMapClient markers={markers} label="Suvun paikat kartalla" />
      <p className="mt-2 text-xs text-[color:var(--muted)]">
        {markers.length === 1 ? "1 paikka" : `${markers.length} paikkaa`} kartalla
        {missing > 0 ? `, ${missing} ilman sijaintia (lisää koordinaatit ylläpidossa)` : ""}.
        Napsauta pistettä nähdäksesi paikan.
      </p>
    </section>
  );
}
