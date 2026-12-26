import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-[color:var(--border)] bg-[color:var(--card)] mt-16 print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-[color:var(--muted)] flex flex-col sm:flex-row justify-between gap-2">
        <span>© {new Date().getFullYear()} Timovaaran Hirvosten sukumuseo</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/relation" className="hover:underline">
            Sukulaisuuslaskuri
          </Link>
          <Link href="/admin" className="hover:underline">
            Ylläpito
          </Link>
        </span>
      </div>
    </footer>
  );
}
