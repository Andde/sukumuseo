export const dynamic = "force-dynamic";
export const metadata = { title: "Ylläpidon kirjautuminen" };

type PageProps = {
  searchParams: Promise<{ from?: string; error?: string }>;
};

export default async function AdminLoginPage({ searchParams }: PageProps) {
  const { from, error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-2xl font-bold mb-2 text-center">Ylläpito</h1>
      <p className="mb-6 text-center text-sm text-[color:var(--muted)]">
        Ylläpitoon tarvitaan oma salasana. Se on eri kuin sivuston pääsykoodi.
      </p>
      <form action="/api/admin-login" method="post" className="space-y-4">
        <input type="hidden" name="from" value={from ?? "/admin"} />
        <div>
          <label className="block text-sm mb-1" htmlFor="code">
            Ylläpidon salasana
          </label>
          <input
            id="code"
            name="code"
            type="password"
            autoFocus
            required
            className="w-full px-3 py-2 rounded-md border border-[color:var(--border)] bg-[color:var(--background)]"
          />
        </div>
        {error === "config" ? (
          <p className="text-sm text-red-600" role="alert">
            ADMIN_CODE-asetus puuttuu palvelimelta.
          </p>
        ) : (
          error && (
            <p className="text-sm text-red-600" role="alert">
              Väärä salasana. Yritä uudelleen.
            </p>
          )
        )}
        <button
          type="submit"
          className="w-full px-4 py-2 rounded-md bg-[color:var(--accent)] text-white hover:opacity-90"
        >
          Kirjaudu ylläpitoon
        </button>
      </form>
    </div>
  );
}
