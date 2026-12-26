"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/", label: "Etusivu" },
  { href: "/tree", label: "Sukupuu" },
  { href: "/photos", label: "Kuvat" },
  { href: "/stories", label: "Historia" },
  { href: "/timeline", label: "Aikajana" },
  { href: "/places", label: "Paikat" },
];

// The page's own section counts as active: /persons/p1 → none of the menu
// items, /photos/ph3 → Kuvat, /admin/photos → Ylläpito.
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  const linkCls = (active: boolean) =>
    `block py-2 md:py-1 border-b-2 transition-colors hover:text-[color:var(--accent)] ${
      active
        ? "border-[color:var(--accent)] text-[color:var(--accent)] font-semibold"
        : "border-transparent"
    }`;

  return (
    <header className="border-b border-[color:var(--border)] bg-[color:var(--card)] print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-3 md:py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <Link
          href="/"
          className="min-w-0 flex-1 md:flex-none text-lg leading-tight md:text-xl lg:text-2xl font-semibold tracking-tight text-[color:var(--accent)]"
        >
          Timovaaran Hirvosten sukumuseo
        </Link>

        <button
          type="button"
          className="md:hidden shrink-0 inline-flex items-center gap-2 rounded-md border border-[color:var(--border)] px-3 py-2 text-sm"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((o) => !o)}
        >
          <span aria-hidden="true">{open ? "✕" : "☰"}</span>
          Valikko
        </button>

        <nav
          id="main-nav"
          aria-label="Päävalikko"
          className={`${open ? "flex" : "hidden"} md:flex w-full md:w-auto flex-col md:flex-row md:items-center gap-x-4 lg:gap-x-5 text-sm md:text-[0.95rem]`}
        >
          {links.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={linkCls(active)}
              >
                {l.label}
              </Link>
            );
          })}
          <a
            href="https://www.geni.com/"
            target="_blank"
            rel="noopener noreferrer"
            className={linkCls(false)}
          >
            Geni ↗
          </a>
        </nav>
      </div>
    </header>
  );
}
