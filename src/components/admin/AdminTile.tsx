import Link from "next/link";

export function AiBadge({ missingKey = false }: { missingKey?: boolean }) {
  return (
    <span
      className={`ml-2 align-middle rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
        missingKey
          ? "bg-[color:var(--border)] text-[color:var(--muted)]"
          : "bg-[color:var(--accent)] text-white"
      }`}
      title={
        missingKey
          ? "Tekoäly ei ole käytössä: ANTHROPIC_API_KEY puuttuu"
          : "Tekoälyavusteinen"
      }
    >
      {missingKey ? "AI · ei käytössä" : "AI"}
    </span>
  );
}

// A big clickable action card for the admin dashboard.
export default function AdminTile({
  href,
  icon,
  title,
  desc,
  ai = false,
  missingKey = false,
  meta,
}: {
  href: string;
  icon: string;
  title: string;
  desc: string;
  ai?: boolean;
  // AI feature that needs ANTHROPIC_API_KEY, which is not set.
  missingKey?: boolean;
  meta?: string;
}) {
  return (
    <Link
      href={href}
      className="group flex gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4 hover:border-[color:var(--accent)] transition-colors"
    >
      <span className="text-2xl leading-none" aria-hidden>
        {icon}
      </span>
      <span className="grid gap-1 text-sm">
        <span className="font-semibold group-hover:text-[color:var(--accent)]">
          {title}
          {ai && <AiBadge missingKey={missingKey} />}
        </span>
        <span className="text-[color:var(--muted)]">{desc}</span>
        {meta && (
          <span className="text-xs font-medium text-[color:var(--accent)]">
            {meta}
          </span>
        )}
      </span>
    </Link>
  );
}
