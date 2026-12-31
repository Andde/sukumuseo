import Link from "next/link";
import HelpEditor from "@/components/admin/HelpEditor";
import { getSettings } from "@/lib/data";
import { DEFAULT_HELP } from "@/lib/helpDefault";

export const dynamic = "force-dynamic";
export const metadata = { title: "Käyttöohje · Ylläpito" };

export default async function HelpAdminPage() {
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/admin" className="text-sm text-[color:var(--accent)] hover:underline">
        ← Ylläpito
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Käyttöohje</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Tämä on sivusto-ohje, joka näkyy kohdassa{" "}
        <Link href="/ohje" className="text-[color:var(--accent)] underline">
          Ohje
        </Link>
        . Voit muokata, lisätä ja poistaa osioita vapaasti.
      </p>
      <HelpEditor initial={settings.help?.trim() || DEFAULT_HELP.trim()} builtIn={DEFAULT_HELP.trim()} />
    </div>
  );
}
