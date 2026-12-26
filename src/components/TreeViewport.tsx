"use client";

import { useEffect, useRef } from "react";

// Printable width of an A4 landscape page with 10 mm margins, in CSS pixels.
const PRINT_WIDTH = 1040;

// Horizontal scroll area for the family tree. A wide tree is centred on the
// root person when it opens instead of starting at the far left edge. When
// printing, the tree is shrunk to fit the page width.
export default function TreeViewport({
  children,
}: {
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  useEffect(() => {
    const before = () => {
      const outer = ref.current;
      const content = inner.current;
      if (!outer || !content) return;
      const w = content.scrollWidth;
      const h = content.offsetHeight;
      const s = Math.min(1, PRINT_WIDTH / w);
      outer.style.overflow = "visible";
      content.style.width = `${w}px`;
      content.style.transformOrigin = "top left";
      content.style.transform = s < 1 ? `scale(${s})` : "";
      outer.style.height = `${h * s}px`;
    };
    const after = () => {
      const outer = ref.current;
      const content = inner.current;
      if (!outer || !content) return;
      outer.style.overflow = "";
      outer.style.height = "";
      content.style.width = "";
      content.style.transform = "";
      content.style.transformOrigin = "";
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  return (
    <div ref={ref} className="overflow-x-auto pb-6">
      <div ref={inner}>{children}</div>
    </div>
  );
}
