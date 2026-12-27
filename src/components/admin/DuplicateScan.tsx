"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

// Computes the picture hash of photos that have none yet (a few at a time),
// then reloads the page so the pairs show up.
export default function DuplicateScan({ missing }: { missing: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(missing);
  const [unreadable, setUnreadable] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef(false);

  async function run() {
    stop.current = false;
    setBusy(true);
    setError(null);
    try {
      for (;;) {
        const res = await fetch("/api/photos/hashes", { method: "POST" });
        const data = (await res.json().catch(() => null)) as
          | { processed: number; unreadable: number; remaining: number; error?: string }
          | null;
        if (!res.ok || !data) throw new Error(data?.error ?? `HTTP ${res.status}`);
        setLeft(data.remaining);
        setUnreadable(data.remaining > 0 && data.processed === 0 ? data.remaining : 0);
        // Nothing readable in this batch: the rest cannot be hashed either.
        if (data.remaining === 0 || data.processed === 0 || stop.current) break;
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (missing === 0 && left === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      <span className="min-w-0 flex-1">
        {left} kuvalle ei ole vielä laskettu tunnistetta, joten ne puuttuvat vertailusta.
        {unreadable > 0 && ` ${unreadable} kuvaa ei voitu lukea (esim. HEIC).`}
      </span>
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="rounded-md bg-[color:var(--accent)] px-4 py-2 text-white disabled:opacity-60"
      >
        {busy ? `Lasketaan… ${left} jäljellä` : "Etsi kaksoiskappaleet"}
      </button>
      {error && (
        <p className="w-full text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
