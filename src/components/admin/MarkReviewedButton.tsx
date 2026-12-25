"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Marks photos that already have people listed (but no face boxes) as handled.
export default function MarkReviewedButton({ count }: { count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (
      !window.confirm(
        `Merkitäänkö ${count} kuvaa käsitellyiksi? Niihin on jo liitetty henkilöitä, mutta kasvolaatikoita ei ole. Kuvat poistuvat tästä listasta, ja ne voi silti avata ja merkitä myöhemmin.`,
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/photos/reviewed", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3 text-sm">
      <span>
        {count} kuvassa on jo henkilöitä, mutta ei kasvolaatikoita.
      </span>
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="px-3 py-1.5 rounded-md border border-[color:var(--border)] hover:border-[color:var(--accent)] disabled:opacity-60"
      >
        {busy ? "Merkitään…" : "Merkitse käsitellyiksi"}
      </button>
      {error && <span className="text-red-600">{error}</span>}
    </div>
  );
}
