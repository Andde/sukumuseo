import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Sivua ei löytynyt</h1>
      <p className="mt-3 text-[color:var(--muted)]">
        Osoite on voinut muuttua, tai henkilöä tai kuvaa ei enää ole.
      </p>
      <div className="mt-6 flex justify-center gap-6">
        <Link
          href="/"
          className="px-5 py-2.5 rounded-md bg-[color:var(--accent)] text-white hover:opacity-90"
        >
          Etusivulle
        </Link>
        <Link
          href="/tree"
          className="self-center text-[color:var(--accent)] hover:underline"
        >
          Sukupuuhun
        </Link>
      </div>
    </div>
  );
}
