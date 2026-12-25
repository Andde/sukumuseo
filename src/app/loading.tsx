// Shown while a page's data loads (all pages are rendered on request).
export default function Loading() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 py-10"
      role="status"
      aria-label="Ladataan"
    >
      <div className="skeleton h-9 w-1/3" />
      <div className="skeleton mt-4 h-5 w-2/3" />
      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton aspect-[3/4]" />
        ))}
      </div>
      <span className="sr-only">Ladataan…</span>
    </div>
  );
}
