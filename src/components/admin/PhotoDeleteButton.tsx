"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Deletes the photo record. The image files stay in storage, so the change can
// be undone from "Muutoshistoria".
export default function PhotoDeleteButton({
  photoId,
  title,
}: {
  photoId: string;
  title: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (
      !window.confirm(
        `Poistetaanko kuva "${title}"?\n\nKuva poistuu galleriasta ja kaikista henkilöiden, paikkojen ja tarinoiden viittauksista. Poiston voi perua Muutoshistoriasta.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      router.push("/admin/photos");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-red-600/40 p-4 text-sm">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Poista kuva</h2>
        <p className="text-xs text-[color:var(--muted)]">
          Poistaa kuvan galleriasta ja kaikista viittauksista. Voit perua
          poiston Muutoshistoriasta.
        </p>
      </div>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="px-4 py-2 rounded-md border border-red-600 text-red-600 disabled:opacity-60"
      >
        {busy ? "Poistetaan…" : "Poista kuva"}
      </button>
      {error && (
        <span className="basis-full text-red-600" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
