"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap, CircleMarker } from "leaflet";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  href?: string;
};

// OpenStreetMap map. Shows markers (with a popup linking to the place) and
// can also let the visitor click to choose a spot (`onPick`, used when
// editing a place). Leaflet is loaded only in the browser.
export default function LeafletMap({
  markers,
  picked,
  onPick,
  className = "h-[28rem]",
  label = "Kartta",
}: {
  markers: MapMarker[];
  picked?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const pickedRef = useRef<CircleMarker | null>(null);
  const [built, setBuilt] = useState(0);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  // (Re)build the map when the markers change.
  useEffect(() => {
    let cancelled = false;
    let map: LMap | undefined;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return;
      const accent =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--accent")
          .trim() || "#6b4a2b";
      map = L.map(box.current, { scrollWheelZoom: false });
      mapRef.current = map;
      setBuilt((n) => n + 1);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      const points: [number, number][] = [];
      for (const m of markers) {
        points.push([m.lat, m.lng]);
        const popup = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = m.title;
        popup.append(strong);
        if (m.subtitle) {
          const sub = document.createElement("div");
          sub.textContent = m.subtitle;
          popup.append(sub);
        }
        if (m.href) {
          const a = document.createElement("a");
          a.href = m.href;
          a.textContent = "Avaa paikka →";
          a.style.display = "block";
          a.style.marginTop = "4px";
          popup.append(a);
        }
        L.circleMarker([m.lat, m.lng], {
          radius: 9,
          color: "#fff",
          weight: 2,
          fillColor: accent,
          fillOpacity: 0.9,
        })
          .bindPopup(popup)
          .bindTooltip(m.title)
          .addTo(map);
      }

      if (points.length > 1) map.fitBounds(points, { padding: [30, 30] });
      else if (points.length === 1) map.setView(points[0], 9);
      else map.setView([62.5, 28], 5); // Finland and Karelia

      if (onPickRef.current) {
        map.getContainer().style.cursor = "crosshair";
        map.on("click", (e) => onPickRef.current?.(e.latlng.lat, e.latlng.lng));
      }
    })();
    return () => {
      cancelled = true;
      pickedRef.current = null;
      mapRef.current = null;
      map?.remove();
    };
  }, [markers]);

  // The spot chosen by clicking (or typed in the coordinate fields).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current;
      if (cancelled || !map) return;
      pickedRef.current?.remove();
      pickedRef.current = null;
      if (picked) {
        pickedRef.current = L.circleMarker([picked.lat, picked.lng], {
          radius: 10,
          color: "#fff",
          weight: 2,
          fillColor: "#dc2626",
          fillOpacity: 0.9,
        }).addTo(map);
        if (!map.getBounds().contains([picked.lat, picked.lng])) {
          map.setView([picked.lat, picked.lng], Math.max(map.getZoom(), 8));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [picked, built]);

  return (
    <div
      ref={box}
      role="region"
      aria-label={label}
      className={`w-full rounded-md border border-[color:var(--border)] ${className}`}
    />
  );
}
