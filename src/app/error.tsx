"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Jokin meni pieleen</h1>
      <p className="mt-3 text-[color:var(--muted)]">
        Sivua ei voitu ladata. Yritä uudelleen hetken kuluttua.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 px-5 py-2.5 rounded-md bg-[color:var(--accent)] text-white hover:opacity-90"
      >
        Yritä uudelleen
      </button>
    </div>
  );
}
