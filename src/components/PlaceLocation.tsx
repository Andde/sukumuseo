"use client";

import { LeafletMapClient } from "./PlacesMap";

// Small map of one place on its own page.
export default function PlaceLocation({
  lat,
  lng,
  name,
}: {
  lat: number;
  lng: number;
  name: string;
}) {
  return (
    <div className="print:hidden">
      <LeafletMapClient
        markers={[{ id: "p", lat, lng, title: name }]}
        className="h-64"
        label={`${name} kartalla`}
      />
    </div>
  );
}
