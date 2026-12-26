import Link from "next/link";

export type Crumb = { label: string; href?: string };

// Breadcrumb trail; the last item is the current page and is not a link.
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Murupolku" className="text-sm text-[color:var(--muted)] print:hidden">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i} className="flex items-center gap-2 min-w-0">
              {c.href && !last ? (
                <Link
                  href={c.href}
                  className="text-[color:var(--accent)] hover:underline"
                >
                  {c.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className="truncate"
                >
                  {c.label}
                </span>
              )}
              {!last && <span aria-hidden="true">›</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
