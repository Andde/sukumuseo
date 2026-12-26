"use client";

// Opens the browser's print dialog (which can also save a PDF).
export default function PrintButton({
  label = "🖨 Tulosta / PDF",
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm hover:border-[color:var(--accent)]"
    >
      {label}
    </button>
  );
}
