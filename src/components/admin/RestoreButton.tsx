"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RestoreButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    if (
      !window.confirm(
        `Palautetaanko ${label} tilaan ennen tätä muutosta?\n\nMyöhemmät muutokset samassa kokoelmassa poistuvat käytöstä, mutta ne säilyvät historiassa ja ne voi palauttaa takaisin.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/history/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        throw new Error(
          ((await res.json().catch(() => null)) as { error?: string } | null)?.error ??
            `HTTP ${res.status}`,
        );
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void restore()}
        disabled={busy}
        className="rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm hover:border-[color:var(--accent)] disabled:opacity-60"
      >
        {busy ? "Palautetaan…" : "Palauta tähän"}
      </button>
      {error && (
        <span className="text-sm text-red-600" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
