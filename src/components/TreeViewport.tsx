"use client";

import { useEffect, useRef } from "react";

// Horizontal scroll area for the family tree. A wide tree is centred on the
// root person when it opens instead of starting at the far left edge.
export default function TreeViewport({
  children,
}: {
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  return (
    <div ref={ref} className="overflow-x-auto pb-6">
      {children}
    </div>
  );
}
